using FlexAPI.Models;

namespace FlexAPI.Services;

public static class ApiMapper
{
    public static object Product(Product p) => new
    {
        p.Id,
        p.Slug,
        p.SellerId,
        Seller = p.Seller is null ? null : new
        {
            p.Seller.Id,
            p.Seller.StoreName,
            p.Seller.SellerName,
            p.Seller.StoreLogoUrl,
            City = p.Seller.StoreCity,
            State = p.Seller.StoreState,
            p.Seller.IsVerified,
            p.Seller.Rating
        },
        p.Name,
        p.Description,
        p.LongDescription,
        p.FabricCare,
        p.Price,
        p.CompareAtPrice,
        p.Currency,
        p.Color,
        Sizes = p.Sizes.Split(',', StringSplitOptions.RemoveEmptyEntries),
        SizeQuantities = ParseSizeQuantities(p.SizeQuantities),
        p.StockQuantity,
        p.ImageUrl,
        GalleryImages = ProductGalleryImages(p),
        p.Badge,
        p.IsNew,
        p.IsFeatured,
        p.IsTrending,
        p.TrendingRank,
        p.Rating,
        p.ReviewCount,
        Keywords = p.Keywords.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
        p.SubCategoryName,
        ProductInformation = new
        {
            p.GenericName,
            ManufactureDetails = p.ManufactureDetails,
            PackerDetails = p.PackerDetails,
            p.PackingQuantity,
            p.Weight
        },
        Gender = p.Gender.ToString(),
        Fit = p.Fit.ToString(),
        p.Material,
        p.Style,
        Season = p.Season.ToString(),
        p.IsActive,
        p.Status,
        p.SortOrder,
        p.CreatedAt,
        CategoryName = p.Category?.Name ?? "Uncategorised",
        p.CategoryId
    };

    public static object Collection(Collection collection) => new
    {
        collection.Id,
        collection.Slug,
        collection.Name,
        collection.Description,
        collection.ImageUrl,
        collection.Badge,
        collection.Label,
        collection.SortOrder,
        collection.IsActive,
        ProductCount = collection.ProductCollections.Count,
        ProductIds = collection.ProductCollections
            .OrderBy(x => x.SortOrder)
            .Select(x => x.ProductId)
            .ToArray()
    };

    private static string[] ProductGalleryImages(Product p) =>
        p.GalleryImages
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(image => !string.Equals(image, p.ImageUrl, StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    private static Dictionary<string, int> ParseSizeQuantities(string? value) =>
        (value ?? "")
            .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(part => part.Split(':', 2, StringSplitOptions.TrimEntries))
            .Where(part => part.Length == 2 && int.TryParse(part[1], out _))
            .ToDictionary(part => part[0], part => int.Parse(part[1]), StringComparer.OrdinalIgnoreCase);

    public static object Order(
        Order o,
        bool? canCancel = null,
        string? cancellationRequestStatus = null,
        string? returnRequestStatus = null) => new
    {
        o.Id,
        o.OrderNumber,
        o.OrderDate,
        o.Status,
        CurrentStatus = TrackingService.GetTrackingStatus(o.OrderDate, o.Status, o.StatusHistory.Select(x => (x.Status, x.StatusDate))),
        CurrentStatusDay = TrackingService.GetCurrentStatusDay(o.OrderDate, o.Status, o.StatusHistory.Select(x => (x.Status, x.StatusDate))),
        CanCancel = canCancel ?? (TrackingService.IsCancellationWindowOpen(o.OrderDate, DateTime.UtcNow)
            && o.Status is not ("Cancelled" or "Returned" or "Delivered")),
        CancellationRequestStatus = cancellationRequestStatus,
        ReturnRequestStatus = returnRequestStatus,
        EstimatedDeliveryDate = o.EstimatedDelivery == default ? (DateTime?)null : o.EstimatedDelivery,
        Timeline = TrackingService.GetTimeline(o.OrderDate, o.Status, o.StatusHistory.Select(x => (x.Status, x.StatusDate))),
        o.PaymentMethod,
        o.Subtotal,
        o.DiscountAmount,
        o.AppliedCouponCode,
        o.Shipping,
        o.Tax,
        o.TotalAmount,
        o.ShippingAddress,
        o.CourierPartner,
        o.TrackingId,
        o.EstimatedDelivery,
        reward = o.Reward is null ? null : new
        {
            o.Reward.Id,
            status = o.Reward.Status,
            canReveal = o.Reward.Status == "Available",
            canClaim = o.Reward.Status == "Revealed" && o.Reward.RewardType != "NoWin"
        },
        Items = o.Items.Select(i => new { i.Id, i.ProductId, i.ProductName, i.ImageUrl, i.Color, i.Size, i.Quantity, i.UnitPrice })
    };
}
