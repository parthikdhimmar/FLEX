namespace FlexAPI.DTOs;

public record SellerRegisterRequest(
    string Email,
    string Phone,
    string Password,
    string SellerName,
    string StoreName,
    string StoreCategory,
    string StoreAddress1,
    string StoreAddress2,
    string StoreCity,
    string StoreState,
    string StorePincode,
    string? StoreLogoUrl,
    string AccountHolderName,
    string AccountNumber,
    string IfscCode,
    string PanCardNumber,
    string AadhaarNumber,
    bool AgreementsAccepted = false,
    string? AgreementsVersion = null);

public record SellerLoginRequest(string Email, string Password);
public record SellerAgreementRequest(bool AgreementsAccepted, string? AgreementsVersion = null);

public class SellerProfileUpdateRequest
{
    public string SellerName { get; set; } = "";
    public string StoreName { get; set; } = "";
    public string StoreLogoUrl { get; set; } = "";
    public string StoreCategory { get; set; } = "";
    public string Phone { get; set; } = "";
    public string StoreAddress1 { get; set; } = "";
    public string StoreAddress2 { get; set; } = "";
    public string StoreCity { get; set; } = "";
    public string StoreState { get; set; } = "";
    public string StorePincode { get; set; } = "";
    public string AccountHolderName { get; set; } = "";
    public string AccountNumber { get; set; } = "";
    public string IfscCode { get; set; } = "";
    public string PanCardNumber { get; set; } = "";
    public string AadhaarNumber { get; set; } = "";
}

public record SellerOrderStatusRequest(string Status);
public record SellerServiceRequestStatusRequest(string Status);
public record SellerRefundRequest(decimal? RefundAmount, string? RefundMethod, string? RefundReference, string? Note);

public class SellerProductRequest
{
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string Description { get; set; } = "";
    public string LongDescription { get; set; } = "";
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public string Currency { get; set; } = "INR";
    public int CategoryId { get; set; } = 1;
    public string CategoryName { get; set; } = "";
    public string SubCategoryName { get; set; } = "";
    public string Gender { get; set; } = "Unisex";
    public string Color { get; set; } = "Black";
    public string Material { get; set; } = "Cotton";
    public string Style { get; set; } = "Streetwear";
    public string Season { get; set; } = "AllSeason";
    public string Fit { get; set; } = "Regular";
    public List<string> Sizes { get; set; } = ["S", "M", "L", "XL", "XXL"];
    public Dictionary<string, int> SizeQuantities { get; set; } = [];
    public string ImageUrl { get; set; } = "";
    public List<string> GalleryImages { get; set; } = [];
    public string GenericName { get; set; } = "";
    public string ManufactureDetails { get; set; } = "";
    public string PackerDetails { get; set; } = "";
    public int PackingQuantity { get; set; } = 1;
    public string Weight { get; set; } = "";
    public string FabricCare { get; set; } = "MachineWashCold";
    public List<string> Keywords { get; set; } = [];
    public string Badge { get; set; } = "";
    public bool IsNew { get; set; } = true;
    public bool IsFeatured { get; set; }
    public bool IsTrending { get; set; }
    public int TrendingRank { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    public string Status { get; set; } = "Published";
}

public class AdminProductUpdateRequest : SellerProductRequest
{
    public string? SellerId { get; set; }
}
