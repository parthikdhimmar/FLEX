using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/reviews")]
[Authorize]
[UserScope]
public class ProductReviewsController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet("product/{productId:int}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetProductReviews(int productId)
    {
        var reviews = await db.ProductReviews
            .Where(x => x.ProductId == productId && x.IsActive && x.Status == "Published")
            .Include(x => x.User)
            .OrderByDescending(x => x.CreatedAt)
            .AsNoTracking()
            .ToListAsync();

        return Ok(reviews.Select(MapReview));
    }

    [HttpGet("user/{userId:int}")]
    public async Task<IActionResult> GetUserReviews(int userId)
    {
        var reviews = await db.ProductReviews
            .Where(x => x.UserId == userId)
            .Include(x => x.Product)
            .OrderByDescending(x => x.CreatedAt)
            .AsNoTracking()
            .ToListAsync();

        return Ok(reviews.Select(review => new
        {
            review.Id,
            review.ProductId,
            ProductName = review.Product?.Name ?? "",
            ImageUrl = review.Product?.ImageUrl ?? "",
            review.Rating,
            review.Comment,
            ImageUrls = SplitImages(review.ImageUrls),
            review.Status,
            review.IsActive,
            review.CreatedAt
        }));
    }

    [HttpGet("eligible/{userId:int}")]
    public async Task<IActionResult> GetEligibleReviewItems(int userId)
    {
        var orders = await db.Orders
            .Where(x => x.UserId == userId && x.Status != "Cancelled")
            .Include(x => x.Items)
            .Include(x => x.StatusHistory)
            .OrderByDescending(x => x.OrderDate)
            .AsNoTracking()
            .ToListAsync();

        var reviewedItemIds = await db.ProductReviews
            .Where(x => x.UserId == userId && x.OrderItemId.HasValue)
            .Select(x => x.OrderItemId!.Value)
            .ToListAsync();

        var returnedProductIds = await db.OrderRequests
            .Where(x => x.UserId == userId &&
                        x.RequestType == "Return" &&
                        x.Status != "Rejected" &&
                        x.ProductId.HasValue)
            .Select(x => x.ProductId!.Value)
            .ToListAsync();

        var items = orders
            .Where(order => TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate))) == "Delivered")
            .SelectMany(order => order.Items.Select(item => new
            {
                OrderId = order.Id,
                order.OrderNumber,
                order.OrderDate,
                DeliveredDate = order.EstimatedDelivery == default ? TrackingService.GetDeliveredDate(order.OrderDate) : order.EstimatedDelivery,
                OrderItemId = item.Id,
                item.ProductId,
                item.ProductName,
                item.ImageUrl,
                item.Color,
                item.Size,
                item.UnitPrice,
                HasReview = reviewedItemIds.Contains(item.Id),
                IsReturned = returnedProductIds.Contains(item.ProductId)
            }))
            .Where(item => !item.HasReview && !item.IsReturned)
            .ToList();

        return Ok(items);
    }

    [HttpPost]
    public async Task<IActionResult> Create(ProductReviewRequest request)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var validation = await ValidateReviewRequest(userId.Value, request.ProductId, request.OrderId, request.OrderItemId);
        if (!validation.IsValid)
        {
            return BadRequest(new { message = validation.Message });
        }

        var images = NormalizeImages(request.ImageUrls);
        if (images.Count > 3)
        {
            return BadRequest(new { message = "Maximum 3 review images are allowed." });
        }

        var review = new ProductReview
        {
            UserId = userId.Value,
            ProductId = request.ProductId,
            OrderId = request.OrderId,
            OrderItemId = request.OrderItemId,
            Rating = NormalizeRating(request.Rating),
            Comment = (request.Comment ?? "").Trim(),
            ImageUrls = string.Join(',', images),
            IsVerifiedPurchase = true,
            IsActive = true,
            Status = "Published",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.ProductReviews.Add(review);
        await db.SaveChangesAsync();
        await RefreshProductRating(request.ProductId);

        review = await db.ProductReviews.Include(x => x.User).FirstAsync(x => x.Id == review.Id);
        return Ok(MapReview(review));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ProductReviewUpdateRequest request)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var review = await db.ProductReviews.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);
        if (review is null)
        {
            return NotFound(new { message = "Review not found." });
        }

        var images = NormalizeImages(request.ImageUrls);
        if (images.Count > 3)
        {
            return BadRequest(new { message = "Maximum 3 review images are allowed." });
        }

        review.Rating = NormalizeRating(request.Rating);
        review.Comment = (request.Comment ?? "").Trim();
        review.ImageUrls = string.Join(',', images);
        review.IsActive = request.IsActive;
        review.Status = request.IsActive ? "Published" : "Removed";
        review.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        await RefreshProductRating(review.ProductId);

        review = await db.ProductReviews.Include(x => x.User).FirstAsync(x => x.Id == id);
        return Ok(MapReview(review));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var review = await db.ProductReviews.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);
        if (review is null)
        {
            return NotFound(new { message = "Review not found." });
        }

        review.IsActive = false;
        review.Status = "Removed";
        review.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await RefreshProductRating(review.ProductId);

        return NoContent();
    }

    private async Task<(bool IsValid, string Message)> ValidateReviewRequest(int userId, int productId, int? orderId, int? orderItemId)
    {
        var productExists = await db.Products.AnyAsync(x => x.Id == productId && x.IsActive);
        if (!productExists)
        {
            return (false, "Product not found.");
        }

        if (!orderId.HasValue || !orderItemId.HasValue)
        {
            return (false, "Review needs a delivered order item.");
        }

        var order = await db.Orders
            .Include(x => x.Items)
            .Include(x => x.StatusHistory)
            .FirstOrDefaultAsync(x => x.Id == orderId.Value && x.UserId == userId);

        if (order is null)
        {
            return (false, "Order not found for this user.");
        }

        if (order.Status == "Cancelled" || TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate))) != "Delivered")
        {
            return (false, "You can review this product after delivery.");
        }

        var item = order.Items.FirstOrDefault(x => x.Id == orderItemId.Value && x.ProductId == productId);
        if (item is null)
        {
            return (false, "Product is not part of this order.");
        }

        var returned = await db.OrderRequests.AnyAsync(x =>
            x.UserId == userId &&
            x.OrderId == orderId.Value &&
            x.ProductId == productId &&
            x.RequestType == "Return" &&
            x.Status != "Rejected");

        if (returned)
        {
            return (false, "Returned products cannot be reviewed.");
        }

        var duplicate = await db.ProductReviews.AnyAsync(x =>
            x.UserId == userId &&
            x.ProductId == productId &&
            x.OrderItemId == orderItemId.Value);

        return duplicate ? (false, "Review already submitted for this order item.") : (true, "");
    }

    private async Task RefreshProductRating(int productId)
    {
        var product = await db.Products.FindAsync(productId);
        if (product is null)
        {
            return;
        }

        var activeReviews = await db.ProductReviews
            .Where(x => x.ProductId == productId && x.IsActive && x.Status == "Published")
            .ToListAsync();

        if (activeReviews.Count == 0)
        {
            product.Rating = 0;
            product.ReviewCount = 0;
        }
        else
        {
            product.Rating = Math.Round((decimal)activeReviews.Average(x => x.Rating), 1);
            product.ReviewCount = activeReviews.Count;
        }

        await db.SaveChangesAsync();
    }

    private static int NormalizeRating(int rating) => Math.Clamp(rating, 1, 5);

    private static List<string> NormalizeImages(IEnumerable<string>? images) =>
        (images ?? [])
            .Select(x => (x ?? "").Trim())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static string[] SplitImages(string? imageUrls) =>
        string.IsNullOrWhiteSpace(imageUrls)
            ? []
            : imageUrls.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static object MapReview(ProductReview review) => new
    {
        review.Id,
        review.UserId,
        UserName = review.User is null ? "FLEX Customer" : $"{review.User.FirstName} {review.User.LastName}".Trim(),
        review.ProductId,
        review.OrderId,
        review.OrderItemId,
        review.Rating,
        review.Comment,
        ImageUrls = SplitImages(review.ImageUrls),
        review.IsVerifiedPurchase,
        review.IsActive,
        review.Status,
        review.CreatedAt,
        review.UpdatedAt
    };
}
