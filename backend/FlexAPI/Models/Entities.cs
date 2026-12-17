namespace FlexAPI.Models;

public class User
{
    public int Id { get; set; }
    public string FirstName { get; set; } = "";
    public string LastName { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Gender { get; set; } = "Prefer not to say";
    public DateTime? DateOfBirth { get; set; }
    public string ProfileImageUrl { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public ICollection<Address> Addresses { get; set; } = new List<Address>();
    public ICollection<Favorite> Favorites { get; set; } = new List<Favorite>();
    public ICollection<CartItem> CartItems { get; set; } = new List<CartItem>();
    public ICollection<Order> Orders { get; set; } = new List<Order>();
    public ICollection<ProductReview> ProductReviews { get; set; } = new List<ProductReview>();
    public ICollection<UserReward> Rewards { get; set; } = new List<UserReward>();
    public int FlexPoints { get; set; }

    // RECENTLY VIEWED PRODUCTS FOR THIS USER
    public ICollection<RecentlyViewed> RecentlyViewedProducts { get; set; } = new List<RecentlyViewed>();
}

public class Category
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string ImageUrl { get; set; } = "";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<Product> Products { get; set; } = new List<Product>();
}

public class Seller
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string SellerName { get; set; } = "";
    public string StoreName { get; set; } = "";
    public string StoreLogoUrl { get; set; } = "";
    public string StoreCategory { get; set; } = "";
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
    public bool AgreementsAccepted { get; set; }
    public DateTime? AgreementsAcceptedAt { get; set; }
    public string AgreementsVersion { get; set; } = "";
    public bool IsVerified { get; set; }
    public bool IsActive { get; set; } = true;
    public decimal Rating { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public ICollection<Product> Products { get; set; } = new List<Product>();
}
public class AdminAccount
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class RefreshToken
{
    public long Id { get; set; }
    public string TokenHash { get; set; } = "";
    public string TokenType { get; set; } = "";
    public int? UserId { get; set; }
    public string? SellerId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? ReplacedByTokenHash { get; set; }
}

public class Collection
{
    public int Id { get; set; }
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string ImageUrl { get; set; } = "";
    public string Badge { get; set; } = "";
    public string Label { get; set; } = "";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<ProductCollection> ProductCollections { get; set; } = new List<ProductCollection>();
}

public class ProductCollection
{
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public int CollectionId { get; set; }
    public Collection? Collection { get; set; }
    public int SortOrder { get; set; }
}

public enum ProductGender
{
    Men,
    Women,
    Unisex
}

public enum ProductFit
{
    Regular,
    Oversized,
    Slim,
    Relaxed
}

public enum ProductSeason
{
    Summer,
    Winter,
    AllSeason
}

public enum ProductFabricCare
{
    MachineWashCold,
    HandWashOnly,
    DryCleanOnly,
    DoNotBleach,
    TumbleDryLow,
    LineDry,
    IronLow,
    GentleCycle,
    WashInsideOut,
    WashWithSimilarColours,
    DoNotIronPrint,
    AirDry,
    DoNotTumbleDry,
    WarmIron,
    SpotCleanOnly
}

public enum ProductColor
{
    Black,
    White,
    Grey,
    LightGrey,
    Charcoal,
    Navy,
    Beige,
    Cream,
    Olive,
    Brown,
    Red,
    Blue,
    Green,
    Pink,
    Purple,
    Yellow,
    Stone,
    RoseClay,
    Camo,
    Multi
}

public enum ProductMaterial
{
    Cotton,
    OrganicCotton,
    Polyester,
    Nylon,
    Spandex,
    Elastane,
    Fleece,
    FrenchTerry,
    Jersey,
    Denim,
    Linen,
    Wool,
    Leather,
    Mesh,
    Rayon,
    Viscose,
    CottonBlend
}

public enum ProductStyle
{
    Streetwear,
    Casual,
    Athletic,
    Gym,
    Minimal,
    SmartCasual,
    Outdoor,
    Lifestyle,
    Running,
    Training,
    Travel,
    PremiumBasic,
    DailyWear
}

public enum ProductCategoryId
{
    TShirts = 1,
    Shirts = 2,
    Jackets = 3,
    HoodiesAndSweatshirts = 4,
    TopsAndTankTops = 5,
    PantsAndJoggers = 6,
    Shorts = 7,
    Leggings = 8,
    TracksuitsAndSets = 9,
    ShoesAndSneakers = 10,
    CapsAndBeanies = 11,
    SunglassesAndSportsGoggles = 12,
    BagsAndBackpacks = 13,
    SmartwatchesAndFitnessBands = 14
}

public class Product
{
    public int Id { get; set; }
    public string Slug { get; set; } = "";
    public string? SellerId { get; set; }
    public Seller? Seller { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string LongDescription { get; set; } = "";
    public string FabricCare { get; set; } = "Machine wash cold. Wash with similar colours. Do not bleach.";
    public decimal Price { get; set; }
    public decimal? CompareAtPrice { get; set; }
    public string Color { get; set; } = "Black";
    public string Sizes { get; set; } = "S,M,L,XL,XXL";
    public string SizeQuantities { get; set; } = "";
    public int StockQuantity { get; set; } = 25;
    public string ImageUrl { get; set; } = "";
    public string GalleryImages { get; set; } = "";
    public string Badge { get; set; } = "";
    public bool IsNew { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsTrending { get; set; }
    public int TrendingRank { get; set; }
    public string Keywords { get; set; } = "";
    public string Currency { get; set; } = "INR";
    public string SubCategoryName { get; set; } = "";
    public string GenericName { get; set; } = "";
    public string ManufactureDetails { get; set; } = "";
    public string PackerDetails { get; set; } = "";
    public int PackingQuantity { get; set; } = 1;
    public string Weight { get; set; } = "";
    public string Status { get; set; } = "Published";
    public ProductGender Gender { get; set; } = ProductGender.Unisex;
    public ProductFit Fit { get; set; } = ProductFit.Regular;
    public string Material { get; set; } = "";
    public string Style { get; set; } = "";
    public ProductSeason Season { get; set; } = ProductSeason.AllSeason;
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    public decimal Rating { get; set; }
    public int ReviewCount { get; set; }
    public int CategoryId { get; set; }
    public Category? Category { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // USERS WHO RECENTLY OPENED THIS PRODUCT
    public ICollection<RecentlyViewed> RecentlyViewedByUsers { get; set; } = new List<RecentlyViewed>();
    public ICollection<ProductReview> Reviews { get; set; } = new List<ProductReview>();
    public ICollection<ProductCollection> ProductCollections { get; set; } = new List<ProductCollection>();
}

public class Favorite
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class CartItem
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public int Quantity { get; set; } = 1;
    public string Size { get; set; } = "M";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Address
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public string Label { get; set; } = "Home";
    public string LabelColor { get; set; } = "green";
    public string FullName { get; set; } = "";
    public string Phone { get; set; } = "";
    public string AddressLine1 { get; set; } = "";
    public string AddressLine2 { get; set; } = "";
    public string City { get; set; } = "";
    public string State { get; set; } = "";
    public string PostalCode { get; set; } = "";
    public string Country { get; set; } = "India";
    public bool IsDefault { get; set; }
}

public class Order
{
    public int Id { get; set; }
    public string OrderNumber { get; set; } = "";
    public int UserId { get; set; }
    public User? User { get; set; }
    public DateTime OrderDate { get; set; } = DateTime.UtcNow;
    public string Status { get; set; } = "Processing";
    public string PaymentMethod { get; set; } = "UPI";
    public decimal Subtotal { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal Shipping { get; set; }
    public decimal Tax { get; set; }
    public decimal TotalAmount { get; set; }
    public string AppliedCouponCode { get; set; } = "";
    public string ShippingAddress { get; set; } = "";
    public string CourierPartner { get; set; } = "";
    public string TrackingId { get; set; } = "";
    public DateTime EstimatedDelivery { get; set; }
    public ICollection<OrderItem> Items { get; set; } = new List<OrderItem>();
    public ICollection<OrderStatusHistory> StatusHistory { get; set; } = new List<OrderStatusHistory>();
    public UserReward? Reward { get; set; }
}

public class UserReward
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public int? RedeemedOrderId { get; set; }
    public Order? RedeemedOrder { get; set; }
    public string RewardType { get; set; } = "NoWin";
    public string RewardTitle { get; set; } = "Better luck next time";
    public string RewardMessage { get; set; } = "No reward this time. Thank you for shopping with FLEX.";
    public string RewardDetails { get; set; } = "";
    public string ImageKey { get; set; } = "better-luck";
    public decimal? MinimumOrderAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal? DiscountPercent { get; set; }
    public decimal? MaximumDiscountAmount { get; set; }
    public int? Points { get; set; }
    public string? CouponCode { get; set; }
    public string Status { get; set; } = "Available";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? RevealedAt { get; set; }
    public DateTime? ClaimedAt { get; set; }
    public DateTime? RedeemedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
}

public class OrderStatusHistory
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public string Status { get; set; } = "Processing";
    public DateTime StatusDate { get; set; } = DateTime.UtcNow;
}

public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public string ProductName { get; set; } = "";
    public string ImageUrl { get; set; } = "";
    public string Color { get; set; } = "";
    public string Size { get; set; } = "M";
    public int Quantity { get; set; } = 1;
    public decimal UnitPrice { get; set; }
}

public class OrderRequest
{
    public int Id { get; set; }
    public string RequestNumber { get; set; } = "";
    public int UserId { get; set; }
    public int OrderId { get; set; }
    public int? ProductId { get; set; }
    public string RequestType { get; set; } = "Return";
    public string Reason { get; set; } = "";
    public string ItemCondition { get; set; } = "";
    public string Message { get; set; } = "";
    public string RefundMethod { get; set; } = "Original payment method";
    public decimal RefundAmount { get; set; }
    public string RefundReference { get; set; } = "";
    public DateTime? RefundProcessedDate { get; set; }
    public DateTime? RefundCompletedDate { get; set; }
    public string AdminNote { get; set; } = "";
    public string Status { get; set; } = "Requested";
    public string ImageUrls { get; set; } = "";
    public DateTime RequestDate { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;
    public ICollection<OrderRequestStatusHistory> StatusHistory { get; set; } = [];
}

public class OrderRequestStatusHistory
{
    public int Id { get; set; }
    public int OrderRequestId { get; set; }
    public OrderRequest? OrderRequest { get; set; }
    public string Status { get; set; } = "Requested";
    public DateTime StatusDate { get; set; } = DateTime.UtcNow;
    public string ActorRole { get; set; } = "System";
    public string Note { get; set; } = "";
}

public class ProductReview
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public int? OrderId { get; set; }
    public Order? Order { get; set; }
    public int? OrderItemId { get; set; }
    public OrderItem? OrderItem { get; set; }
    public int Rating { get; set; } = 5;
    public string Comment { get; set; } = "";
    public string ImageUrls { get; set; } = "";
    public bool IsVerifiedPurchase { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public string Status { get; set; } = "Published";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class SupportTicket
{
    public int Id { get; set; }
    public string TicketNumber { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string Subject { get; set; } = "";
    public string OrderNumber { get; set; } = "";
    public string Message { get; set; } = "";
    public string Status { get; set; } = "Open";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// RECENTLY VIEWED PRODUCT DATABASE RECORD
public class RecentlyViewed
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public DateTime ViewedDate { get; set; } = DateTime.UtcNow;
}

// PAYMENT MODE DISPLAYED ON THE CHECKOUT PAGE
public class PaymentMode
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Icon { get; set; } = "card";
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
