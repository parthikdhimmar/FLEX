using FlexAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Data;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Seller> Sellers => Set<Seller>();
    public DbSet<AdminAccount> AdminAccounts => Set<AdminAccount>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<ProductCollection> ProductCollections => Set<ProductCollection>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Address> Addresses => Set<Address>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderStatusHistory> OrderStatusHistory => Set<OrderStatusHistory>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<OrderRequest> OrderRequests => Set<OrderRequest>();
    public DbSet<OrderRequestStatusHistory> OrderRequestStatusHistory => Set<OrderRequestStatusHistory>();
    public DbSet<ProductReview> ProductReviews => Set<ProductReview>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();

    // NEW FEATURE TABLES
    public DbSet<RecentlyViewed> RecentlyViewedProducts => Set<RecentlyViewed>();
    public DbSet<PaymentMode> PaymentModes => Set<PaymentMode>();
    public DbSet<UserReward> UserRewards => Set<UserReward>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<User>().HasIndex(x => x.Email).IsUnique();
        modelBuilder.Entity<Seller>().HasIndex(x => x.Email).IsUnique();
        modelBuilder.Entity<AdminAccount>().HasIndex(x => x.Email).IsUnique();
        modelBuilder.Entity<RefreshToken>().HasIndex(x => x.TokenHash).IsUnique();
        modelBuilder.Entity<RefreshToken>().HasIndex(x => new { x.TokenType, x.UserId, x.SellerId });
        modelBuilder.Entity<Seller>().Property(x => x.Rating).HasPrecision(3, 2);
        modelBuilder.Entity<Product>().HasIndex(x => x.Slug).IsUnique();
        modelBuilder.Entity<Collection>().HasIndex(x => x.Slug).IsUnique();
        modelBuilder.Entity<Favorite>().HasIndex(x => new { x.UserId, x.ProductId }).IsUnique();
        modelBuilder.Entity<Category>().Property(x => x.Name).HasMaxLength(80);
        modelBuilder.Entity<Product>().Property(x => x.Price).HasPrecision(18, 2);
        modelBuilder.Entity<Product>().Property(x => x.CompareAtPrice).HasPrecision(18, 2);
        modelBuilder.Entity<Product>().Property(x => x.Rating).HasPrecision(3, 2);
        modelBuilder.Entity<Product>()
            .HasOne(x => x.Seller)
            .WithMany(x => x.Products)
            .HasForeignKey(x => x.SellerId)
            .OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<Order>().Property(x => x.Subtotal).HasPrecision(18, 2);
        modelBuilder.Entity<Order>().Property(x => x.DiscountAmount).HasPrecision(18, 2);
        modelBuilder.Entity<Order>().Property(x => x.Shipping).HasPrecision(18, 2);
        modelBuilder.Entity<Order>().Property(x => x.Tax).HasPrecision(18, 2);
        modelBuilder.Entity<Order>().Property(x => x.TotalAmount).HasPrecision(18, 2);
        modelBuilder.Entity<OrderItem>().Property(x => x.UnitPrice).HasPrecision(18, 2);
        modelBuilder.Entity<OrderRequest>().Property(x => x.RefundAmount).HasPrecision(18, 2);
        modelBuilder.Entity<OrderRequestStatusHistory>().Property(x => x.ActorRole).HasMaxLength(40);
        modelBuilder.Entity<OrderRequestStatusHistory>()
            .HasOne(x => x.OrderRequest)
            .WithMany(x => x.StatusHistory)
            .HasForeignKey(x => x.OrderRequestId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ProductReview>().HasIndex(x => new { x.UserId, x.ProductId, x.OrderItemId }).IsUnique();
        modelBuilder.Entity<ProductCollection>()
            .HasKey(x => new { x.ProductId, x.CollectionId });
        modelBuilder.Entity<ProductCollection>()
            .HasOne(x => x.Product)
            .WithMany(x => x.ProductCollections)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ProductCollection>()
            .HasOne(x => x.Collection)
            .WithMany(x => x.ProductCollections)
            .HasForeignKey(x => x.CollectionId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Order>()
            .HasMany(x => x.Items)
            .WithOne(x => x.Order)
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<OrderStatusHistory>()
            .HasOne(x => x.Order)
            .WithMany(x => x.StatusHistory)
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        // ONE RECENT RECORD PER USER AND PRODUCT
        modelBuilder.Entity<RecentlyViewed>()
            .HasIndex(x => new { x.UserId, x.ProductId })
            .IsUnique();
        modelBuilder.Entity<RecentlyViewed>()
            .HasOne(x => x.User)
            .WithMany(x => x.RecentlyViewedProducts)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<RecentlyViewed>()
            .HasOne(x => x.Product)
            .WithMany(x => x.RecentlyViewedByUsers)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        // UNIQUE PAYMENT MODE CODE
        modelBuilder.Entity<PaymentMode>()
            .HasIndex(x => x.Code)
            .IsUnique();

        modelBuilder.Entity<UserReward>().HasIndex(x => x.OrderId).IsUnique();
        modelBuilder.Entity<UserReward>().HasIndex(x => x.CouponCode).IsUnique();
        modelBuilder.Entity<UserReward>()
            .HasOne(x => x.User)
            .WithMany(x => x.Rewards)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<UserReward>()
            .HasOne(x => x.Order)
            .WithOne(x => x.Reward)
            .HasForeignKey<UserReward>(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<UserReward>()
            .HasOne(x => x.RedeemedOrder)
            .WithMany()
            .HasForeignKey(x => x.RedeemedOrderId)
            .OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<UserReward>().Property(x => x.MinimumOrderAmount).HasPrecision(18, 2);
        modelBuilder.Entity<UserReward>().Property(x => x.DiscountAmount).HasPrecision(18, 2);
        modelBuilder.Entity<UserReward>().Property(x => x.DiscountPercent).HasPrecision(5, 2);
        modelBuilder.Entity<UserReward>().Property(x => x.MaximumDiscountAmount).HasPrecision(18, 2);

        modelBuilder.Entity<ProductReview>()
            .HasOne(x => x.User)
            .WithMany(x => x.ProductReviews)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ProductReview>()
            .HasOne(x => x.Product)
            .WithMany(x => x.Reviews)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<ProductReview>()
            .HasOne(x => x.Order)
            .WithMany()
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<ProductReview>()
            .HasOne(x => x.OrderItem)
            .WithMany()
            .HasForeignKey(x => x.OrderItemId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
