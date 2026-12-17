using System.Security.Cryptography;
using FlexAPI.Models;

namespace FlexAPI.Services;

public static class RewardCatalog
{
    private const string Rupee = "\u20B9";

    public static UserReward Create(int userId, int orderId, DateTime createdAt)
    {
        var definition = Draw();
        return new UserReward
        {
            UserId = userId,
            OrderId = orderId,
            RewardType = definition.Type,
            RewardTitle = definition.Title,
            RewardMessage = definition.Message,
            RewardDetails = definition.Details,
            ImageKey = definition.ImageKey,
            MinimumOrderAmount = definition.MinimumOrderAmount,
            DiscountAmount = definition.DiscountAmount,
            DiscountPercent = definition.DiscountPercent,
            MaximumDiscountAmount = definition.MaximumDiscountAmount,
            Points = definition.Points,
            CouponCode = definition.UsesCoupon ? CreateCouponCode(definition.CodePrefix) : null,
            Status = "Available",
            CreatedAt = createdAt,
            // Available cards remain valid until the customer reveals them.
            ExpiresAt = DateTime.MaxValue
        };
    }

    private static RewardDefinition Draw()
    {
        var roll = RandomNumberGenerator.GetInt32(100);
        return roll switch
        {
            < 70 => new("NoWin", "Better luck next time", "No reward this time. Thank you for shopping with FLEX.", "Come back for the next FLEX surprise.", "better-luck", null, null, null, null, null, false, ""),
            < 80 => new("Percent5", "5% off", "You won 5% off your next order.", string.Concat("Minimum order ", Rupee, "1,499 - Maximum saving ", Rupee, "150"), "five-off", 1499, null, 5, 150, null, true, "FIVE"),
            < 88 => new("Amount50", string.Concat(Rupee, "50 off"), string.Concat("You won ", Rupee, "50 off your next order."), string.Concat("Minimum order ", Rupee, "999 - Valid for 30 days"), "fifty-off", 999, 50, null, null, null, true, "FIFTY"),
            < 93 => new("Amount50", string.Concat(Rupee, "50 off"), string.Concat("You won ", Rupee, "50 off your next order."), string.Concat("Minimum order ", Rupee, "999 - Valid for 30 days"), "fifty-off", 999, 50, null, null, null, true, "FIFTY"),
            < 95 => new("Amount100", string.Concat(Rupee, "100 off"), string.Concat("You won ", Rupee, "100 off your next order."), string.Concat("Minimum order ", Rupee, "999 - Valid for 30 days"), "hundred-off", 999, 100, null, null, null, true, "HUNDRED"),
            < 97 => new("Percent10", "10% off", "You won 10% off your next order.", string.Concat("Minimum order ", Rupee, "1,499 - Maximum saving ", Rupee, "150"), "ten-off", 1499, null, 10, 150, null, true, "TEN"),
            < 98 => new("FlexPoints", "100 FLEX points", "You won 100 FLEX points.", "Points added to your FLEX account after claiming.", "flex-points", null, null, null, null, 100, false, ""),
            < 99 => new("GiftPackaging", "Free gift packaging", "Free gift packaging on your next order.", "Gift packaging benefit available on your next order.", "gift-packaging", null, null, null, null, null, false, ""),
            _ => new("EarlyAccess", "Early access", "You received early access to the next collection.", "Early access benefit saved to your FLEX account.", "early-access", null, null, null, null, null, false, "")
        };
    }

    private static string CreateCouponCode(string prefix) =>
        $"FLEX-{prefix}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

    private sealed record RewardDefinition(
        string Type,
        string Title,
        string Message,
        string Details,
        string ImageKey,
        decimal? MinimumOrderAmount,
        decimal? DiscountAmount,
        decimal? DiscountPercent,
        decimal? MaximumDiscountAmount,
        int? Points,
        bool UsesCoupon,
        string CodePrefix);
}
