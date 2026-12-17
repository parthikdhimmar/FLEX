using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/payment-modes")]
public class PaymentModesController(ApplicationDbContext db) : ControllerBase
{
    // PUBLIC PAYMENT MODE LIST
    [AllowAnonymous]
    [HttpGet]
    public async Task<IActionResult> GetModes()
    {
        var modes = (await db.PaymentModes
            .Where(x => x.IsActive)
            .OrderBy(x => x.SortOrder)
            .AsNoTracking()
            .ToListAsync())
            .Where(x => !IsNetBanking(x))
            .Select(x => new { x.Id, x.Code, x.Name, x.Description, x.Icon })
            .ToList();

        return Ok(modes);
    }

    // SECURE CHECKOUT SUMMARY FOR THE LOGGED-IN USER
    [Authorize]
    [HttpGet("checkout")]
    public async Task<IActionResult> GetCheckout(
        [FromQuery] int? cartItemId,
        [FromQuery] int? productId,
        [FromQuery] int quantity = 1,
        [FromQuery] string? size = null,
        [FromQuery] string? couponCode = null)
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        if (cartItemId.HasValue && productId.HasValue)
        {
            return BadRequest(new { message = "Choose either cart checkout or Buy Now checkout." });
        }

        var directCheckout = productId.HasValue;
        List<CartItem> cartItems;

        if (directCheckout)
        {
            if (quantity < 1) return BadRequest(new { message = "Quantity must be at least 1." });
            if (string.IsNullOrWhiteSpace(size)) return BadRequest(new { message = "Please select a size before checkout." });

            var product = await db.Products
                .Include(x => x.Category)
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == productId.GetValueOrDefault() && x.IsActive);

            if (product is null) return NotFound(new { message = "Product not found." });
            if (product.StockQuantity < quantity)
            {
                return BadRequest(new { message = "This product does not have enough stock." });
            }

            cartItems =
            [
                new CartItem
                {
                    ProductId = product.Id,
                    Product = product,
                    Quantity = quantity,
                    Size = size.Trim().ToUpperInvariant()
                }
            ];
            var directValidation = ValidateLine(cartItems[0]);
            if (directValidation is not null) return BadRequest(new { message = directValidation });
        }
        else
        {
            var cartItemsQuery = db.CartItems
                .Where(x => x.UserId == userId.Value);

            if (cartItemId.HasValue)
            {
                cartItemsQuery = cartItemsQuery.Where(x => x.Id == cartItemId.Value);
            }

            cartItems = await cartItemsQuery
                .Include(x => x.Product)!
                .ThenInclude(x => x!.Category)
                .OrderBy(x => x.Id)
                .AsNoTracking()
                .ToListAsync();
        }

        if (!directCheckout && !cartItemId.HasValue)
        {
            cartItems = cartItems.Where(item => ValidateLine(item) is null).ToList();
            if (cartItems.Count == 0) return BadRequest(new { message = "Your cart has no available items. Remove the unavailable items to continue." });
        }

        var invalidPreviewLine = cartItems.Select(ValidateLine).FirstOrDefault(message => message is not null);
        if (invalidPreviewLine is not null) return BadRequest(new { message = invalidPreviewLine });

        var addresses = await db.Addresses
            .Where(x => x.UserId == userId.Value)
            .OrderByDescending(x => x.IsDefault)
            .ThenBy(x => x.Id)
            .AsNoTracking()
            .ToListAsync();

        var modes = (await db.PaymentModes
            .Where(x => x.IsActive)
            .OrderBy(x => x.SortOrder)
            .AsNoTracking()
            .ToListAsync())
            .Where(x => !IsNetBanking(x))
            .ToList();

        var baseTotals = CalculateTotals(cartItems);
        var (coupon, couponError) = await ResolveCouponAsync(
            userId.Value,
            couponCode,
            baseTotals.Subtotal,
            DateTime.UtcNow);
        if (couponError is not null)
        {
            return BadRequest(new { message = couponError });
        }

        var totals = CalculateTotals(cartItems, coupon?.ItemDiscount ?? 0);

        return Ok(new
        {
            paymentModes = modes.Select(x => new
            {
                x.Id,
                x.Code,
                x.Name,
                x.Description,
                x.Icon
            }),
            addresses = addresses.Select(x => new
            {
                x.Id,
                x.Label,
                x.FullName,
                x.Phone,
                x.AddressLine1,
                x.AddressLine2,
                x.City,
                x.State,
                x.PostalCode,
                x.Country,
                x.IsDefault
            }),
            items = cartItems.Select(x => new
            {
                x.Id,
                x.Quantity,
                x.Size,
                product = ApiMapper.Product(x.Product!)
            }),
            totals.Subtotal,
            totals.Discount,
            totals.Shipping,
            totals.Tax,
            totals.Total,
            couponCode = coupon?.Reward.CouponCode,
            couponTitle = coupon?.Reward.RewardTitle,
            couponMessage = coupon is null ? null : "Reward coupon applied."
        });
    }

    // CREATE AN ORDER USING THE SELECTED PAYMENT MODE
    [Authorize]
    [HttpPost("checkout")]
    public async Task<IActionResult> Checkout(CheckoutRequest request)
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        var paymentMode = await db.PaymentModes
            .FirstOrDefaultAsync(x => x.Id == request.PaymentModeId && x.IsActive);

        if (paymentMode is null || IsNetBanking(paymentMode))
        {
            return BadRequest(new { message = "Please select a valid payment mode." });
        }

        var address = await db.Addresses
            .FirstOrDefaultAsync(x => x.Id == request.AddressId && x.UserId == userId.Value);

        if (address is null)
        {
            return BadRequest(new { message = "Please select a valid delivery address." });
        }

        if (request.CartItemId.HasValue && request.ProductId.HasValue)
        {
            return BadRequest(new { message = "Choose either cart checkout or Buy Now checkout." });
        }

        var directCheckout = request.ProductId.HasValue;
        List<CartItem> cartItems;

        if (directCheckout)
        {
            if (request.Quantity < 1)
            {
                return BadRequest(new { message = "Quantity must be at least 1." });
            }
            if (string.IsNullOrWhiteSpace(request.Size))
            {
                return BadRequest(new { message = "Please select a size before checkout." });
            }

            var product = await db.Products
                .FirstOrDefaultAsync(x => x.Id == request.ProductId.GetValueOrDefault() && x.IsActive);

            if (product is null) return NotFound(new { message = "Product not found." });

            cartItems =
            [
                new CartItem
                {
                    ProductId = product.Id,
                    Product = product,
                    Quantity = request.Quantity,
                    Size = request.Size.Trim().ToUpperInvariant()
                }
            ];
        }
        else
        {
            var cartItemsQuery = db.CartItems
                .Where(x => x.UserId == userId.Value);

            if (request.CartItemId.HasValue)
            {
                cartItemsQuery = cartItemsQuery.Where(x => x.Id == request.CartItemId.Value);
            }

            cartItems = await cartItemsQuery
                .Include(x => x.Product)
                .ToListAsync();
        }

        if (!directCheckout && !request.CartItemId.HasValue)
        {
            cartItems = cartItems.Where(item => ValidateLine(item) is null).ToList();
        }

        if (cartItems.Count == 0)
        {
            return BadRequest(new { message = "Your cart has no available items. Remove the unavailable items to continue." });
        }

        var invalidLine = cartItems.Select(ValidateLine).FirstOrDefault(message => message is not null);
        if (invalidLine is not null)
        {
            return BadRequest(new { message = invalidLine });
        }

        var now = DateTime.UtcNow;
        var orderNumber = $"FX{now:yyMMddHHmmss}{Random.Shared.Next(100, 999)}";
        var shippingAddress = FormatAddress(address);

        await using var transaction = await db.Database.BeginTransactionAsync();

        var baseTotals = CalculateTotals(cartItems);
        var (coupon, couponError) = await ResolveCouponAsync(
            userId.Value,
            request.CouponCode,
            baseTotals.Subtotal,
            now);
        if (couponError is not null)
        {
            await transaction.RollbackAsync();
            return BadRequest(new { message = couponError });
        }

        var totals = CalculateTotals(cartItems, coupon?.ItemDiscount ?? 0);

        var order = new Order
        {
            UserId = userId.Value,
            OrderNumber = orderNumber,
            OrderDate = now,
            Status = "Processing",
            PaymentMethod = paymentMode.Name,
            Subtotal = totals.Subtotal,
            DiscountAmount = totals.Discount,
            Shipping = totals.Shipping,
            Tax = totals.Tax,
            TotalAmount = totals.Total,
            AppliedCouponCode = coupon?.Reward.CouponCode ?? "",
            ShippingAddress = shippingAddress,
            CourierPartner = "",
            TrackingId = "",
            EstimatedDelivery = TrackingService.GetDeliveredDate(now),
            StatusHistory =
            [
                new OrderStatusHistory { Status = "Processing", StatusDate = now }
            ],
            Items = cartItems.Select(x => new OrderItem
            {
                ProductId = x.ProductId,
                ProductName = x.Product!.Name,
                ImageUrl = x.Product.ImageUrl,
                Color = x.Product.Color,
                Size = x.Size,
                Quantity = x.Quantity,
                UnitPrice = x.Product.Price
            }).ToList()
        };

        foreach (var item in cartItems)
        {
            var affected = await db.Products
                .Where(product => product.Id == item.ProductId && product.IsActive && product.StockQuantity >= item.Quantity)
                .ExecuteUpdateAsync(setters => setters.SetProperty(product => product.StockQuantity, product => product.StockQuantity - item.Quantity));
            if (affected != 1)
            {
                await transaction.RollbackAsync();
                return Conflict(new { message = "Stock changed while checking out. Please review your cart and try again." });
            }

            item.Product!.StockQuantity -= item.Quantity;
            item.Product.SizeQuantities = ReduceSizeQuantity(item.Product.SizeQuantities, item.Size, item.Quantity);
        }

        db.Orders.Add(order);
        await db.SaveChangesAsync();

        if (coupon is not null)
        {
            var redeemedRows = await db.UserRewards
                .Where(x => x.Id == coupon.Reward.Id
                    && x.UserId == userId.Value
                    && x.Status == "Claimed")
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(x => x.Status, "Redeemed")
                    .SetProperty(x => x.RedeemedOrderId, order.Id)
                    .SetProperty(x => x.RedeemedAt, now));

            if (redeemedRows != 1)
            {
                await transaction.RollbackAsync();
                return Conflict(new { message = "This reward coupon was already used. Please choose another reward." });
            }

            db.Entry(coupon.Reward).State = EntityState.Detached;
        }

        var reward = RewardCatalog.Create(userId.Value, order.Id, now);
        db.UserRewards.Add(reward);
        if (!directCheckout)
        {
            db.CartItems.RemoveRange(cartItems);
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Order placed successfully.",
            order.Id,
            order.OrderNumber,
            order.Status,
            order.PaymentMethod,
            order.DiscountAmount,
            order.AppliedCouponCode,
            order.TotalAmount,
            order.EstimatedDelivery,
            rewardId = reward.Id,
            rewardStatus = reward.Status
        });
    }

    private int? GetCurrentUserId()
    {
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            ? userId
            : null;
    }

    private static bool IsNetBanking(PaymentMode mode) =>
        mode.Code.Replace(" ", "", StringComparison.OrdinalIgnoreCase)
            .Replace("_", "", StringComparison.OrdinalIgnoreCase)
            .Equals("NETBANKING", StringComparison.OrdinalIgnoreCase)
        || mode.Name.Equals("Net Banking", StringComparison.OrdinalIgnoreCase);

    private async Task<(CouponApplication? Reward, string? Error)> ResolveCouponAsync(
        int userId,
        string? rawCode,
        decimal subtotal,
        DateTime now)
    {
        var code = NormalizeCouponCode(rawCode);
        if (code is null) return (null, null);

        var reward = await db.UserRewards
            .Include(x => x.Order)
            .FirstOrDefaultAsync(x => x.UserId == userId && x.CouponCode == code);

        if (reward is null)
            return (null, "Coupon code not found. Copy the code from My Rewards and try again.");
        if (reward.Status == "Redeemed")
            return (null, "This reward coupon has already been used.");
        if (reward.Status != "Claimed")
            return (null, "Claim this reward in My Rewards before using its coupon code.");
        if (now >= reward.ExpiresAt)
            return (null, "This reward coupon has expired.");
        if (reward.Order?.Status is "Cancelled" or "Returned")
            return (null, "This reward is no longer available because its order was closed.");
        if (reward.MinimumOrderAmount is > 0 && subtotal < reward.MinimumOrderAmount.Value)
            return (null, $"This reward requires a minimum order of ₹{reward.MinimumOrderAmount.Value:N0}.");

        if (reward.RewardType == "FreeShipping")
            return (null, "This delivery reward is no longer available. Please choose another reward.");

        var itemDiscount = reward.DiscountPercent is > 0
            ? Math.Round(subtotal * reward.DiscountPercent.Value / 100m, 2)
            : reward.DiscountAmount is > 0
                ? reward.DiscountAmount.Value
                : 0;

        if (reward.MaximumDiscountAmount is > 0)
            itemDiscount = Math.Min(itemDiscount, reward.MaximumDiscountAmount.Value);
        itemDiscount = Math.Min(Math.Max(itemDiscount, 0), subtotal);

        if (itemDiscount <= 0)
            return (null, "This reward does not contain a usable coupon discount.");

        return (new CouponApplication(reward, itemDiscount), null);
    }

    private static string? NormalizeCouponCode(string? rawCode)
    {
        var code = rawCode?.Trim().ToUpperInvariant();
        return string.IsNullOrWhiteSpace(code) ? null : code;
    }

    private static (decimal Subtotal, decimal Discount, decimal Shipping, decimal Tax, decimal Total) CalculateTotals(
        IEnumerable<CartItem> cartItems,
        decimal itemDiscount = 0)
    {
        var subtotal = cartItems.Sum(x => x.Product!.Price * x.Quantity);
        var safeItemDiscount = Math.Min(Math.Max(itemDiscount, 0), subtotal);
        var shippingCost = ShippingPolicy.Calculate(subtotal);
        var discount = safeItemDiscount;
        var tax = Math.Round((subtotal - safeItemDiscount) * 0.12m, 2);
        return (subtotal, discount, shippingCost, tax, subtotal - safeItemDiscount + shippingCost + tax);
    }

    private sealed record CouponApplication(UserReward Reward, decimal ItemDiscount);

    private static string? ValidateLine(CartItem item)
    {
        if (item.Product is null || !item.Product.IsActive) return "One or more products are no longer available.";
        if (item.Quantity < 1 || item.Quantity > 50) return "Each product quantity must be between 1 and 50.";
        if (item.Product.StockQuantity < item.Quantity) return $"{item.Product.Name} does not have enough stock.";

        var sizes = item.Product.Sizes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (sizes.Length > 0 && !sizes.Contains(item.Size, StringComparer.OrdinalIgnoreCase))
            return $"The selected size for {item.Product.Name} is not available.";
        if (!string.IsNullOrWhiteSpace(item.Product.SizeQuantities)
            && (!TryGetSizeQuantity(item.Product.SizeQuantities, item.Size, out var quantity) || quantity < item.Quantity))
            return $"The selected size for {item.Product.Name} does not have enough stock.";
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

    private static string ReduceSizeQuantity(string? raw, string size, int amount)
    {
        if (string.IsNullOrWhiteSpace(raw)) return raw ?? "";
        var rows = raw.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(value => value.Split(':', 2, StringSplitOptions.TrimEntries))
            .Where(value => value.Length == 2 && int.TryParse(value[1], out _))
            .ToDictionary(value => value[0].Trim().ToUpperInvariant(), value => int.Parse(value[1]), StringComparer.OrdinalIgnoreCase);
        if (!rows.TryGetValue(size, out var current)) return raw;
        rows[size] = Math.Max(0, current - amount);
        return string.Join(';', rows.Select(value => $"{value.Key}:{value.Value}"));
    }

    private static string FormatAddress(Address address)
    {
        var parts = new[]
        {
            address.AddressLine1,
            address.AddressLine2,
            address.City,
            address.State,
            address.PostalCode,
            address.Country
        };

        return string.Join(", ", parts.Where(x => !string.IsNullOrWhiteSpace(x)));
    }
}
