using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;


[ApiController]
[Route("api/admin")]
public class AdminController(
    ApplicationDbContext db,
    JwtService jwt,
    IConfiguration configuration) : ControllerBase
{ 
    private const decimal CommissionRate = 0.05m;
    private const decimal PaymentFeeRate = 0.015m;
    private const decimal FeeTaxRate = 0.18m;

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login(AdminLoginRequest request)
    {
        var configuredEmail = configuration["Admin:Email"];
        var configuredPassword = configuration["Admin:Password"];
        if (string.IsNullOrWhiteSpace(configuredEmail) || string.IsNullOrWhiteSpace(configuredPassword))
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Administrator credentials are not configured." });
        var normalizedEmail = NormalizeEmail(request.Email);
        var account = await db.AdminAccounts.FirstOrDefaultAsync(x => x.Email == normalizedEmail && x.IsActive);
        var validPassword = account is not null
            ? PasswordService.Verify(request.Password ?? "", account.PasswordHash)
            : string.Equals(normalizedEmail, NormalizeEmail(configuredEmail), StringComparison.Ordinal) && request.Password == configuredPassword;

        if (!validPassword)
            return Unauthorized(new { message = "Invalid administrator email or password." });

        if (account is not null && PasswordService.NeedsRehash(account.PasswordHash))
        {
            account.PasswordHash = PasswordService.Hash(request.Password ?? "");
            account.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }

        if (account is null)
        {
            account = new AdminAccount
            {
                Email = NormalizeEmail(configuredEmail),
                PasswordHash = PasswordService.Hash(configuredPassword),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            db.AdminAccounts.Add(account);
            await db.SaveChangesAsync();
        }

        return Ok(new
        {
            token = jwt.CreateAdminToken(configuredEmail),
            admin = new { name = "FLEX Administrator", email = configuredEmail }
        });
    }

    [HttpGet("overview")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Overview()
    {
        var orders = await db.Orders.AsNoTracking().Include(x => x.Items).ToListAsync();
        var products = await db.Products.AsNoTracking().ToListAsync();
        var recentOrders = (await LoadOrders()).Take(8).Select(ToOrderSummary).ToList();
        var openRequests = await db.OrderRequests.AsNoTracking().CountAsync(x => x.Status == "Requested" || x.Status == "Approved");
        var activeOrders = orders.Where(x => !IsClosed(x.Status)).ToList();
        var productRevenue = activeOrders.SelectMany(x => x.Items).Sum(x => x.UnitPrice * x.Quantity);
        var fees = TotalFees(productRevenue);

        return Ok(new
        {
            customers = await db.Users.AsNoTracking().CountAsync(),
            sellers = await db.Sellers.AsNoTracking().CountAsync(),
            products = products.Count(x => x.IsActive),
            archivedProducts = products.Count(x => !x.IsActive),
            orders = orders.Count,
            openRequests,
            grossRevenue = activeOrders.Sum(x => x.TotalAmount),
            sellerPayout = productRevenue - fees,
            flexFees = fees,
            recentOrders,
            orderStatuses = orders.GroupBy(x => x.Status).Select(group => new { status = group.Key, count = group.Count() }).OrderByDescending(x => x.count)
        });
    }

    [HttpGet("orders")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Orders() => Ok((await LoadOrders()).Select(ToOrderSummary));

    [HttpGet("orders/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Order(int id)
    {
        var order = (await LoadOrders()).FirstOrDefault(x => x.Id == id);
        return order is null ? NotFound(new { message = "Order not found." }) : Ok(ToOrderDetail(order));
    }

    [HttpGet("products")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Products()
    {
        var products = await db.Products.AsNoTracking().Include(x => x.Category).Include(x => x.Seller).OrderByDescending(x => x.CreatedAt).ToListAsync();
        var saleRows = await db.OrderItems.AsNoTracking().Select(x => new { x.ProductId, x.Quantity, x.UnitPrice }).ToListAsync();
        var sales = saleRows.GroupBy(x => x.ProductId).ToDictionary(group => group.Key, group => new
        {
            Units = group.Sum(x => x.Quantity),
            Revenue = group.Sum(x => x.UnitPrice * x.Quantity)
        });
        return Ok(products.Select(product =>
        {
            sales.TryGetValue(product.Id, out var sale);
            return new
            {
                product.Id, product.Name, product.ImageUrl, product.Price, product.CompareAtPrice, product.StockQuantity,
                product.IsActive, product.Status, product.CategoryId, Category = product.Category?.Name,
                SellerId = product.SellerId, Seller = product.Seller?.StoreName ?? "Unassigned", gender = product.Gender.ToString(),
                unitsSold = sale?.Units ?? 0, revenue = sale?.Revenue ?? 0, product.CreatedAt
            };
        }));
    }

    [HttpGet("products/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Product(int id)
    {
        var product = await db.Products
            .AsNoTracking()
            .Include(x => x.Category)
            .Include(x => x.Seller)
            .Include(x => x.Reviews).ThenInclude(x => x.User)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (product is null) return NotFound(new { message = "Product not found." });

        var sales = await db.OrderItems
            .AsNoTracking()
            .Where(x => x.ProductId == id)
            .Include(x => x.Order).ThenInclude(x => x!.User)
            .OrderByDescending(x => x.Order!.OrderDate)
            .ToListAsync();

        return Ok(new
        {
            product = ApiMapper.Product(product),
            unitsSold = sales.Sum(x => x.Quantity),
            revenue = sales.Sum(x => x.UnitPrice * x.Quantity),
            orderCount = sales.Select(x => x.OrderId).Distinct().Count(),
            orders = sales.Select(item => new
            {
                orderId = item.OrderId,
                orderNumber = item.Order?.OrderNumber ?? "-",
                customer = item.Order?.User is null ? "Unknown customer" : $"{item.Order.User.FirstName} {item.Order.User.LastName}".Trim(),
                customerEmail = item.Order?.User?.Email ?? "-",
                quantity = item.Quantity,
                unitPrice = item.UnitPrice,
                total = item.UnitPrice * item.Quantity,
                status = item.Order?.Status ?? "Unknown",
                orderDate = item.Order?.OrderDate
            }),
            reviews = product.Reviews
                .Where(x => x.IsActive)
                .OrderByDescending(x => x.CreatedAt)
                .Select(review => new
                {
                    review.Id,
                    review.Rating,
                    review.Comment,
                    review.IsVerifiedPurchase,
                    review.Status,
                    review.CreatedAt,
                    customer = review.User is null ? "Unknown customer" : $"{review.User.FirstName} {review.User.LastName}".Trim(),
                    customerEmail = review.User?.Email ?? "-"
                })
        });
    }

    [HttpGet("reviews")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Reviews()
    {
        var reviews = await db.ProductReviews
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Product!).ThenInclude(x => x.Category)
            .Include(x => x.Order)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        return Ok(reviews.Select(ToAdminReview));
    }

    [HttpGet("reviews/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Review(int id)
    {
        var review = await db.ProductReviews
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Product!).ThenInclude(x => x.Category)
            .Include(x => x.Order)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (review is null) return NotFound(new { message = "Review not found." });

        return Ok(ToAdminReview(review));
    }

    [HttpPut("reviews/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateReview(int id, AdminReviewUpdateRequest request)
    {
        var review = await db.ProductReviews.FirstOrDefaultAsync(x => x.Id == id);
        if (review is null) return NotFound(new { message = "Review not found." });
        if (request.Rating is < 1 or > 5)
            return BadRequest(new { message = "Review rating must be between 1 and 5." });

        var status = string.IsNullOrWhiteSpace(request.Status) ? "Published" : request.Status.Trim();
        var allowedStatuses = new[] { "Published", "Hidden", "Removed", "Pending" };
        if (!allowedStatuses.Contains(status, StringComparer.OrdinalIgnoreCase))
            return BadRequest(new { message = "Review status must be Published, Hidden, Removed, or Pending." });

        review.Rating = request.Rating;
        review.Comment = request.Comment?.Trim() ?? "";
        review.Status = status;
        review.IsActive = request.IsActive && status.Equals("Published", StringComparison.OrdinalIgnoreCase);
        review.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await RefreshProductRating(review.ProductId);

        return Ok(new { review.Id, review.Rating, review.IsActive, review.Status, review.UpdatedAt });
    }

    [HttpPut("products/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateProduct(int id, AdminProductUpdateRequest request)
    {
        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == id);
        if (product is null) return NotFound(new { message = "Product not found." });
        if (string.IsNullOrWhiteSpace(request.Name) || request.Price <= 0)
            return BadRequest(new { message = "Product name and a valid price are required." });
        if (request.CompareAtPrice.HasValue && request.CompareAtPrice.Value < request.Price)
            return BadRequest(new { message = "Compare-at price must be higher than the selling price." });

        var category = await db.Categories.FirstOrDefaultAsync(x => x.Id == request.CategoryId);
        if (category is null) return BadRequest(new { message = "The selected category was not found." });

        var sellerId = string.IsNullOrWhiteSpace(request.SellerId) ? null : request.SellerId.Trim();
        if (!string.IsNullOrWhiteSpace(sellerId) && !await db.Sellers.AnyAsync(x => x.Id == sellerId))
            return BadRequest(new { message = "The selected seller was not found." });

        if (string.IsNullOrWhiteSpace(request.ImageUrl) && string.IsNullOrWhiteSpace(product.ImageUrl))
            return BadRequest(new { message = "Add a primary image before saving this product." });

        var selectedSizes = NormalizeProductSizes(request.Sizes);
        if (selectedSizes.Count == 0)
            return BadRequest(new { message = "Select at least one available size." });

        var submittedSizes = (request.Sizes ?? [])
            .SelectMany(size => (size ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(size => size.Trim().ToUpperInvariant())
            .Where(size => !string.IsNullOrWhiteSpace(size))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (submittedSizes.Any(size => !selectedSizes.Contains(size, StringComparer.OrdinalIgnoreCase)))
            return BadRequest(new { message = "One or more selected sizes are not supported." });

        var invalidQuantities = (request.SizeQuantities ?? [])
            .Where(item => !selectedSizes.Contains(item.Key.Trim().ToUpperInvariant(), StringComparer.OrdinalIgnoreCase) || item.Value < 0)
            .Select(item => item.Key)
            .ToList();
        if (invalidQuantities.Count > 0)
            return BadRequest(new { message = "Every inventory quantity must use a selected size and cannot be negative." });

        var keywords = (request.Keywords ?? [])
            .SelectMany(value => value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(value => value.Trim())
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (keywords.Count > 5)
            return BadRequest(new { message = "Maximum 5 keywords are allowed." });

        ApplyAdminProductUpdate(product, request, sellerId, category.Name, selectedSizes, keywords);
        await db.SaveChangesAsync();
        await db.Entry(product).Reference(x => x.Category).LoadAsync();
        await db.Entry(product).Reference(x => x.Seller).LoadAsync();
        return Ok(ApiMapper.Product(product));
    }

    [HttpGet("sellers")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Sellers()
    {
        var sellers = await db.Sellers.AsNoTracking().ToListAsync();
        var products = await db.Products.AsNoTracking().ToListAsync();
        var items = await db.OrderItems.AsNoTracking().Include(x => x.Product).Include(x => x.Order).ToListAsync();
        return Ok(sellers.Select(seller =>
        {
            var sellerProducts = products.Where(x => x.SellerId == seller.Id).ToList();
            var sellerItems = items.Where(x => x.Product?.SellerId == seller.Id && !IsClosed(x.Order?.Status)).ToList();
            var revenue = sellerItems.Sum(x => x.UnitPrice * x.Quantity);
            return new
            {
                seller.Id, seller.SellerName, seller.StoreName, seller.Email, seller.Phone, seller.StoreLogoUrl,
                seller.IsVerified, seller.Rating, seller.CreatedAt, productCount = sellerProducts.Count,
                seller.IsActive,
                activeProducts = sellerProducts.Count(x => x.IsActive), orderCount = sellerItems.Select(x => x.OrderId).Distinct().Count(),
                grossRevenue = revenue, flexFees = TotalFees(revenue), sellerPayout = revenue - TotalFees(revenue)
            };
        }));
    }

    [HttpGet("sellers/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Seller(string id)
    {
        var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (seller is null) return NotFound(new { message = "Seller not found." });

        var products = await db.Products
            .AsNoTracking()
            .Include(x => x.Category)
            .Where(x => x.SellerId == id)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();
        var items = await db.OrderItems
            .AsNoTracking()
            .Where(x => x.Product != null && x.Product.SellerId == id)
            .Include(x => x.Product)
            .Include(x => x.Order).ThenInclude(x => x!.User)
            .OrderByDescending(x => x.Order!.OrderDate)
            .ToListAsync();
        var revenue = items.Where(x => !IsClosed(x.Order?.Status)).Sum(x => x.UnitPrice * x.Quantity);

        return Ok(new
        {
            seller = new
            {
                seller.Id,
                seller.SellerName,
                seller.StoreName,
                seller.Email,
                seller.Phone,
                seller.StoreLogoUrl,
                seller.StoreCategory,
                seller.StoreAddress1,
                seller.StoreAddress2,
                seller.StoreCity,
                seller.StoreState,
                seller.StorePincode,
                seller.AccountHolderName,
                accountNumber = MaskSensitive(seller.AccountNumber),
                seller.IfscCode,
                panCardNumber = MaskSensitive(seller.PanCardNumber),
                aadhaarNumber = MaskSensitive(seller.AadhaarNumber),
                seller.IsVerified,
                seller.IsActive,
                seller.Rating,
                seller.CreatedAt
            },
            stats = new
            {
                productCount = products.Count,
                activeProducts = products.Count(x => x.IsActive),
                orderCount = items.Select(x => x.OrderId).Distinct().Count(),
                grossRevenue = revenue,
                flexFees = TotalFees(revenue),
                sellerPayout = revenue - TotalFees(revenue)
            },
            products = products.Select(product => new
            {
                product.Id,
                product.Name,
                product.ImageUrl,
                category = product.Category?.Name ?? "Uncategorised",
                product.Price,
                product.StockQuantity,
                product.IsActive,
                product.Status,
                unitsSold = items.Where(x => x.ProductId == product.Id).Sum(x => x.Quantity)
            }),
            orders = items
                .GroupBy(item => item.OrderId)
                .Select(group =>
                {
                    var first = group.First();
                    return new
                    {
                        orderId = group.Key,
                        orderNumber = first.Order?.OrderNumber ?? "-",
                        customer = first.Order?.User is null ? "Unknown customer" : $"{first.Order.User.FirstName} {first.Order.User.LastName}".Trim(),
                        customerEmail = first.Order?.User?.Email ?? "-",
                        productCount = group.Count(),
                        units = group.Sum(x => x.Quantity),
                        total = group.Sum(x => x.UnitPrice * x.Quantity),
                        status = first.Order?.Status ?? "Unknown",
                        orderDate = first.Order?.OrderDate
                    };
                })
                .OrderByDescending(x => x.orderDate)
        });
    }

    [HttpGet("customers")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Customers()
    {
        var users = await db.Users.AsNoTracking().ToListAsync();
        var orders = await db.Orders.AsNoTracking().ToListAsync();
        return Ok(users.Select(user =>
        {
            var customerOrders = orders.Where(x => x.UserId == user.Id).ToList();
            return new
            {
                user.Id, name = $"{user.FirstName} {user.LastName}".Trim(), user.Email, user.Phone,
                user.ProfileImageUrl, user.CreatedAt, orderCount = customerOrders.Count,
                user.IsActive,
                totalSpent = customerOrders.Where(x => !IsClosed(x.Status)).Sum(x => x.TotalAmount),
                lastOrder = customerOrders.OrderByDescending(x => x.OrderDate).Select(x => (DateTime?)x.OrderDate).FirstOrDefault()
            };
        }));
    }

    [HttpGet("customers/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Customer(int id)
    {
        var user = await db.Users
            .AsNoTracking()
            .Include(x => x.Addresses)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (user is null) return NotFound(new { message = "Customer not found." });

        var orders = await db.Orders
            .AsNoTracking()
            .Where(x => x.UserId == id)
            .Include(x => x.Items).ThenInclude(x => x.Product)!.ThenInclude(x => x!.Seller)
            .Include(x => x.StatusHistory)
            .AsSplitQuery()
            .OrderByDescending(x => x.OrderDate)
            .ToListAsync();
        var rewards = await db.UserRewards
            .AsNoTracking()
            .Where(x => x.UserId == id)
            .Include(x => x.Order)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        return Ok(new
        {
            customer = new
            {
                user.Id,
                name = $"{user.FirstName} {user.LastName}".Trim(),
                user.Email,
                user.Phone,
                user.Gender,
                user.DateOfBirth,
                user.ProfileImageUrl,
                user.IsActive,
                user.CreatedAt,
                user.FlexPoints
            },
            addresses = user.Addresses.Select(address => new
            {
                address.Id,
                address.Label,
                address.FullName,
                address.Phone,
                address.AddressLine1,
                address.AddressLine2,
                address.City,
                address.State,
                address.PostalCode,
                address.Country,
                address.IsDefault
            }),
            orders = orders.Select(order => new
            {
                order.Id,
                order.OrderNumber,
                order.OrderDate,
                order.Status,
                order.PaymentMethod,
                order.TotalAmount,
                itemCount = order.Items.Sum(item => item.Quantity),
                products = order.Items.Select(item => item.ProductName).ToList(),
                sellers = order.Items.Select(item => item.Product?.Seller?.StoreName).Where(name => !string.IsNullOrWhiteSpace(name)).Distinct().ToList()
            }),
            rewards = rewards.Select(reward => new
            {
                reward.Id,
                reward.OrderId,
                orderNumber = reward.Order?.OrderNumber ?? "-",
                reward.RewardTitle,
                reward.RewardType,
                reward.Status,
                reward.RewardDetails,
                reward.CreatedAt,
                reward.ClaimedAt,
                reward.RedeemedAt,
                expiresAt = reward.Status == "Available" || reward.RewardType == "NoWin" ? (DateTime?)null : reward.ExpiresAt
            })
        });
    }

    [HttpGet("finance")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Finance()
    {
        var orders = await db.Orders.AsNoTracking().Include(x => x.Items).ToListAsync();
        var active = orders.Where(x => !IsClosed(x.Status)).ToList();
        var items = active.SelectMany(x => x.Items).ToList();
        var productRevenue = items.Sum(x => x.UnitPrice * x.Quantity);
        var fees = TotalFees(productRevenue);
        var refundAmounts = await db.OrderRequests.AsNoTracking()
            .Where(x => x.Status == "Refund Processing" || x.Status == "Refund Completed")
            .Select(x => x.RefundAmount)
            .ToListAsync();
        var refundsIssued = refundAmounts.Sum();
        var flexNetEarnings = fees - refundsIssued;
        var daily = active.GroupBy(x => x.OrderDate.Date).OrderBy(x => x.Key).TakeLast(14).Select(group => new { date = group.Key.ToString("yyyy-MM-dd"), revenue = group.Sum(x => x.TotalAmount), orders = group.Count() });
        return Ok(new
        {
            grossRevenue = active.Sum(x => x.TotalAmount),
            customerAmountPaid = active.Sum(x => x.TotalAmount),
            productSubtotal = productRevenue,
            productRevenue,
            shippingCollected = active.Sum(x => x.Shipping),
            taxCollected = active.Sum(x => x.Tax),
            commission = productRevenue * CommissionRate,
            paymentProcessingCost = productRevenue * PaymentFeeRate,
            paymentFees = productRevenue * PaymentFeeRate,
            taxOnFees = (productRevenue * (CommissionRate + PaymentFeeRate)) * FeeTaxRate,
            totalFees = fees,
            refundsIssued,
            sellerPayout = productRevenue - fees,
            flexNetEarnings,
            operatingCost = (decimal?)null,
            estimatedProfitLoss = (decimal?)null,
            daily
        });
    }

    [HttpGet("rewards")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Rewards()
    {
        var rewards = await db.UserRewards
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Order)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        return Ok(rewards.Select(reward => new
        {
            reward.Id,
            reward.OrderId,
            orderNumber = reward.Order?.OrderNumber ?? "-",
            customer = reward.User is null ? "Unknown customer" : $"{reward.User.FirstName} {reward.User.LastName}".Trim(),
            customerEmail = reward.User?.Email ?? "-",
            reward.RewardTitle,
            reward.RewardType,
            reward.Status,
            reward.RewardDetails,
            reward.CreatedAt,
            reward.RevealedAt,
            reward.ClaimedAt,
            reward.RedeemedOrderId,
            reward.RedeemedAt,
            expiresAt = reward.Status == "Available" || reward.RewardType == "NoWin"
                ? (DateTime?)null
                : reward.ExpiresAt,
            hasCoupon = !string.IsNullOrWhiteSpace(reward.CouponCode)
        }));
    }

    [HttpGet("rewards/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Reward(int id)
    {
        var reward = await db.UserRewards
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Order).ThenInclude(x => x!.Items)
            .Include(x => x.RedeemedOrder).ThenInclude(x => x!.Items)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == id);
        if (reward is null) return NotFound(new { message = "Reward not found." });

        return Ok(new
        {
            reward = new
            {
                reward.Id,
                reward.UserId,
                reward.OrderId,
                reward.RewardType,
                reward.RewardTitle,
                reward.RewardMessage,
                reward.RewardDetails,
                reward.ImageKey,
                reward.MinimumOrderAmount,
                reward.DiscountAmount,
                reward.DiscountPercent,
                reward.MaximumDiscountAmount,
                reward.Points,
                reward.CouponCode,
                reward.Status,
                reward.CreatedAt,
                reward.RevealedAt,
                reward.ClaimedAt,
                reward.RedeemedAt,
                reward.ExpiresAt
            },
            customer = reward.User is null ? null : new
            {
                reward.User.Id,
                name = $"{reward.User.FirstName} {reward.User.LastName}".Trim(),
                reward.User.Email,
                reward.User.Phone
            },
            sourceOrder = ToLinkedOrder(reward.Order),
            redeemedOrder = ToLinkedOrder(reward.RedeemedOrder)
        });
    }

    [HttpPut("sellers/{id}/suspend")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> SuspendSeller(string id) => await SetSellerActive(id, false);

    [HttpPut("sellers/{id}/restore")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RestoreSeller(string id) => await SetSellerActive(id, true);

    [HttpDelete("sellers/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteUnusedSeller(string id)
    {
        var seller = await db.Sellers.FindAsync(id);
        if (seller is null) return NotFound(new { message = "Seller not found." });
        var productIds = await db.Products.Where(x => x.SellerId == id).Select(x => x.Id).ToListAsync();
        if (productIds.Count > 0 || await db.OrderItems.AnyAsync(x => productIds.Contains(x.ProductId)))
            return Conflict(new { message = "This seller has marketplace history. Suspend the seller instead of permanently deleting the account." });
        db.Sellers.Remove(seller);
        await db.SaveChangesAsync();
        return Ok(new { deleted = true, id });
    }

    [HttpPut("customers/{id:int}/suspend")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> SuspendCustomer(int id) => await SetCustomerActive(id, false);

    [HttpPut("customers/{id:int}/restore")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RestoreCustomer(int id) => await SetCustomerActive(id, true);

    [HttpPut("customers/{id:int}/anonymize")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AnonymizeCustomer(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound(new { message = "Customer not found." });
        if (await db.Orders.AnyAsync(x => x.UserId == id))
            return Conflict(new { message = "This customer has order history. The account can be suspended, but financial history is preserved." });
        user.FirstName = "Deleted";
        user.LastName = "Customer";
        user.Email = $"deleted-{id}@invalid.flex";
        user.Phone = "";
        user.ProfileImageUrl = "";
        user.IsActive = false;
        await db.SaveChangesAsync();
        return Ok(new { user.Id, user.IsActive, anonymized = true });
    }

    [HttpDelete("customers/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteUnusedCustomer(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound(new { message = "Customer not found." });
        if (await db.Orders.AnyAsync(x => x.UserId == id))
            return Conflict(new { message = "This customer has order history. Suspend or anonymize the account instead." });
        await db.Addresses.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.Favorites.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.CartItems.Where(x => x.UserId == id).ExecuteDeleteAsync();
        await db.RecentlyViewedProducts.Where(x => x.UserId == id).ExecuteDeleteAsync();
        db.Users.Remove(user);
        await db.SaveChangesAsync();
        return Ok(new { deleted = true, id });
    }

    private async Task<IActionResult> SetSellerActive(string id, bool active)
    {
        var seller = await db.Sellers.FindAsync(id);
        if (seller is null) return NotFound(new { message = "Seller not found." });
        seller.IsActive = active;
        await db.SaveChangesAsync();
        return Ok(new { seller.Id, seller.IsActive });
    }

    private async Task<IActionResult> SetCustomerActive(int id, bool active)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound(new { message = "Customer not found." });
        user.IsActive = active;
        await db.SaveChangesAsync();
        return Ok(new { user.Id, user.IsActive });
    }

    [HttpGet("support")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Support() => Ok(await db.SupportTickets.AsNoTracking().OrderByDescending(x => x.CreatedAt).ToListAsync());

    [HttpGet("support/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> SupportTicket(int id)
    {
        var ticket = await db.SupportTickets.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (ticket is null) return NotFound(new { message = "Support ticket not found." });

        var customer = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Email == ticket.Email);
        Order? order = null;
        if (!string.IsNullOrWhiteSpace(ticket.OrderNumber))
        {
            order = await db.Orders
                .AsNoTracking()
                .Include(x => x.User)
                .Include(x => x.Items).ThenInclude(x => x.Product)!.ThenInclude(x => x!.Seller)
                .Include(x => x.StatusHistory)
                .AsSplitQuery()
                .FirstOrDefaultAsync(x => x.OrderNumber == ticket.OrderNumber);
        }

        return Ok(new
        {
            ticket = new
            {
                ticket.Id,
                ticket.TicketNumber,
                ticket.FullName,
                ticket.Email,
                ticket.Subject,
                ticket.OrderNumber,
                ticket.Message,
                ticket.Status,
                ticket.CreatedAt
            },
            customer = customer is null ? null : new
            {
                customer.Id,
                name = $"{customer.FirstName} {customer.LastName}".Trim(),
                customer.Email,
                customer.Phone,
                customer.CreatedAt
            },
            order = order is null ? null : ToOrderDetail(new AdminOrderRow(order))
        });
    }

    [HttpGet("requests")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Requests()
    {
        var requests = await db.OrderRequests.AsNoTracking().OrderByDescending(x => x.RequestDate).ToListAsync();
        var users = await db.Users.AsNoTracking().ToDictionaryAsync(x => x.Id);
        var orders = await db.Orders.AsNoTracking().ToDictionaryAsync(x => x.Id);
        var products = await db.Products.AsNoTracking().Include(x => x.Seller).ToDictionaryAsync(x => x.Id);
        return Ok(requests.Select(request =>
        {
            users.TryGetValue(request.UserId, out var user);
            orders.TryGetValue(request.OrderId, out var order);
            products.TryGetValue(request.ProductId ?? 0, out var product);
            return new
            {
                request.Id, request.RequestNumber, request.RequestType, request.OrderId, request.ProductId,
                request.Reason, request.Message, request.Status,
                request.RefundAmount, request.RefundMethod, request.RefundReference,
                request.RefundProcessedDate, request.RefundCompletedDate, request.AdminNote,
                request.RequestDate, request.UpdatedDate,
                customer = user is null ? "Unknown customer" : $"{user.FirstName} {user.LastName}".Trim(),
                customerEmail = user?.Email ?? "-", orderNumber = order?.OrderNumber ?? "-",
                product = product?.Name ?? "Entire order", seller = product?.Seller?.StoreName ?? "-",
                customerId = request.UserId, requestId = request.Id
            };
        }));
    }

    [HttpGet("requests/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ServiceRequest(int id)
    {
        var request = await db.OrderRequests
            .AsNoTracking()
            .Include(x => x.StatusHistory)
            .FirstOrDefaultAsync(x => x.Id == id);
        if (request is null) return NotFound(new { message = "Service request not found." });

        var customer = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == request.UserId);
        var order = await db.Orders
            .AsNoTracking()
            .Include(x => x.User)
            .Include(x => x.Items).ThenInclude(x => x.Product)!.ThenInclude(x => x!.Seller)
            .Include(x => x.StatusHistory)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == request.OrderId);
        Product? product = null;
        if (request.ProductId.HasValue)
        {
            product = await db.Products
                .AsNoTracking()
                .Include(x => x.Category)
                .Include(x => x.Seller)
                .FirstOrDefaultAsync(x => x.Id == request.ProductId.Value);
        }

        return Ok(new
        {
            request = new
            {
                request.Id,
                request.RequestNumber,
                request.UserId,
                request.OrderId,
                request.ProductId,
                request.RequestType,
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
                request.ImageUrls,
                request.RequestDate,
                request.UpdatedDate
            },
            customer = customer is null ? null : new
            {
                customer.Id,
                name = $"{customer.FirstName} {customer.LastName}".Trim(),
                customer.Email,
                customer.Phone
            },
            product = product is null ? null : ApiMapper.Product(product),
            order = order is null ? null : ToOrderDetail(new AdminOrderRow(order)),
            history = request.StatusHistory
                .OrderByDescending(item => item.StatusDate)
                .Select(item => new { item.Id, item.Status, item.StatusDate, item.ActorRole, item.Note }),
            statusTimeline = TrackingService.GetRequestTimeline(request)
        });
    }

    [HttpPut("requests/{id:int}/process-refund")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ProcessRefund(int id, AdminProcessRefundRequest input)
    {
        var request = await db.OrderRequests.FirstOrDefaultAsync(x => x.Id == id);
        if (request is null) return NotFound(new { message = "Refund request not found." });
        if (request.Status is "Rejected" or "Refund Completed") return BadRequest(new { message = "This request cannot be refunded in its current status." });
        if (request.RequestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase) && request.Status != "Confirmed")
            return BadRequest(new { message = "The seller must confirm the cancellation before refund processing." });
        if (request.RequestType.Equals("Return", StringComparison.OrdinalIgnoreCase) && request.Status is not ("Approved" or "Pickup Scheduled" or "Item Received"))
            return BadRequest(new { message = "The seller must approve the return before refund processing." });
        if (input.RefundAmount <= 0 || input.RefundAmount > request.RefundAmount)
            return BadRequest(new { message = $"Refund amount must be greater than zero and no more than {request.RefundAmount:0.00}." });
        if (string.IsNullOrWhiteSpace(input.RefundMethod)) return BadRequest(new { message = "Refund method is required." });

        var now = DateTime.UtcNow;
        request.RefundAmount = decimal.Round(input.RefundAmount, 2);
        request.RefundMethod = input.RefundMethod.Trim();
        request.RefundReference = input.RefundReference?.Trim() ?? "";
        request.AdminNote = input.AdminNote?.Trim() ?? "";
        request.RefundProcessedDate = now;
        request.Status = "Refund Processing";
        request.UpdatedDate = now;
        db.OrderRequestStatusHistory.Add(new OrderRequestStatusHistory
        {
            OrderRequestId = request.Id,
            Status = request.Status,
            StatusDate = now,
            ActorRole = "Admin",
            Note = "Demo refund recorded. No real payment was transferred."
        });
        await db.SaveChangesAsync();
        return Ok(new
        {
            request.Id, request.Status, request.RefundAmount, request.RefundMethod,
            request.RefundReference, request.RefundProcessedDate,
            message = $"Refund of ₹{request.RefundAmount:N2} has been recorded successfully. This is a demo refund and no real payment was transferred."
        });
    }

    [HttpPut("requests/{id:int}/complete-refund")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CompleteRefund(int id, [FromBody] Dictionary<string, string>? input = null)
    {
        var request = await db.OrderRequests.FirstOrDefaultAsync(x => x.Id == id);
        if (request is null) return NotFound(new { message = "Refund request not found." });
        if (request.Status != "Refund Processing") return BadRequest(new { message = "Only a refund in processing can be completed." });

        var now = DateTime.UtcNow;
        request.Status = "Refund Completed";
        request.RefundCompletedDate = now;
        request.UpdatedDate = now;
        if (input?.TryGetValue("adminNote", out var note) == true && !string.IsNullOrWhiteSpace(note)) request.AdminNote = note.Trim();
        db.OrderRequestStatusHistory.Add(new OrderRequestStatusHistory
        {
            OrderRequestId = request.Id,
            Status = request.Status,
            StatusDate = now,
            ActorRole = "Admin",
            Note = "Demo refund marked completed. No real payment was transferred."
        });
        await db.SaveChangesAsync();
        return Ok(new
        {
            request.Id, request.Status, request.RefundCompletedDate,
            message = $"Refund of ₹{request.RefundAmount:N2} has been completed. Please allow 5–7 business days for the amount to appear."
        });
    }

    [HttpPut("products/{id:int}/archive")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ArchiveProduct(int id)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });
        product.IsActive = false;
        product.Status = "Archived";
        await db.SaveChangesAsync();
        return Ok(new { product.Id, product.IsActive, product.Status });
    }

    [HttpPut("products/{id:int}/restore")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RestoreProduct(int id)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });
        product.IsActive = true;
        product.Status = "Published";
        await db.SaveChangesAsync();
        return Ok(new { product.Id, product.IsActive, product.Status });
    }

    [HttpDelete("products/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteUnusedProduct(int id)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound(new { message = "Product not found." });
        if (await db.OrderItems.AnyAsync(x => x.ProductId == id))
            return Conflict(new { message = "This product has order history. Archive it instead of permanently deleting it." });
        await db.Favorites.Where(x => x.ProductId == id).ExecuteDeleteAsync();
        await db.CartItems.Where(x => x.ProductId == id).ExecuteDeleteAsync();
        await db.RecentlyViewedProducts.Where(x => x.ProductId == id).ExecuteDeleteAsync();
        await db.ProductCollections.Where(x => x.ProductId == id).ExecuteDeleteAsync();
        db.Products.Remove(product);
        await db.SaveChangesAsync();
        return Ok(new { deleted = true, id });
    }

    private static List<string> NormalizeProductSizes(IEnumerable<string>? sizes)
    {
        var allowed = new[] { "XS", "S", "M", "L", "XL", "XXL", "XXXL" };
        return (sizes ?? [])
            .SelectMany(size => (size ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(size => size.Trim().ToUpperInvariant())
            .Where(size => allowed.Contains(size, StringComparer.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static void ApplyAdminProductUpdate(Product product, AdminProductUpdateRequest request, string? sellerId, string categoryName, IReadOnlyCollection<string> selectedSizes, IReadOnlyCollection<string> keywords)
    {
        var slug = string.IsNullOrWhiteSpace(request.Slug) ? Slugify(request.Name) : Slugify(request.Slug);
        var sizeSet = selectedSizes.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var quantities = (request.SizeQuantities ?? [])
            .Where(item => sizeSet.Contains(item.Key.Trim().ToUpperInvariant()))
            .ToDictionary(item => item.Key.Trim().ToUpperInvariant(), item => Math.Max(0, item.Value), StringComparer.OrdinalIgnoreCase);
        var status = string.IsNullOrWhiteSpace(request.Status) ? (request.IsActive ? "Published" : "Archived") : request.Status.Trim();
        var archived = !request.IsActive || status.Equals("Archived", StringComparison.OrdinalIgnoreCase);

        product.SellerId = sellerId;
        product.Slug = slug;
        product.Name = request.Name.Trim();
        product.Description = request.Description?.Trim() ?? "";
        product.LongDescription = request.LongDescription?.Trim() ?? "";
        product.FabricCare = ParseEnum<ProductFabricCare>(request.FabricCare, ProductFabricCare.MachineWashCold).ToString();
        product.Price = request.Price;
        product.CompareAtPrice = request.CompareAtPrice;
        product.Currency = string.IsNullOrWhiteSpace(request.Currency) ? "INR" : request.Currency.Trim().ToUpperInvariant();
        product.Color = request.Color?.Trim() ?? "";
        product.Sizes = string.Join(',', selectedSizes);
        product.SizeQuantities = string.Join(';', quantities.Select(item => $"{item.Key}:{item.Value}"));
        product.StockQuantity = quantities.Values.Sum();
        product.ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? product.ImageUrl : request.ImageUrl.Trim();
        product.GalleryImages = string.Join(',', (request.GalleryImages ?? [])
            .Where(url => !string.IsNullOrWhiteSpace(url))
            .Select(url => url.Trim())
            .Where(url => !url.Equals(product.ImageUrl, StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase));
        product.Badge = request.Badge?.Trim() ?? "";
        product.IsNew = request.IsNew;
        product.IsFeatured = request.IsFeatured;
        product.IsTrending = request.IsTrending;
        product.TrendingRank = request.IsTrending ? Math.Max(0, request.TrendingRank) : 0;
        product.Keywords = string.Join(',', keywords);
        product.Gender = ParseEnum<ProductGender>(request.Gender, ProductGender.Unisex);
        product.Fit = ParseEnum<ProductFit>(request.Fit, ProductFit.Regular);
        product.Material = request.Material?.Trim() ?? "";
        product.Style = request.Style?.Trim() ?? "";
        product.Season = ParseEnum<ProductSeason>(request.Season, ProductSeason.AllSeason);
        product.IsActive = !archived;
        product.Status = archived ? "Archived" : status;
        product.SortOrder = request.SortOrder;
        product.CategoryId = request.CategoryId;
        product.SubCategoryName = string.IsNullOrWhiteSpace(request.SubCategoryName) ? categoryName : request.SubCategoryName.Trim();
        product.GenericName = request.GenericName?.Trim() ?? "";
        product.ManufactureDetails = request.ManufactureDetails?.Trim() ?? "";
        product.PackerDetails = request.PackerDetails?.Trim() ?? "";
        product.PackingQuantity = Math.Max(1, request.PackingQuantity);
        product.Weight = request.Weight?.Trim() ?? "";
    }

    private static T ParseEnum<T>(string? value, T fallback) where T : struct, Enum =>
        Enum.TryParse<T>(value, true, out var parsed) ? parsed : fallback;

    private static string Slugify(string value) =>
        string.Join('-', value.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Replace("/", "-");

    private static object ToAdminReview(ProductReview review) => new
    {
        review.Id,
        review.UserId,
        review.ProductId,
        review.OrderId,
        review.OrderItemId,
        review.Rating,
        review.Comment,
        imageUrls = SplitReviewImages(review.ImageUrls),
        review.IsVerifiedPurchase,
        review.IsActive,
        review.Status,
        review.CreatedAt,
        review.UpdatedAt,
        customer = review.User is null ? null : new
        {
            review.User.Id,
            name = $"{review.User.FirstName} {review.User.LastName}".Trim(),
            review.User.Email,
            review.User.Phone,
            review.User.ProfileImageUrl
        },
        product = review.Product is null ? null : new
        {
            review.Product.Id,
            review.Product.Name,
            review.Product.ImageUrl,
            category = review.Product.Category?.Name,
            gender = review.Product.Gender.ToString()
        },
        order = review.Order is null ? null : new
        {
            review.Order.Id,
            review.Order.OrderNumber,
            review.Order.Status,
            review.Order.OrderDate,
            review.Order.TotalAmount
        }
    };

    private static List<string> SplitReviewImages(string? value) =>
        (value ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(image => !string.IsNullOrWhiteSpace(image))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private async Task RefreshProductRating(int productId)
    {
        var publishedReviews = await db.ProductReviews
            .Where(x => x.ProductId == productId && x.IsActive && x.Status == "Published")
            .Select(x => x.Rating)
            .ToListAsync();
        var product = await db.Products.FirstOrDefaultAsync(x => x.Id == productId);
        if (product is null) return;

        product.ReviewCount = publishedReviews.Count;
        product.Rating = publishedReviews.Count == 0 ? 0 : Math.Round((decimal)publishedReviews.Average(), 1);
        await db.SaveChangesAsync();
    }

    private async Task<List<AdminOrderRow>> LoadOrders()
    {
        var orders = await db.Orders
            .Include(x => x.User)
            .Include(x => x.Items).ThenInclude(x => x.Product!).ThenInclude(x => x.Seller)
            .Include(x => x.StatusHistory)
            .AsSplitQuery()
            .OrderByDescending(x => x.OrderDate)
            .ToListAsync();

        var trackingChanged = false;
        foreach (var order in orders) trackingChanged |= TrackingService.AdvanceOrder(order, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();

        return orders.Select(x => new AdminOrderRow(x)).ToList();
    }

    private static object ToOrderSummary(AdminOrderRow row) => new
    {
        row.Id, row.OrderNumber, row.OrderDate, row.Status, row.PaymentMethod, row.TotalAmount,
        row.DiscountAmount, row.AppliedCouponCode,
        customer = row.User is null ? "Unknown customer" : $"{row.User.FirstName} {row.User.LastName}".Trim(),
        customerEmail = row.User?.Email ?? "-", products = row.Items.Select(x => x.ProductName).ToList(),
        productImages = row.Items.Select(x => x.ImageUrl).ToList(),
        sellers = row.Items.Select(x => x.Product?.Seller?.StoreName).Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().ToList(),
        itemCount = row.Items.Sum(x => x.Quantity)
    };

    private static object ToOrderDetail(AdminOrderRow row)
    {
        var productRevenue = row.Items.Sum(x => x.UnitPrice * x.Quantity);
        return new
        {
            row.Id, row.OrderNumber, row.OrderDate, row.Status, row.PaymentMethod, row.Subtotal, row.DiscountAmount, row.AppliedCouponCode, row.Shipping, row.Tax, row.TotalAmount,
            row.ShippingAddress, row.CourierPartner, row.TrackingId, row.EstimatedDelivery,
            customer = row.User is null ? null : new { row.User.Id, name = $"{row.User.FirstName} {row.User.LastName}".Trim(), row.User.Email, row.User.Phone },
            items = row.Items.Select(item => new { item.ProductId, item.ProductName, item.ImageUrl, item.Size, item.Color, item.Quantity, item.UnitPrice, sellerId = item.Product?.SellerId, seller = item.Product?.Seller?.StoreName ?? "Unassigned", lineTotal = item.UnitPrice * item.Quantity }),
            fees = TotalFees(productRevenue), sellerPayout = productRevenue - TotalFees(productRevenue),
            statusHistory = TrackingService.GetStatusHistory(
                row.OrderDate,
                row.Status,
                row.StatusHistory.Select(x => (x.Status, x.StatusDate)))
        };
    }

    private static object? ToLinkedOrder(Order? order) => order is null ? null : new
    {
        order.Id,
        order.OrderNumber,
        order.OrderDate,
        order.Status,
        order.PaymentMethod,
        order.Subtotal,
        order.DiscountAmount,
        order.Shipping,
        order.Tax,
        order.TotalAmount,
        items = order.Items.Select(item => new
        {
            item.ProductId,
            item.ProductName,
            item.Quantity,
            item.UnitPrice,
            total = item.UnitPrice * item.Quantity
        })
    };

    // =========================================================================
    // CATEGORIES MANAGEMENT (Admin)
    // =========================================================================
    [HttpGet("categories")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await db.Categories
            .AsNoTracking()
            .OrderBy(x => x.SortOrder)
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Description,
                c.ImageUrl,
                c.SortOrder,
                c.IsActive,
                ProductCount = c.Products.Count(p => p.IsActive && p.Status != "Archived")
            })
            .ToListAsync();

        return Ok(categories);
    }

    [HttpGet("categories/{id:int}/products")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetCategoryProducts(int id)
    {
        var category = await db.Categories.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (category is null) return NotFound(new { message = "Category not found." });

        var products = await db.Products
            .AsNoTracking()
            .Include(p => p.Seller)
            .Where(p => p.CategoryId == id && p.IsActive && p.Status != "Archived")
            .OrderBy(p => p.SortOrder)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Slug,
                p.Price,
                p.StockQuantity,
                p.ImageUrl,
                p.IsActive,
                p.Status,
                p.IsTrending,
                p.TrendingRank,
                SellerName = p.Seller != null ? p.Seller.StoreName : "FLEX"
            })
            .ToListAsync();

        return Ok(new { category, products });
    }

    [HttpPost("categories")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> CreateCategory([FromBody] CategoryAdminRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return BadRequest(new { message = "Category name is required." });

        var category = new Category
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim() ?? "",
            ImageUrl = request.ImageUrl?.Trim() ?? "",
            SortOrder = request.SortOrder,
            IsActive = request.IsActive
        };

        db.Categories.Add(category);
        await db.SaveChangesAsync();
        return Ok(category);
    }

    [HttpPut("categories/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] CategoryAdminRequest request)
    {
        var category = await db.Categories.FindAsync(id);
        if (category is null) return NotFound(new { message = "Category not found." });

        if (string.IsNullOrWhiteSpace(request.Name))
            return BadRequest(new { message = "Category name is required." });

        category.Name = request.Name.Trim();
        category.Description = request.Description?.Trim() ?? "";
        if (!string.IsNullOrWhiteSpace(request.ImageUrl))
            category.ImageUrl = request.ImageUrl.Trim();
        category.SortOrder = request.SortOrder;
        category.IsActive = request.IsActive;

        await db.SaveChangesAsync();
        return Ok(category);
    }

    [HttpPost("categories/{id:int}/products/{productId:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AddProductToCategory(int id, int productId)
    {
        var category = await db.Categories.FindAsync(id);
        if (category is null) return NotFound(new { message = "Category not found." });

        var product = await db.Products.FindAsync(productId);
        if (product is null) return NotFound(new { message = "Product not found." });

        product.CategoryId = id;
        await db.SaveChangesAsync();

        return Ok(new { message = "Product added to category successfully." });
    }

    [HttpDelete("categories/{id:int}/products/{productId:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RemoveProductFromCategory(int id, int productId)
    {
        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == productId && p.CategoryId == id);
        if (product is null) return NotFound(new { message = "Product is not assigned to this category." });

        // Unassign by setting to default category or general fallback
        var fallbackCategory = await db.Categories.FirstOrDefaultAsync(c => c.Id != id) ?? await db.Categories.FirstAsync();
        product.CategoryId = fallbackCategory.Id;
        await db.SaveChangesAsync();

        return Ok(new { message = "Product removed from category." });
    }

    [HttpDelete("categories/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var category = await db.Categories.Include(c => c.Products).FirstOrDefaultAsync(c => c.Id == id);
        if (category is null) return NotFound(new { message = "Category not found." });

        if (category.Products.Any())
        {
            var fallback = await db.Categories.FirstOrDefaultAsync(c => c.Id != id);
            if (fallback != null)
            {
                foreach (var p in category.Products)
                {
                    p.CategoryId = fallback.Id;
                }
            }
        }

        db.Categories.Remove(category);
        await db.SaveChangesAsync();
        return Ok(new { message = "Category deleted successfully." });
    }

    // =========================================================================
    // TRENDING MANAGEMENT (Admin)
    // =========================================================================
    [HttpGet("trending")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetTrendingProducts()
    {
        var products = await db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.Seller)
            .Where(p => p.IsTrending && p.IsActive)
            .OrderBy(p => p.TrendingRank == 0 ? int.MaxValue : p.TrendingRank)
            .ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Slug,
                p.Price,
                p.CompareAtPrice,
                p.ImageUrl,
                p.IsTrending,
                p.TrendingRank,
                p.StockQuantity,
                p.Status,
                CategoryName = p.Category != null ? p.Category.Name : "",
                SellerName = p.Seller != null ? p.Seller.StoreName : "FLEX"
            })
            .ToListAsync();

        return Ok(products);
    }

    [HttpPost("trending/assign")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AssignTrending([FromBody] TrendingAssignRequest request)
    {
        var product = await db.Products.FindAsync(request.ProductId);
        if (product is null) return NotFound(new { message = "Product not found." });

        product.IsTrending = true;
        product.TrendingRank = request.Rank > 0 ? request.Rank : 1;
        await db.SaveChangesAsync();

        return Ok(new { message = "Product assigned to trending.", product.Id, product.TrendingRank });
    }

    [HttpPut("trending/reorder")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ReorderTrending([FromBody] List<TrendingReorderItem> items)
    {
        if (items is null || items.Count == 0) return BadRequest(new { message = "No items provided for reordering." });

        var ids = items.Select(x => x.ProductId).ToList();
        var products = await db.Products.Where(p => ids.Contains(p.Id)).ToListAsync();

        foreach (var item in items)
        {
            var product = products.FirstOrDefault(p => p.Id == item.ProductId);
            if (product != null)
            {
                product.TrendingRank = item.Rank;
                product.IsTrending = true;
            }
        }

        await db.SaveChangesAsync();
        return Ok(new { message = "Trending order updated successfully." });
    }

    [HttpDelete("trending/{productId:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RemoveFromTrending(int productId)
    {
        var product = await db.Products.FindAsync(productId);
        if (product is null) return NotFound(new { message = "Product not found." });

        product.IsTrending = false;
        product.TrendingRank = 0;
        await db.SaveChangesAsync();

        return Ok(new { message = "Product removed from trending." });
    }

    // =========================================================================
    // COLLECTIONS MANAGEMENT (Admin)
    // =========================================================================
    [HttpGet("collections")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetCollections()
    {
        var collections = await db.Collections
            .AsNoTracking()
            .OrderBy(c => c.SortOrder)
            .Select(c => new
            {
                c.Id,
                c.Name,
                c.Slug,
                c.Description,
                c.ImageUrl,
                c.Badge,
                c.Label,
                c.SortOrder,
                c.IsActive,
                ProductCount = c.ProductCollections.Count(pc => pc.Product != null && pc.Product.IsActive && pc.Product.Status != "Archived")
            })
            .ToListAsync();

        return Ok(collections);
    }

    [HttpGet("collections/{id:int}/products")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetCollectionProducts(int id)
    {
        var collection = await db.Collections.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
        if (collection is null) return NotFound(new { message = "Collection not found." });

        var products = await db.ProductCollections
            .AsNoTracking()
            .Where(pc => pc.CollectionId == id && pc.Product != null && pc.Product.IsActive && pc.Product.Status != "Archived")
            .Include(pc => pc.Product)
                .ThenInclude(p => p!.Category)
            .Select(pc => new
            {
                pc.Product!.Id,
                pc.Product.Name,
                pc.Product.Slug,
                pc.Product.Price,
                pc.Product.ImageUrl,
                pc.Product.StockQuantity,
                CategoryName = pc.Product.Category != null ? pc.Product.Category.Name : ""
            })
            .ToListAsync();

        return Ok(new { collection, products });
    }

    [HttpPut("collections/{id:int}/products")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateCollectionProducts(int id, [FromBody] CollectionProductsRequest request)
    {
        var collection = await db.Collections.FindAsync(id);
        if (collection is null) return NotFound(new { message = "Collection not found." });

        var existing = await db.ProductCollections.Where(pc => pc.CollectionId == id).ToListAsync();
        db.ProductCollections.RemoveRange(existing);

        if (request.ProductIds != null && request.ProductIds.Count > 0)
        {
            var distinctIds = request.ProductIds.Distinct().ToList();
            var links = distinctIds.Select(pid => new ProductCollection
            {
                CollectionId = id,
                ProductId = pid
            });
            db.ProductCollections.AddRange(links);
        }

        await db.SaveChangesAsync();
        return Ok(new { message = "Collection products updated successfully." });
    }

    [HttpDelete("collections/{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteCollection(int id)
    {
        var collection = await db.Collections.Include(c => c.ProductCollections).FirstOrDefaultAsync(c => c.Id == id);
        if (collection is null) return NotFound(new { message = "Collection not found." });

        if (collection.ProductCollections.Any())
        {
            db.ProductCollections.RemoveRange(collection.ProductCollections);
        }

        db.Collections.Remove(collection);
        await db.SaveChangesAsync();
        return Ok(new { message = "Collection deleted successfully." });
    }

    private static string MaskSensitive(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "Not provided";
        var trimmed = value.Trim();
        return trimmed.Length <= 4 ? new string('*', trimmed.Length) : $"{new string('*', trimmed.Length - 4)}{trimmed[^4..]}";
    }

    private static bool IsClosed(string? status) => status is "Cancelled" or "Returned";

    private static decimal TotalFees(decimal amount) => amount * (CommissionRate + PaymentFeeRate) * (1 + FeeTaxRate);

    private static string NormalizeEmail(string? value) => (value ?? "").Trim().ToLowerInvariant();

    private sealed class AdminOrderRow(Order order)
    {
        public int Id { get; } = order.Id;
        public string OrderNumber { get; } = order.OrderNumber;
        public DateTime OrderDate { get; } = order.OrderDate;
        public string Status { get; } = order.Status;
        public string PaymentMethod { get; } = order.PaymentMethod;
        public decimal Subtotal { get; } = order.Subtotal;
        public decimal DiscountAmount { get; } = order.DiscountAmount;
        public string AppliedCouponCode { get; } = order.AppliedCouponCode;
        public decimal Shipping { get; } = order.Shipping;
        public decimal Tax { get; } = order.Tax;
        public decimal TotalAmount { get; } = order.TotalAmount;
        public string ShippingAddress { get; } = order.ShippingAddress;
        public string CourierPartner { get; } = order.CourierPartner;
        public string TrackingId { get; } = order.TrackingId;
        public DateTime EstimatedDelivery { get; } = order.EstimatedDelivery;
        public User? User { get; } = order.User;
        public List<OrderItem> Items { get; } = order.Items.ToList();
        public List<OrderStatusHistory> StatusHistory { get; } = order.StatusHistory.ToList();
    }
}

public sealed record AdminLoginRequest(string? Email, string? Password);
