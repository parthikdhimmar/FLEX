using FlexAPI.Models;
using Microsoft.AspNetCore.Http;
using System.ComponentModel;

namespace FlexAPI.DTOs;

public record SignupRequest(string FirstName, string LastName, string Email, string Phone, string Password, string ConfirmPassword);
public record LoginRequest(string Email, string Password);
public record UpdateProfileRequest(string FullName, string Email, string Phone, string Gender, DateTime? DateOfBirth, string? ProfileImageUrl);
public record FavoriteRequest(int ProductId);
public record CartCreateRequest(int ProductId, int Quantity, string Size, bool ReplaceExisting = false);
public record CartUpdateRequest(int Quantity);
public record AddressRequest(string Label, string FullName, string Phone, string AddressLine1, string AddressLine2, string City, string State, string PostalCode, string Country, bool IsDefault, string LabelColor = "green");
public record CancelOrderRequest(int UserId, int OrderId, string Reason, string Message, string RefundMethod);
public record ReturnOrderRequest(int UserId, int OrderId, int ProductId, string Reason, string ItemCondition, string RefundMethod, string Message, string[]? ImageUrls);
public record AdminProcessRefundRequest(decimal RefundAmount, string RefundMethod, string? RefundReference, string? AdminNote);
public record SupportTicketRequest(string FullName, string Email, string Subject, string OrderNumber, string Message);
public record ProductReviewRequest(int UserId, int ProductId, int? OrderId, int? OrderItemId, int Rating, string? Comment, string[]? ImageUrls);
public record ProductReviewUpdateRequest(int Rating, string? Comment, string[]? ImageUrls, bool IsActive);
public class AdminReviewUpdateRequest
{
    public int Rating { get; set; } = 5;
    public string? Comment { get; set; }
    public bool IsActive { get; set; } = true;
    public string Status { get; set; } = "Published";
}
public class CategoryCreateRequest
{
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public IFormFile? ImageFile { get; set; }
}

public class ProductInformationRequest
{
    public string GenericName { get; set; } = "";
    public string ManufactureDetails { get; set; } = "";
    public string PackerDetails { get; set; } = "";
    public int? PackingQuantity { get; set; }
    public string Weight { get; set; } = "";
}

public class ProductCreateRequest
{
    [Description("Existing seller ID that owns this product. The seller details are resolved automatically in the response.")]
    public string? SellerId { get; set; }
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string LongDescription { get; set; } = "";
    public ProductFabricCare FabricCare { get; set; } = ProductFabricCare.MachineWashCold;
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public string Currency { get; set; } = "INR";
    public ProductColor Color { get; set; } = ProductColor.Black;
    [Description("Allowed sizes: XS, S, M, L, XL, XXL, XXXL. Example JSON: [\"L\", \"XL\", \"XXL\"].")]
    public List<string>? Sizes { get; set; } = ["S", "M", "L", "XL", "XXL"];
    [Description("Optional per-size inventory. When provided, StockQuantity is calculated from these values.")]
    public Dictionary<string, int>? SizeQuantities { get; set; }
    public int? StockQuantity { get; set; }
    [Description("Main product/card image URL. Example: http://localhost:5000/uploads/model1.png")]
    public string ImageUrl { get; set; } = "";
    [Description("Extra product detail images. Example: [\"http://localhost:5000/uploads/model2.png\"]")]
    public List<string>? GalleryImages { get; set; }
    public string Badge { get; set; } = "";
    public bool IsNew { get; set; }
    public bool IsFeatured { get; set; }
    [Description("Show this product on the Trending page when true.")]
    public bool IsTrending { get; set; }
    [Description("Display order on the Trending page. Use 1 for the first product; 0 places it after ranked products.")]
    public int TrendingRank { get; set; }
    public List<string>? Keywords { get; set; }
    public ProductGender Gender { get; set; } = ProductGender.Unisex;
    public ProductFit Fit { get; set; } = ProductFit.Regular;
    public ProductMaterial Material { get; set; } = ProductMaterial.Cotton;
    public ProductStyle Style { get; set; } = ProductStyle.Streetwear;
    public ProductSeason Season { get; set; } = ProductSeason.AllSeason;
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    public string Status { get; set; } = "Published";
    public string SubCategoryName { get; set; } = "";
    public string GenericName { get; set; } = "";
    public string ManufactureDetails { get; set; } = "";
    public string PackerDetails { get; set; } = "";
    public int PackingQuantity { get; set; } = 1;
    public string Weight { get; set; } = "";
    [Description("Optional response-shaped product information object. Flat fields above are also accepted for compatibility.")]
    public ProductInformationRequest? ProductInformation { get; set; }
    public ProductCategoryId CategoryId { get; set; } = ProductCategoryId.TShirts;
}

public class CollectionRequest
{
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    [Description("Collection card image URL. Example: /assets/images/collections/everyday-style.png")]
    public string ImageUrl { get; set; } = "";
    public string Badge { get; set; } = "";
    public string Label { get; set; } = "";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    [Description("Product IDs assigned to this collection. Products can belong to multiple collections.")]
    public List<int>? ProductIds { get; set; }
}

public record CollectionProductsRequest(List<int>? ProductIds);

// RECENTLY VIEWED PRODUCT REQUESTS
public record RecentlyViewedRequest(int ProductId);
public record RecentlyViewedMergeItemRequest(int ProductId, DateTime ViewedDate);
public record RecentlyViewedMergeRequest(IReadOnlyCollection<RecentlyViewedMergeItemRequest>? Items);

// SECURE CHECKOUT REQUEST
public record CheckoutRequest(
    int PaymentModeId,
    int AddressId,
    int? CartItemId = null,
    int? ProductId = null,
    int Quantity = 1,
    string? Size = null,
    string? CouponCode = null);

public class CategoryAdminRequest
{
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public record TrendingAssignRequest(int ProductId, int Rank);
public record TrendingReorderItem(int ProductId, int Rank);
