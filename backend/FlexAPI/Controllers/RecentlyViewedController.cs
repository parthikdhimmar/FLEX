using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FlexAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/recently-viewed")]
public class RecentlyViewedController(ApplicationDbContext db) : ControllerBase
{
    private const int MaximumItems = 10;

    // GET THE CURRENT USER'S LATEST TEN PRODUCTS
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        return Ok(await LoadItemsAsync(userId.Value));
    }

    // ADD OR MOVE ONE OPENED PRODUCT TO THE FIRST POSITION
    [HttpPost]
    public async Task<IActionResult> Upsert(RecentlyViewedRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        if (!await db.Products.AnyAsync(x => x.Id == request.ProductId))
        {
            return NotFound(new { message = "Product not found." });
        }

        var row = await db.RecentlyViewedProducts.FirstOrDefaultAsync(x =>
            x.UserId == userId.Value && x.ProductId == request.ProductId);

        if (row is null)
        {
            db.RecentlyViewedProducts.Add(new RecentlyViewed
            {
                UserId = userId.Value,
                ProductId = request.ProductId,
                ViewedDate = DateTime.UtcNow
            });
        }
        else
        {
            row.ViewedDate = DateTime.UtcNow;
        }

        await db.SaveChangesAsync();
        await RemoveOldItemsAsync(userId.Value);

        return Ok(await LoadItemsAsync(userId.Value));
    }

    // MERGE GUEST LOCALSTORAGE ITEMS AFTER LOGIN
    [HttpPost("merge")]
    public async Task<IActionResult> Merge(RecentlyViewedMergeRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        var guestItems = (request.Items ?? Array.Empty<RecentlyViewedMergeItemRequest>())
            .Where(x => x.ProductId > 0)
            .GroupBy(x => x.ProductId)
            .Select(group => group.OrderByDescending(x => x.ViewedDate).First())
            .OrderByDescending(x => x.ViewedDate)
            .Take(MaximumItems)
            .ToList();

        if (guestItems.Count > 0)
        {
            var requestedProductIds = guestItems.Select(x => x.ProductId).ToList();
            /* =========================================================
    LOAD VALID PRODUCT IDS
 ========================================================= */
            var validProductIds = (await db.Products
                .Where(x => requestedProductIds.Contains(x.Id))
                .Select(x => x.Id)
                .ToListAsync())
                .ToHashSet();

            var currentRows = await db.RecentlyViewedProducts
                .Where(x => x.UserId == userId.Value)
                .ToDictionaryAsync(x => x.ProductId);

            foreach (var item in guestItems.Where(x => validProductIds.Contains(x.ProductId)))
            {
                var viewedDate = item.ViewedDate.Kind == DateTimeKind.Utc
                    ? item.ViewedDate
                    : item.ViewedDate.ToUniversalTime();

                if (currentRows.TryGetValue(item.ProductId, out var existing))
                {
                    if (viewedDate > existing.ViewedDate)
                    {
                        existing.ViewedDate = viewedDate;
                    }
                }
                else
                {
                    db.RecentlyViewedProducts.Add(new RecentlyViewed
                    {
                        UserId = userId.Value,
                        ProductId = item.ProductId,
                        ViewedDate = viewedDate
                    });
                }
            }

            await db.SaveChangesAsync();
            await RemoveOldItemsAsync(userId.Value);
        }

        return Ok(await LoadItemsAsync(userId.Value));
    }

    // CLEAR ALL RECENTLY VIEWED PRODUCTS FOR THE CURRENT USER
    [HttpDelete]
    public async Task<IActionResult> Clear()
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        var rows = await db.RecentlyViewedProducts
            .Where(x => x.UserId == userId.Value)
            .ToListAsync();

        db.RecentlyViewedProducts.RemoveRange(rows);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private int? GetCurrentUserId()
    {
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            ? userId
            : null;
    }

    private async Task<List<object>> LoadItemsAsync(int userId)
    {
        var rows = await db.RecentlyViewedProducts
            .Where(x => x.UserId == userId)
            .Include(x => x.Product)
            .OrderByDescending(x => x.ViewedDate)
            .Take(MaximumItems)
            .AsNoTracking()
            .ToListAsync();

        return rows.Select(x => (object)new
        {
            recentlyViewedId = x.Id,
            productId = x.ProductId,
            productName = x.Product!.Name,
            productImage = x.Product.ImageUrl,
            viewedDate = x.ViewedDate
        }).ToList();
    }

    private async Task RemoveOldItemsAsync(int userId)
    {
        var oldRows = await db.RecentlyViewedProducts
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.ViewedDate)
            .Skip(MaximumItems)
            .ToListAsync();

        if (oldRows.Count == 0) return;

        db.RecentlyViewedProducts.RemoveRange(oldRows);
        await db.SaveChangesAsync();
    }
}
