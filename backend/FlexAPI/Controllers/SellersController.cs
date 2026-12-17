using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/sellers")]
[Authorize]
[SellerScope]
public class SellersController(
    ApplicationDbContext db,
    RefreshTokenService sessions) : ControllerBase
{
    private static readonly string[] OrderStatuses = TrackingService.SellerOrderStatuses;
    private static readonly string[] ReturnStatuses = TrackingService.ReturnStatuses;
    private static readonly string[] CancellationStatuses = TrackingService.CancellationStatuses;

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register(SellerRegisterRequest request)
    {
        var email = EmailSecurity.NormalizeEmail(request.Email);
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Email and password are required." });
        if (!EmailSecurity.IsValidEmail(email))
            return BadRequest(new { message = "Enter a valid seller email address." });
        if (!IsStrongPassword(request.Password))
            return BadRequest(new { message = "Password must be at least 8 characters and include uppercase, lowercase, and a number." });
        if (!request.AgreementsAccepted)
            return BadRequest(new { message = "Please accept the Seller Agreement, Privacy Policy, and Terms of Service." });
        if (string.IsNullOrWhiteSpace(request.Phone) || string.IsNullOrWhiteSpace(request.SellerName)
            || string.IsNullOrWhiteSpace(request.StoreName) || string.IsNullOrWhiteSpace(request.StoreCategory)
            || string.IsNullOrWhiteSpace(request.StoreAddress1) || string.IsNullOrWhiteSpace(request.StoreCity)
            || string.IsNullOrWhiteSpace(request.StoreState) || string.IsNullOrWhiteSpace(request.StorePincode)
            || string.IsNullOrWhiteSpace(request.AccountHolderName) || string.IsNullOrWhiteSpace(request.AccountNumber)
            || string.IsNullOrWhiteSpace(request.IfscCode) || string.IsNullOrWhiteSpace(request.PanCardNumber)
            || string.IsNullOrWhiteSpace(request.AadhaarNumber))
            return BadRequest(new { message = "Complete all required seller, storefront, and payout details." });

        var phone = request.Phone.Trim();
        var pincode = request.StorePincode.Trim();
        var accountNumber = request.AccountNumber.Trim();
        var ifscCode = request.IfscCode.Trim().ToUpperInvariant();
        var panCardNumber = request.PanCardNumber.Trim().ToUpperInvariant();
        var aadhaarNumber = request.AadhaarNumber.Trim();
        if (!Regex.IsMatch(phone, @"^\+?[0-9\s-]{7,20}$"))
            return BadRequest(new { message = "Enter a valid phone number." });
        if (!Regex.IsMatch(pincode, @"^\d{6}$"))
            return BadRequest(new { message = "Enter a valid 6-digit pincode." });
        if (!Regex.IsMatch(accountNumber, @"^\d{6,20}$"))
            return BadRequest(new { message = "Enter a valid bank account number." });
        if (!Regex.IsMatch(ifscCode, @"^[A-Z]{4}0[A-Z0-9]{6}$"))
            return BadRequest(new { message = "Enter a valid 11-character IFSC code." });
        if (!Regex.IsMatch(panCardNumber, @"^[A-Z]{5}\d{4}[A-Z]$"))
            return BadRequest(new { message = "Enter a valid 10-character PAN number." });
        if (!Regex.IsMatch(aadhaarNumber, @"^\d{12}$"))
            return BadRequest(new { message = "Enter a valid 12-digit Aadhaar number." });
        if (await db.Sellers.AnyAsync(x => x.Email == email))
            return Conflict(new { message = "A seller account already exists for this email." });

        var seller = new Seller
        {
            Email = email,
            Phone = phone,
            PasswordHash = PasswordService.Hash(request.Password),
            SellerName = request.SellerName.Trim(),
            StoreName = request.StoreName.Trim(),
            StoreCategory = request.StoreCategory.Trim(),
            StoreAddress1 = request.StoreAddress1.Trim(),
            StoreAddress2 = request.StoreAddress2?.Trim() ?? "",
            StoreCity = request.StoreCity.Trim(),
            StoreState = request.StoreState.Trim(),
            StorePincode = pincode,
            StoreLogoUrl = request.StoreLogoUrl?.Trim() ?? "",
            AccountHolderName = request.AccountHolderName.Trim(),
            AccountNumber = accountNumber,
            IfscCode = ifscCode,
            PanCardNumber = panCardNumber,
            AadhaarNumber = aadhaarNumber,
            AgreementsAccepted = true,
            AgreementsAcceptedAt = DateTime.UtcNow,
            AgreementsVersion = string.IsNullOrWhiteSpace(request.AgreementsVersion) ? "2026-09" : request.AgreementsVersion.Trim()
        };

        db.Sellers.Add(seller);
        await db.SaveChangesAsync();
        var tokens = await sessions.CreateSellerSessionAsync(seller);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(SellerSummary(seller, tokens.AccessToken));
    }

    [HttpPut("{sellerId}/agreement")]
    public async Task<IActionResult> AcceptAgreement(string sellerId, SellerAgreementRequest request)
    {
        if (!request.AgreementsAccepted)
            return BadRequest(new { message = "Please accept the Seller Agreement, Privacy Policy, and Terms of Service." });

        var seller = await db.Sellers.FirstOrDefaultAsync(x => x.Id == sellerId && x.IsActive);
        if (seller is null) return NotFound(new { message = "Seller not found." });

        seller.AgreementsAccepted = true;
        seller.AgreementsAcceptedAt = DateTime.UtcNow;
        seller.AgreementsVersion = string.IsNullOrWhiteSpace(request.AgreementsVersion) ? "2026-09" : request.AgreementsVersion.Trim();
        await db.SaveChangesAsync();
        return Ok(SellerSummary(seller));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login(SellerLoginRequest request)
    {
        var email = EmailSecurity.NormalizeEmail(request.Email);
        var seller = await db.Sellers.FirstOrDefaultAsync(x => x.Email == email && x.IsActive);
        if (seller is null || !PasswordService.Verify(request.Password, seller.PasswordHash))
            return Unauthorized(new { message = "Invalid seller email or password." });
        if (PasswordService.NeedsRehash(seller.PasswordHash))
        {
            seller.PasswordHash = PasswordService.Hash(request.Password);
            await db.SaveChangesAsync();
        }
        var tokens = await sessions.CreateSellerSessionAsync(seller);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(SellerSummary(seller, tokens.AccessToken));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh()
    {
        var tokens = await sessions.RefreshSellerSessionAsync(Request.Cookies[AuthCookies.SellerRefreshToken]);
        if (tokens is null)
        {
            AuthCookies.Delete(Response, AuthCookies.SellerRefreshToken, "/api/sellers", Request.IsHttps);
            return Unauthorized(new { message = "Your seller session has expired. Please sign in again." });
        }

        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new { token = tokens.AccessToken });
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        await sessions.RevokeAsync(Request.Cookies[AuthCookies.SellerRefreshToken]);
        AuthCookies.Delete(Response, AuthCookies.SellerRefreshToken, "/api/sellers", Request.IsHttps);
        return NoContent();
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetSellers()
    {
        var sellers = await db.Sellers.AsNoTracking()
            .OrderBy(x => x.StoreName)
            .ToListAsync();
        return Ok(sellers.Select(seller => SellerSummary(seller)));
    }

    [HttpGet("{sellerId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetSeller(string sellerId)
    {
        var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == sellerId);
        return seller is null ? NotFound(new { message = "Seller not found." }) : Ok(SellerSummary(seller));
    }

    [HttpGet("{sellerId}/profile")]
    public async Task<IActionResult> Profile(string sellerId)
    {
        var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == sellerId);
        return seller is null ? NotFound(new { message = "Seller not found." }) : Ok(SellerProfile(seller));
    }

    [HttpPut("{sellerId}/profile")]
    public async Task<IActionResult> UpdateProfile(string sellerId, SellerProfileUpdateRequest request)
    {
        var seller = await db.Sellers.FirstOrDefaultAsync(x => x.Id == sellerId);
        if (seller is null) return NotFound(new { message = "Seller not found." });
        if (string.IsNullOrWhiteSpace(request.SellerName) || string.IsNullOrWhiteSpace(request.StoreName))
            return BadRequest(new { message = "Seller name and store name are required." });

        seller.SellerName = request.SellerName.Trim(); seller.StoreName = request.StoreName.Trim();
        seller.StoreLogoUrl = request.StoreLogoUrl.Trim(); seller.StoreCategory = request.StoreCategory.Trim(); seller.Phone = request.Phone.Trim();
        seller.StoreAddress1 = request.StoreAddress1.Trim(); seller.StoreAddress2 = request.StoreAddress2.Trim(); seller.StoreCity = request.StoreCity.Trim();
        seller.StoreState = request.StoreState.Trim(); seller.StorePincode = request.StorePincode.Trim(); seller.AccountHolderName = request.AccountHolderName.Trim();
        seller.AccountNumber = request.AccountNumber.Trim(); seller.IfscCode = request.IfscCode.Trim(); seller.PanCardNumber = request.PanCardNumber.Trim();
        seller.AadhaarNumber = request.AadhaarNumber.Trim();
        await db.SaveChangesAsync();
        return Ok(SellerProfile(seller));
    }

    [HttpGet("{sellerId}/dashboard")]
    public async Task<IActionResult> Dashboard(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var products = await db.Products.AsNoTracking().Where(x => x.SellerId == sellerId && x.IsActive).ToListAsync();
        var items = await db.OrderItems.Include(x => x.Order).ThenInclude(x => x!.StatusHistory).Include(x => x.Product)
            .Where(x => x.Product != null && x.Product!.SellerId == sellerId).ToListAsync();
        var trackingChanged = false;
        foreach (var order in items.Select(item => item.Order).Where(order => order is not null).DistinctBy(order => order!.Id))
            trackingChanged |= TrackingService.AdvanceOrder(order!, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();
        var activeItems = items.Where(x => !IsCancelled(x.Order?.Status)).ToList();

        return Ok(new
        {
            GrossRevenue = activeItems.Sum(x => x.UnitPrice * x.Quantity),
            Orders = activeItems.Select(x => x.OrderId).Distinct().Count(),
            UnitsSold = activeItems.Sum(x => x.Quantity),
            InventoryQuantity = products.Sum(x => x.StockQuantity),
            PendingOrders = items.Where(x => string.Equals(x.Order?.Status, "Processing", StringComparison.OrdinalIgnoreCase))
                .Select(x => x.OrderId).Distinct().Count(),
            ProductCount = products.Count,
            Products = products.OrderByDescending(x => x.CreatedAt).Select(ApiMapper.Product)
        });
    }

    [HttpGet("{sellerId}/products")]
    public async Task<IActionResult> Products(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var products = await db.Products.AsNoTracking().Include(x => x.Category).Include(x => x.Seller)
            .Where(x => x.SellerId == sellerId).OrderByDescending(x => x.CreatedAt).ToListAsync();
        return Ok(products.Select(ApiMapper.Product));
    }

    [HttpGet("{sellerId}/products/{productId:int}")]
    public async Task<IActionResult> Product(string sellerId, int productId)
    {
        var product = await db.Products.AsNoTracking()
            .Include(x => x.Category)
            .Include(x => x.Seller)
            .FirstOrDefaultAsync(x => x.Id == productId && x.SellerId == sellerId);
        if (product is null) return NotFound(new { message = "Seller product not found." });

        var items = await db.OrderItems.AsNoTracking()
            .Include(x => x.Order)
            .Where(x => x.ProductId == productId)
            .OrderByDescending(x => x.Order!.OrderDate)
            .ToListAsync();
        var reviews = await db.ProductReviews.AsNoTracking()
            .Where(x => x.ProductId == productId && x.IsActive)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new { x.Id, x.Rating, x.Comment, x.IsVerifiedPurchase, x.Status, x.CreatedAt })
            .ToListAsync();

        return Ok(new
        {
            Product = ApiMapper.Product(product),
            Summary = new
            {
                Orders = items.Select(x => x.OrderId).Distinct().Count(),
                UnitsSold = items.Sum(x => x.Quantity),
                Revenue = items.Sum(x => x.UnitPrice * x.Quantity),
                ReviewCount = reviews.Count,
                AverageRating = reviews.Count == 0 ? 0 : Math.Round(reviews.Average(x => x.Rating), 1)
            },
            Orders = items.Select(x => new
            {
                x.OrderId,
                OrderNumber = x.Order!.OrderNumber,
                x.Order.OrderDate,
                x.Order.Status,
                x.Quantity,
                x.UnitPrice,
                LineTotal = x.UnitPrice * x.Quantity,
                x.Size,
                x.Color
            }),
            Reviews = reviews
        });
    }

    [HttpGet("{sellerId}/inventory")]
    public async Task<IActionResult> Inventory(string sellerId, [FromQuery] int lowStockThreshold = 5)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        lowStockThreshold = Math.Clamp(lowStockThreshold, 0, 100000);
        var products = await db.Products.AsNoTracking().Include(x => x.Category).Include(x => x.Seller)
            .Where(x => x.SellerId == sellerId && x.IsActive).OrderBy(x => x.StockQuantity).ThenBy(x => x.Name).ToListAsync();
        return Ok(new
        {
            TotalProducts = products.Count,
            TotalUnits = products.Sum(x => x.StockQuantity),
            LowStockCount = products.Count(x => x.StockQuantity <= lowStockThreshold),
            LowStockThreshold = lowStockThreshold,
            Products = products.Select(ApiMapper.Product)
        });
    }

    [HttpGet("{sellerId}/analytics")]
    public async Task<IActionResult> Analytics(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var products = await db.Products.AsNoTracking().Where(x => x.SellerId == sellerId && x.IsActive).ToListAsync();
        var items = await db.OrderItems.Include(x => x.Order).ThenInclude(x => x!.StatusHistory)
            .Where(x => x.Product != null && x.Product.SellerId == sellerId).ToListAsync();
        var trackingChanged = false;
        foreach (var order in items.Select(item => item.Order).Where(order => order is not null).DistinctBy(order => order!.Id))
            trackingChanged |= TrackingService.AdvanceOrder(order!, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();
        var activeItems = items.Where(x => !IsCancelled(x.Order?.Status)).ToList();
        var topProducts = activeItems.GroupBy(x => new { x.ProductId, x.ProductName })
            .Select(group => new
            {
                productId = group.Key.ProductId,
                productName = group.Key.ProductName,
                unitsSold = group.Sum(x => x.Quantity),
                revenue = group.Sum(x => x.UnitPrice * x.Quantity)
            })
            .OrderByDescending(x => x.unitsSold).ThenByDescending(x => x.revenue).Take(8).ToList();

        return Ok(new
        {
            productCount = products.Count,
            inventoryUnits = products.Sum(x => x.StockQuantity),
            orderCount = activeItems.Select(x => x.OrderId).Distinct().Count(),
            unitsSold = activeItems.Sum(x => x.Quantity),
            grossRevenue = activeItems.Sum(x => x.UnitPrice * x.Quantity),
            lowStockCount = products.Count(x => x.StockQuantity <= 5),
            topProducts,
            orderStatuses = items.GroupBy(x => x.Order is null
                    ? "Unknown"
                    : TrackingService.GetTrackingStatus(x.Order.OrderDate, x.Order.Status, x.Order.StatusHistory.Select(history => (history.Status, history.StatusDate))))
                .Select(group => new { status = group.Key, orders = group.Select(x => x.OrderId).Distinct().Count() })
                .OrderByDescending(x => x.orders)
        });
    }

    [HttpGet("{sellerId}/orders")]
    public async Task<IActionResult> Orders(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var items = await db.OrderItems.Include(x => x.Order).ThenInclude(x => x!.StatusHistory).Include(x => x.Product)
            .Where(x => x.Product != null && x.Product!.SellerId == sellerId)
            .OrderByDescending(x => x.Order!.OrderDate).ToListAsync();

        var trackingChanged = false;
        foreach (var order in items.Select(item => item.Order).Where(order => order is not null).DistinctBy(order => order!.Id))
            trackingChanged |= TrackingService.AdvanceOrder(order!, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();

        var orderIds = items.Select(x => x.OrderId).Distinct().ToArray();
        var appliedRewards = orderIds.Length == 0
            ? new Dictionary<int, UserReward>()
            : await db.UserRewards
                .AsNoTracking()
                .Where(x => x.RedeemedOrderId.HasValue
                    && orderIds.Contains(x.RedeemedOrderId.Value)
                    && x.Status == "Redeemed")
                .ToDictionaryAsync(x => x.RedeemedOrderId!.Value);

        var rows = items.Select(x =>
        {
            appliedRewards.TryGetValue(x.OrderId, out var reward);
            return new
            {
                orderId = x.OrderId,
                orderNumber = x.Order!.OrderNumber,
                orderDate = x.Order.OrderDate,
                status = TrackingService.GetTrackingStatus(x.Order.OrderDate, x.Order.Status, x.Order.StatusHistory.Select(history => (history.Status, history.StatusDate))),
                sellerStatus = TrackingService.GetSellerOrderStatus(x.Order),
                isAutomaticTracking = x.Order.Status is "Processing" or "Packed" or "Shipped" or "In Transit" or "Out for Delivery" or "Delivered",
                statusUpdatedAt = x.Order.StatusHistory.OrderByDescending(history => history.StatusDate).Select(history => (DateTime?)history.StatusDate).FirstOrDefault(),
                customerTotal = x.UnitPrice * x.Quantity,
                appliedCouponCode = string.IsNullOrWhiteSpace(x.Order.AppliedCouponCode) ? null : x.Order.AppliedCouponCode,
                appliedReward = reward is null ? null : new
                {
                    id = reward.Id,
                    title = reward.RewardTitle,
                    type = reward.RewardType,
                    message = reward.RewardMessage,
                    details = reward.RewardDetails,
                    couponCode = reward.CouponCode,
                    redeemedAt = reward.RedeemedAt
                },
                x.ProductId,
                x.ProductName,
                x.ImageUrl,
                x.Size,
                x.Color,
                x.Quantity,
                x.UnitPrice
            };
        }).ToList();

        return Ok(rows);
    }

    [HttpGet("{sellerId}/orders/{orderId:int}")]
    public async Task<IActionResult> Order(string sellerId, int orderId)
    {
        if (!await SellerOwnsOrder(sellerId, orderId)) return NotFound(new { message = "Seller order not found." });
        var order = await db.Orders
            .Include(x => x.User)
            .Include(x => x.Items).ThenInclude(x => x.Product)
            .Include(x => x.StatusHistory)
            .Include(x => x.Reward)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == orderId);
        if (order is null) return NotFound(new { message = "Seller order not found." });

        if (TrackingService.AdvanceOrder(order, DateTime.UtcNow)) await db.SaveChangesAsync();
        var currentStatus = TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate)));

        var sellerItems = order.Items.Where(item => item.Product?.SellerId == sellerId).ToList();
        return Ok(new
        {
            OrderId = order.Id,
            order.OrderNumber,
            order.OrderDate,
            Status = currentStatus,
            order.PaymentMethod,
            order.Subtotal,
            order.DiscountAmount,
            order.Shipping,
            order.Tax,
            order.TotalAmount,
            order.AppliedCouponCode,
            order.ShippingAddress,
            order.EstimatedDelivery,
            Customer = order.User is null ? null : new { order.User.FirstName, order.User.LastName, order.User.Email, order.User.Phone },
            Items = sellerItems.Select(item => new
            {
                item.Id,
                item.ProductId,
                item.ProductName,
                item.ImageUrl,
                item.Color,
                item.Size,
                item.Quantity,
                item.UnitPrice,
                LineTotal = item.UnitPrice * item.Quantity
            }),
            StatusHistory = TrackingService.GetTimeline(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate))),
            Reward = order.Reward is null ? null : new
            {
                order.Reward.Id,
                order.Reward.RewardTitle,
                order.Reward.RewardType,
                order.Reward.Status,
                order.Reward.CouponCode,
                order.Reward.CreatedAt,
                order.Reward.RedeemedAt
            }
        });
    }

    [HttpGet("{sellerId}/rewards")]
    public async Task<IActionResult> Rewards(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId))
            return NotFound(new { message = "Seller not found." });

        var rewards = await db.UserRewards
            .AsNoTracking()
            .Include(x => x.Order)
            .ThenInclude(order => order!.Items)
            .ThenInclude(item => item.Product)
            .Where(x => x.Order != null && x.Order.Items.Any(item => item.Product != null && item.Product.SellerId == sellerId))
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        return Ok(rewards.Select(reward => new
        {
            reward.Id,
            reward.OrderId,
            orderNumber = reward.Order?.OrderNumber ?? "-",
            reward.RewardTitle,
            reward.RewardType,
            reward.Status,
            reward.CreatedAt,
            reward.RevealedAt,
            reward.ClaimedAt,
            reward.RedeemedAt,
            expiresAt = reward.Status == "Available" || reward.RewardType == "NoWin"
                ? (DateTime?)null
                : reward.ExpiresAt
        }));
    }

    [HttpGet("{sellerId}/rewards/{rewardId:int}")]
    public async Task<IActionResult> Reward(string sellerId, int rewardId)
    {
        var reward = await db.UserRewards.AsNoTracking()
            .Include(x => x.Order).ThenInclude(x => x!.Items).ThenInclude(x => x.Product)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == rewardId);
        if (reward is null || reward.Order is null || !reward.Order.Items.Any(item => item.Product?.SellerId == sellerId))
            return NotFound(new { message = "Seller reward not found." });

        return Ok(new
        {
            reward.Id,
            reward.OrderId,
            OrderNumber = reward.Order.OrderNumber,
            reward.RewardTitle,
            reward.RewardType,
            reward.RewardMessage,
            reward.RewardDetails,
            reward.CouponCode,
            reward.Status,
            reward.CreatedAt,
            reward.RevealedAt,
            reward.ClaimedAt,
            reward.RedeemedAt,
            reward.ExpiresAt,
            Products = reward.Order.Items.Where(item => item.Product?.SellerId == sellerId).Select(item => new
            {
                item.ProductId,
                item.ProductName,
                item.ImageUrl,
                item.Quantity,
                item.UnitPrice,
                LineTotal = item.UnitPrice * item.Quantity
            })
        });
    }

    [HttpPut("{sellerId}/orders/{orderId:int}/status")]
    public async Task<IActionResult> UpdateOrderStatus(string sellerId, int orderId, SellerOrderStatusRequest request)
    {
        var order = await db.Orders.Include(x => x.StatusHistory).FirstOrDefaultAsync(x => x.Id == orderId);
        if (order is null) return NotFound(new { message = "Order not found." });
        if (!await SellerOwnsOrder(sellerId, orderId)) return NotFound(new { message = "Seller order not found." });
        var status = OrderStatuses.FirstOrDefault(x => x.Equals(request.Status.Trim(), StringComparison.OrdinalIgnoreCase));
        if (status is null) return BadRequest(new { message = $"Invalid order status. Allowed values: {string.Join(", ", OrderStatuses)}." });
        if (!TrackingService.CanSellerSetOrderStatus(order, status))
            return BadRequest(new { message = "Automatic tracking is active. Sellers can only move an order forward to Processing, Packed, or Shipped." });

        var statusChanged = !order.Status.Equals(status, StringComparison.OrdinalIgnoreCase)
            && !TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate))).Equals(status, StringComparison.OrdinalIgnoreCase);
        var statusUpdatedAt = DateTime.UtcNow;
        if (!TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(history => (history.Status, history.StatusDate))).Equals(status, StringComparison.OrdinalIgnoreCase))
            order.Status = status;
        if (statusChanged)
        {
            db.OrderStatusHistory.Add(new OrderStatusHistory { OrderId = order.Id, Status = status, StatusDate = statusUpdatedAt });
        }
        await db.SaveChangesAsync();
        return Ok(new { order.Id, order.OrderNumber, order.Status, StatusUpdatedAt = statusUpdatedAt });
    }

    [HttpGet("{sellerId}/service-requests")]
    public async Task<IActionResult> ServiceRequests(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var sellerProductIds = await db.Products.Where(x => x.SellerId == sellerId).Select(x => x.Id).ToListAsync();
        var sellerOrderIds = await db.OrderItems.Where(x => sellerProductIds.Contains(x.ProductId)).Select(x => x.OrderId).Distinct().ToListAsync();
        var requests = await db.OrderRequests
            .Include(x => x.StatusHistory)
            .Where(x => sellerOrderIds.Contains(x.OrderId) || (x.ProductId.HasValue && sellerProductIds.Contains(x.ProductId.Value)))
            .OrderByDescending(x => x.RequestDate)
            .ToListAsync();
        var requestOrderIds = requests.Select(x => x.OrderId).Distinct().ToList();
        var orders = await db.Orders
            .Include(x => x.StatusHistory)
            .Where(x => requestOrderIds.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id);
        var products = await db.Products.AsNoTracking().Where(x => sellerProductIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id);

        var orderStateChanged = false;
        foreach (var request in requests)
        {
            if (orders.TryGetValue(request.OrderId, out var order))
                orderStateChanged |= await ApplyServiceRequestOrderState(request, order);
        }
        if (orderStateChanged) await db.SaveChangesAsync();

        return Ok(requests.Select(request => new
        {
            request.Id,
            request.RequestNumber,
            request.RequestType,
            request.OrderId,
            OrderNumber = orders.TryGetValue(request.OrderId, out var order) ? order.OrderNumber : "-",
            request.ProductId,
            ProductName = request.ProductId.HasValue && products.TryGetValue(request.ProductId.Value, out var product) ? product.Name : "Entire order",
            request.Reason,
            request.ItemCondition,
            request.Message,
            request.RefundMethod,
            request.RefundAmount,
            request.RefundReference,
            request.RefundProcessedDate,
            request.RefundCompletedDate,
            request.AdminNote,
            request.Status,
            CanInitiateRefund = TrackingService.CanSellerInitiateRefund(request),
            ImageUrls = request.ImageUrls.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
            request.RequestDate,
            request.UpdatedDate
        }));
    }

    [HttpPut("{sellerId}/service-requests/{requestId:int}/status")]
    public async Task<IActionResult> UpdateServiceRequestStatus(string sellerId, int requestId, SellerServiceRequestStatusRequest request)
    {
        var row = await db.OrderRequests.Include(x => x.StatusHistory).FirstOrDefaultAsync(x => x.Id == requestId);
        if (row is null || !await SellerOwnsOrder(sellerId, row.OrderId)) return NotFound(new { message = "Seller request not found." });
        var allowedStatuses = row.RequestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase) ? CancellationStatuses : ReturnStatuses;
        var status = allowedStatuses.FirstOrDefault(x => x.Equals(request.Status.Trim(), StringComparison.OrdinalIgnoreCase));
        if (status is null) return BadRequest(new { message = $"Invalid status. Allowed values: {string.Join(", ", allowedStatuses)}." });
        if (!TrackingService.CanSellerSetRequestStatus(row.RequestType, row.Status, status))
        {
            return BadRequest(new { message = $"A {row.RequestType.ToLowerInvariant()} request cannot move from {row.Status} to {status}." });
        }

        var order = await db.Orders.Include(x => x.StatusHistory).FirstOrDefaultAsync(x => x.Id == row.OrderId);
        if (!row.Status.Equals(status, StringComparison.OrdinalIgnoreCase))
        {
            row.Status = status; row.UpdatedDate = DateTime.UtcNow;
            db.OrderRequestStatusHistory.Add(new OrderRequestStatusHistory { OrderRequestId = row.Id, Status = status, StatusDate = row.UpdatedDate, ActorRole = "Seller" });
            if (order is not null) await ApplyServiceRequestOrderState(row, order);
            await db.SaveChangesAsync();
        }
        return Ok(new { row.Id, row.RequestNumber, row.RequestType, row.Status, row.UpdatedDate });
    }

    [HttpPut("{sellerId}/service-requests/{requestId:int}/refund")]
    public async Task<IActionResult> InitiateRefund(string sellerId, int requestId, SellerRefundRequest input)
    {
        var request = await db.OrderRequests
            .Include(x => x.StatusHistory)
            .FirstOrDefaultAsync(x => x.Id == requestId);
        if (request is null || !await SellerOwnsOrder(sellerId, request.OrderId))
            return NotFound(new { message = "Seller service request not found." });
        if (!TrackingService.CanSellerInitiateRefund(request))
            return BadRequest(new { message = "The seller can initiate a refund only after cancellation is confirmed or the returned item is received." });

        var amount = input.RefundAmount ?? request.RefundAmount;
        if (amount <= 0 || amount > request.RefundAmount)
            return BadRequest(new { message = $"Refund amount must be greater than zero and no more than {request.RefundAmount:0.00}." });

        var now = DateTime.UtcNow;
        request.RefundAmount = decimal.Round(amount, 2);
        request.RefundMethod = string.IsNullOrWhiteSpace(input.RefundMethod) ? request.RefundMethod : input.RefundMethod.Trim();
        request.RefundReference = input.RefundReference?.Trim() ?? request.RefundReference;
        request.AdminNote = input.Note?.Trim() ?? request.AdminNote;
        request.RefundProcessedDate = now;
        request.UpdatedDate = now;
        request.Status = "Refund Processing";
        db.OrderRequestStatusHistory.Add(new OrderRequestStatusHistory
        {
            OrderRequestId = request.Id,
            Status = request.Status,
            StatusDate = now,
            ActorRole = "Seller",
            Note = "Seller initiated the refund. Awaiting payment confirmation."
        });
        await db.SaveChangesAsync();
        return Ok(new { request.Id, request.RequestNumber, request.Status, request.RefundAmount, request.RefundMethod, request.RefundReference, request.RefundProcessedDate });
    }

    [HttpGet("{sellerId}/service-requests/{requestId:int}")]
    public async Task<IActionResult> ServiceRequest(string sellerId, int requestId)
    {
        var request = await db.OrderRequests
            .Include(x => x.StatusHistory)
            .FirstOrDefaultAsync(x => x.Id == requestId);
        if (request is null || !await SellerOwnsOrder(sellerId, request.OrderId))
            return NotFound(new { message = "Seller service request not found." });

        var requestOrder = await db.Orders.FirstOrDefaultAsync(x => x.Id == request.OrderId);
        if (requestOrder is not null && await ApplyServiceRequestOrderState(request, requestOrder)) await db.SaveChangesAsync();

        var order = await db.Orders.AsNoTracking().FirstOrDefaultAsync(x => x.Id == request.OrderId);
        var product = request.ProductId.HasValue
            ? await db.Products.AsNoTracking().FirstOrDefaultAsync(x => x.Id == request.ProductId.Value && x.SellerId == sellerId)
            : null;

        return Ok(new
        {
            request.Id,
            request.RequestNumber,
            request.RequestType,
            request.OrderId,
            OrderNumber = order?.OrderNumber ?? "-",
            request.ProductId,
            ProductName = product?.Name ?? "Entire order",
            ProductImageUrl = product?.ImageUrl,
            request.Reason,
            request.ItemCondition,
            request.Message,
            request.RefundMethod,
            request.RefundAmount,
            request.RefundReference,
            request.RefundProcessedDate,
            request.RefundCompletedDate,
            request.AdminNote,
            request.Status,
            CanInitiateRefund = TrackingService.CanSellerInitiateRefund(request),
            ImageUrls = request.ImageUrls.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
            request.RequestDate,
            request.UpdatedDate,
            StatusTimeline = TrackingService.GetRequestTimeline(request),
            StatusHistory = request.StatusHistory.OrderBy(x => x.StatusDate).Select(x => new { x.Status, x.StatusDate, x.ActorRole, x.Note })
        });
    }

    private async Task<bool> ApplyServiceRequestOrderState(OrderRequest request, Order order)
    {
        var changed = false;
        if (request.RequestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase) && request.Status == "Confirmed" && order.Status != "Cancelled")
        {
            order.Status = "Cancelled";
            order.StatusHistory.Add(new OrderStatusHistory { OrderId = order.Id, Status = order.Status, StatusDate = request.UpdatedDate });
            changed = true;
        }

        if (request.RequestType.Equals("Return", StringComparison.OrdinalIgnoreCase) && request.Status == "Item Received" && order.Status != "Returned")
        {
            order.Status = "Returned";
            order.StatusHistory.Add(new OrderStatusHistory { OrderId = order.Id, Status = order.Status, StatusDate = request.UpdatedDate });
            changed = true;

            if (request.ProductId.HasValue)
            {
                var reviews = await db.ProductReviews
                    .Where(review => review.OrderId == order.Id && review.ProductId == request.ProductId.Value)
                    .ToListAsync();
                foreach (var review in reviews) review.IsActive = false;
            }
        }
        return changed;
    }

    [HttpGet("{sellerId}/notifications")]
    public async Task<IActionResult> Notifications(string sellerId)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var products = await db.Products.AsNoTracking().Where(x => x.SellerId == sellerId && x.IsActive).ToListAsync();
        var orders = await db.OrderItems.Include(x => x.Order).ThenInclude(x => x!.StatusHistory).Include(x => x.Product).Where(x => x.Product != null && x.Product.SellerId == sellerId).ToListAsync();
        var trackingChanged = false;
        foreach (var order in orders.Select(item => item.Order).Where(order => order is not null).DistinctBy(order => order!.Id))
            trackingChanged |= TrackingService.AdvanceOrder(order!, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();
        var orderIds = orders.Select(x => x.OrderId).Distinct().ToList();
        var requests = await db.OrderRequests.AsNoTracking().Where(x => orderIds.Contains(x.OrderId) && (x.Status == "Requested" || x.Status == "Approved")).OrderByDescending(x => x.RequestDate).ToListAsync();
        var notifications = new List<object>();
        notifications.AddRange(orders.Where(x => x.Order is not null && TrackingService.GetTrackingStatus(x.Order.OrderDate, x.Order.Status, x.Order.StatusHistory.Select(history => (history.Status, history.StatusDate))) == "Processing").GroupBy(x => x.OrderId).Select(group => (object)new { id = $"order-{group.Key}", type = "order", title = "Order needs fulfilment", detail = $"{group.First().Order?.OrderNumber} is ready for your next action.", createdAt = group.First().Order?.OrderDate }));
        notifications.AddRange(products.Where(x => x.StockQuantity <= 5).Select(product => (object)new { id = $"stock-{product.Id}", type = "inventory", title = "Low stock", detail = $"{product.Name} has {product.StockQuantity} unit{(product.StockQuantity == 1 ? "" : "s")} remaining.", createdAt = product.CreatedAt }));
        notifications.AddRange(requests.Select(request => (object)new { id = $"request-{request.Id}", type = request.RequestType.ToLowerInvariant(), title = $"{request.RequestType} request", detail = $"{request.RequestNumber} is waiting for review.", createdAt = request.RequestDate }));
        return Ok(notifications.OrderByDescending(x => x.GetType().GetProperty("createdAt")?.GetValue(x)));
    }

    [HttpPost("{sellerId}/products")]
    public async Task<IActionResult> CreateProduct(string sellerId, SellerProductRequest request)
    {
        if (!await db.Sellers.AnyAsync(x => x.Id == sellerId)) return NotFound(new { message = "Seller not found." });
        var category = await db.Categories.FirstOrDefaultAsync(x => x.Id == request.CategoryId);
        if (category is null) return BadRequest(new { message = "Invalid category." });
        if (string.IsNullOrWhiteSpace(request.Name) || request.Price <= 0)
            return BadRequest(new { message = "Product name and a valid price are required." });

        var product = BuildProduct(request, sellerId, category.Name);
        db.Products.Add(product);
        await db.SaveChangesAsync();
        await db.Entry(product).Reference(x => x.Category).LoadAsync();
        await db.Entry(product).Reference(x => x.Seller).LoadAsync();
        return Ok(ApiMapper.Product(product));
    }

    [HttpPut("{sellerId}/products/{productId:int}")]
    public async Task<IActionResult> UpdateProduct(string sellerId, int productId, SellerProductRequest request)
    {
        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == productId && x.SellerId == sellerId);
        if (product is null) return NotFound(new { message = "Seller product not found." });
        var category = await db.Categories.FirstOrDefaultAsync(x => x.Id == request.CategoryId);
        if (category is null) return BadRequest(new { message = "Invalid category." });

        var updated = BuildProduct(request, sellerId, category.Name);
        product.Slug = updated.Slug; product.Name = updated.Name; product.Description = updated.Description;
        product.LongDescription = updated.LongDescription; product.FabricCare = updated.FabricCare;
        product.Price = updated.Price; product.CompareAtPrice = updated.CompareAtPrice; product.Currency = updated.Currency;
        product.Color = updated.Color; product.Sizes = updated.Sizes; product.SizeQuantities = updated.SizeQuantities;
        product.StockQuantity = updated.StockQuantity; product.ImageUrl = updated.ImageUrl; product.GalleryImages = updated.GalleryImages;
        product.Badge = updated.Badge; product.IsNew = updated.IsNew; product.IsFeatured = updated.IsFeatured;
        product.IsTrending = updated.IsTrending; product.TrendingRank = updated.TrendingRank; product.Keywords = updated.Keywords;
        product.Gender = updated.Gender; product.Fit = updated.Fit; product.Material = updated.Material; product.Style = updated.Style;
        product.Season = updated.Season; product.IsActive = updated.IsActive; product.SortOrder = updated.SortOrder;
        product.CategoryId = updated.CategoryId; product.SubCategoryName = updated.SubCategoryName; product.GenericName = updated.GenericName;
        product.ManufactureDetails = updated.ManufactureDetails; product.PackerDetails = updated.PackerDetails;
        product.PackingQuantity = updated.PackingQuantity; product.Weight = updated.Weight; product.Status = updated.Status;
        await db.SaveChangesAsync();
        await db.Entry(product).Reference(x => x.Category).LoadAsync();
        await db.Entry(product).Reference(x => x.Seller).LoadAsync();
        return Ok(ApiMapper.Product(product));
    }

    [HttpDelete("{sellerId}/products/{productId:int}")]
    public async Task<IActionResult> DeleteProduct(string sellerId, int productId)
    {
        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == productId && x.SellerId == sellerId);
        if (product is null) return NotFound(new { message = "Seller product not found." });
        product.IsActive = false;
        product.Status = "Archived";
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("{sellerId}/products/{productId:int}/restore")]
    public async Task<IActionResult> RestoreProduct(string sellerId, int productId)
    {
        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == productId && x.SellerId == sellerId);
        if (product is null) return NotFound(new { message = "Seller product not found." });
        product.IsActive = true;
        product.Status = "Published";
        await db.SaveChangesAsync();
        await db.Entry(product).Reference(x => x.Category).LoadAsync();
        await db.Entry(product).Reference(x => x.Seller).LoadAsync();
        return Ok(ApiMapper.Product(product));
    }

    private static Product BuildProduct(SellerProductRequest r, string sellerId, string categoryName)
    {
        var sizes = (r.Sizes ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim().ToUpperInvariant()).Distinct().ToList();
        var quantities = (r.SizeQuantities ?? []).Where(x => sizes.Contains(x.Key.ToUpperInvariant()))
            .ToDictionary(x => x.Key.ToUpperInvariant(), x => Math.Max(0, x.Value));
        var slug = string.IsNullOrWhiteSpace(r.Slug) ? Slugify(r.Name) : Slugify(r.Slug);
        return new Product
        {
            SellerId = sellerId, Slug = slug, Name = r.Name.Trim(), Description = r.Description.Trim(), LongDescription = r.LongDescription.Trim(),
            FabricCare = ParseEnum<ProductFabricCare>(r.FabricCare, ProductFabricCare.MachineWashCold).ToString(), Price = r.Price,
            CompareAtPrice = r.CompareAtPrice, Currency = string.IsNullOrWhiteSpace(r.Currency) ? "INR" : r.Currency.Trim().ToUpperInvariant(),
            Color = r.Color.Trim(), Sizes = string.Join(',', sizes), SizeQuantities = string.Join(';', quantities.Select(x => $"{x.Key}:{x.Value}")),
            StockQuantity = quantities.Count == 0 ? 0 : quantities.Values.Sum(), ImageUrl = r.ImageUrl.Trim(),
            GalleryImages = string.Join(',', (r.GalleryImages ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct()),
            Badge = r.Badge.Trim(), IsNew = r.IsNew, IsFeatured = r.IsFeatured, IsTrending = r.IsTrending,
            TrendingRank = r.IsTrending ? Math.Max(0, r.TrendingRank) : 0, Keywords = string.Join(',', (r.Keywords ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct()),
            Gender = ParseEnum<ProductGender>(r.Gender, ProductGender.Unisex), Fit = ParseEnum<ProductFit>(r.Fit, ProductFit.Regular),
            Material = r.Material.Trim(), Style = r.Style.Trim(), Season = ParseEnum<ProductSeason>(r.Season, ProductSeason.AllSeason), IsActive = r.IsActive,
            SortOrder = r.SortOrder, CategoryId = r.CategoryId, SubCategoryName = string.IsNullOrWhiteSpace(r.SubCategoryName) ? categoryName : r.SubCategoryName.Trim(),
            GenericName = r.GenericName.Trim(), ManufactureDetails = r.ManufactureDetails.Trim(), PackerDetails = r.PackerDetails.Trim(),
            PackingQuantity = Math.Max(1, r.PackingQuantity), Weight = r.Weight.Trim(), Status = string.IsNullOrWhiteSpace(r.Status) ? "Published" : r.Status.Trim()
        };
    }

    private static T ParseEnum<T>(string? value, T fallback) where T : struct, Enum =>
        Enum.TryParse<T>(value, true, out var parsed) ? parsed : fallback;

    private static string Slugify(string value) =>
        string.Join('-', value.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Replace("/", "-");

    private static bool IsCancelled(string? status) =>
        status is not null && (status.Equals("Cancelled", StringComparison.OrdinalIgnoreCase) || status.Equals("Returned", StringComparison.OrdinalIgnoreCase));

    private static bool IsStrongPassword(string value) =>
        value.Length >= 8 && value.Any(char.IsUpper) && value.Any(char.IsLower) && value.Any(char.IsDigit);

    private async Task<bool> SellerOwnsOrder(string sellerId, int orderId) =>
        await db.OrderItems.AnyAsync(item => item.OrderId == orderId &&
            db.Products.Any(product => product.Id == item.ProductId && product.SellerId == sellerId));

    private static object SellerProfile(Seller seller) => new
    {
        seller.Id, seller.Email, seller.Phone, seller.SellerName, seller.StoreName, seller.StoreLogoUrl,
        seller.StoreCategory, seller.StoreAddress1, seller.StoreAddress2, seller.StoreCity, seller.StoreState,
        seller.StorePincode, seller.AccountHolderName, seller.AccountNumber, seller.IfscCode,
        seller.PanCardNumber, seller.AadhaarNumber, seller.IsVerified, seller.Rating, seller.CreatedAt
    };

    private static object SellerSummary(Seller seller, string? token = null) => new
    {
        seller.Id, seller.Email, seller.Phone, seller.SellerName, seller.StoreName, seller.StoreLogoUrl,
        seller.StoreCategory, seller.IsVerified, seller.Rating, seller.CreatedAt,
        seller.AgreementsAccepted, seller.AgreementsAcceptedAt, seller.AgreementsVersion, token
    };

    private void SetRefreshCookie(string refreshToken) =>
        AuthCookies.Set(Response, AuthCookies.SellerRefreshToken, refreshToken, "/api/sellers", sessions.RefreshTokenLifetime, Request.IsHttps);
}
