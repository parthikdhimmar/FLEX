using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/users/{userId:int}/cart")]
[Authorize]
[UserScope]
public class CartController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(int userId)
    {
        var items = await db.CartItems
            .Where(x => x.UserId == userId)
            .Include(x => x.Product)!
            .ThenInclude(x => x!.Category)
            .OrderByDescending(x => x.Id)
            .ToListAsync();

        var itemRows = items.Select(item => new
        {
            Item = item,
            AvailabilityMessage = GetAvailabilityMessage(item, items)
        }).ToList();
        var availableItems = itemRows.Where(row => row.AvailabilityMessage is null).Select(row => row.Item).ToList();
        var subtotal = availableItems.Sum(x => x.Product!.Price * x.Quantity);
        var shipping = ShippingPolicy.Calculate(subtotal);
        var tax = Math.Round(subtotal * .12m, 2);

        return Ok(new
        {
            Items = itemRows.Select(row => new
            {
                Id = row.Item.Id,
                Quantity = row.Item.Quantity,
                Size = row.Item.Size,
                IsAvailable = row.AvailabilityMessage is null,
                AvailabilityMessage = row.AvailabilityMessage,
                Product = ApiMapper.Product(row.Item.Product!)
            }),
            Subtotal = subtotal,
            Shipping = shipping,
            Tax = tax,
            Total = subtotal + shipping + tax
        });
    }

    [HttpPost]
    public async Task<IActionResult> Add(int userId, CartCreateRequest request)
    {
        if (request.Quantity < 1 || request.Quantity > 50)
            return BadRequest(new { message = "Quantity must be between 1 and 50." });

        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == request.ProductId && x.IsActive);
        if (product is null) return NotFound(new { message = "Product not found." });
        if (string.IsNullOrWhiteSpace(request.Size))
            return BadRequest(new { message = "Please select a size before adding this product." });
        if (product.StockQuantity < request.Quantity)
            return BadRequest(new { message = "This product is out of stock." });

        var size = request.Size.Trim().ToUpperInvariant();
        var sizes = product.Sizes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (sizes.Length > 0 && !sizes.Contains(size, StringComparer.OrdinalIgnoreCase))
            return BadRequest(new { message = "The selected size is not available." });

        var matchingItems = await db.CartItems
            .Where(x => x.UserId == userId && x.ProductId == request.ProductId)
            .OrderBy(x => x.Id)
            .ToListAsync();
        var replacement = request.ReplaceExisting
            ? matchingItems.FirstOrDefault(x => x.Size.Equals(size, StringComparison.OrdinalIgnoreCase))
            : null;
        var otherItems = matchingItems
            .Where(x => replacement is null || x.Id != replacement.Id)
            .ToList();

        var existingProductQuantity = otherItems.Sum(x => x.Quantity);
        if (product.StockQuantity < existingProductQuantity + request.Quantity)
            return BadRequest(new { message = "Your bag already contains the maximum available quantity of this product." });

        var existingSizeQuantity = otherItems
            .Where(x => x.Size.Equals(size, StringComparison.OrdinalIgnoreCase))
            .Sum(x => x.Quantity);
        if (!string.IsNullOrWhiteSpace(product.SizeQuantities)
            && (!TryGetSizeQuantity(product.SizeQuantities, size, out var sizeStock)
                || sizeStock < existingSizeQuantity + request.Quantity))
            return BadRequest(new { message = "Your bag already contains the maximum available quantity for this size." });

        if (replacement is not null)
        {
            replacement.Quantity = request.Quantity;
            replacement.Size = size;
            await db.SaveChangesAsync();
            return Ok(new { message = "Cart item replaced.", cartItemId = replacement.Id });
        }

        // Every normal Add-to-bag action creates its own line item. This keeps
        // separate records even when product and size are identical.
        var item = new CartItem
        {
            UserId = userId,
            ProductId = request.ProductId,
            Quantity = request.Quantity,
            Size = size
        };
        db.CartItems.Add(item);
        await db.SaveChangesAsync();
        return Ok(new { message = "Added to cart.", cartItemId = item.Id });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int userId, int id, CartUpdateRequest request)
    {
        if (request.Quantity < 1 || request.Quantity > 50)
            return BadRequest(new { message = "Quantity must be between 1 and 50." });

        var item = await db.CartItems
            .Include(x => x.Product)
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (item is null) return NotFound();
        if (item.Product is null || !item.Product.IsActive)
            return BadRequest(new { message = "This product is no longer available." });

        var otherItems = await db.CartItems
            .Where(x => x.UserId == userId && x.ProductId == item.ProductId && x.Id != id)
            .ToListAsync();
        if (item.Product.StockQuantity < otherItems.Sum(x => x.Quantity) + request.Quantity)
            return BadRequest(new { message = "Your bag already contains the maximum available quantity of this product." });

        var otherSizeQuantity = otherItems
            .Where(x => x.Size.Equals(item.Size, StringComparison.OrdinalIgnoreCase))
            .Sum(x => x.Quantity);
        if (!string.IsNullOrWhiteSpace(item.Product.SizeQuantities)
            && (!TryGetSizeQuantity(item.Product.SizeQuantities, item.Size, out var sizeStock)
                || sizeStock < otherSizeQuantity + request.Quantity))
            return BadRequest(new { message = "Your bag already contains the maximum available quantity for this size." });

        item.Quantity = request.Quantity;
        await db.SaveChangesAsync();
        return Ok(new { message = "Cart updated." });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int userId, int id)
    {
        var item = await db.CartItems.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (item is not null)
        {
            db.Remove(item);
            await db.SaveChangesAsync();
        }

        return NoContent();
    }

    private static string? GetAvailabilityMessage(CartItem item, IReadOnlyCollection<CartItem> cartItems)
    {
        if (item.Product is null || !item.Product.IsActive) return "This product is no longer available.";
        if (item.Quantity < 1) return "This cart quantity is invalid.";

        var productQuantity = cartItems
            .Where(x => x.ProductId == item.ProductId)
            .Sum(x => x.Quantity);
        if (item.Product.StockQuantity < productQuantity) return "This product is out of stock.";

        var sizes = item.Product.Sizes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (sizes.Length > 0 && !sizes.Contains(item.Size, StringComparer.OrdinalIgnoreCase))
            return "This size is no longer available.";

        var sizeQuantity = cartItems
            .Where(x => x.ProductId == item.ProductId
                && x.Size.Equals(item.Size, StringComparison.OrdinalIgnoreCase))
            .Sum(x => x.Quantity);
        if (!string.IsNullOrWhiteSpace(item.Product.SizeQuantities)
            && (!TryGetSizeQuantity(item.Product.SizeQuantities, item.Size, out var sizeStock)
                || sizeStock < sizeQuantity))
            return "This size is out of stock.";

        return null;
    }

    private static bool TryGetSizeQuantity(string? raw, string size, out int quantity)
    {
        quantity = 0;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        var row = raw.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(value => value.Split(':', 2, StringSplitOptions.TrimEntries))
            .FirstOrDefault(value => value.Length == 2 && value[0].Equals(size, StringComparison.OrdinalIgnoreCase));
        return row is not null && int.TryParse(row[1], out quantity);
    }
}
