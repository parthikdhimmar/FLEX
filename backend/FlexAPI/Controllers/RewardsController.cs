using System.Security.Claims;
using FlexAPI.Data;
using FlexAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/rewards")]
[Authorize]
public class RewardsController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Mine()
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        var rewards = await db.UserRewards
            .Include(x => x.Order)
            .Where(x => x.UserId == userId.Value)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync();

        var changed = rewards.Any(ExpireIfNeeded);
        if (changed) await db.SaveChangesAsync();

        return Ok(rewards.Select(ToCustomerReward));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var reward = await FindForUser(id);
        if (reward is null) return NotFound(new { message = "Reward not found." });

        if (ExpireIfNeeded(reward)) await db.SaveChangesAsync();
        return Ok(ToCustomerReward(reward));
    }

    [HttpPost("{id:int}/reveal")]
    public async Task<IActionResult> Reveal(int id)
    {
        var reward = await FindForUser(id);
        if (reward is null) return NotFound(new { message = "Reward not found." });

        var now = DateTime.UtcNow;
        if (ExpireIfNeeded(reward, now))
        {
            await db.SaveChangesAsync();
            return Conflict(new { message = "This reward has expired.", reward = ToCustomerReward(reward) });
        }

        if (reward.Status == "Available")
        {
            reward.Status = "Revealed";
            reward.RevealedAt = now;
            if (reward.RewardType != "NoWin")
                reward.ExpiresAt = now.AddDays(30);
            await db.SaveChangesAsync();
        }

        return Ok(ToCustomerReward(reward));
    }

    [HttpPost("{id:int}/claim")]
    public async Task<IActionResult> Claim(int id)
    {
        var userId = GetCurrentUserId();
        if (userId is null) return Unauthorized();

        await using var transaction = await db.Database.BeginTransactionAsync();
        var reward = await db.UserRewards
            .Include(x => x.Order)
            .Include(x => x.User)
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);

        if (reward is null) return NotFound(new { message = "Reward not found." });
        if (ExpireIfNeeded(reward))
        {
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
            return Conflict(new { message = "This reward has expired.", reward = ToCustomerReward(reward) });
        }

        if (reward.Status == "Available")
            return Conflict(new { message = "Scratch the card before claiming the reward." });

        if (reward.Status is "Claimed" or "Redeemed")
            return Ok(ToCustomerReward(reward));

        if (reward.Status != "Revealed" || reward.RewardType == "NoWin")
            return Conflict(new { message = "This reward cannot be claimed." });

        if (reward.RewardType == "FlexPoints" && reward.Points is > 0 && reward.User is not null)
        {
            reward.User.FlexPoints += reward.Points.Value;
        }

        reward.Status = "Claimed";
        reward.ClaimedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(ToCustomerReward(reward));
    }

    private async Task<UserReward?> FindForUser(int id)
    {
        var userId = GetCurrentUserId();
        return userId is null
            ? null
            : await db.UserRewards
                .Include(x => x.Order)
                .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);
    }

    private bool ExpireIfNeeded(UserReward reward) => ExpireIfNeeded(reward, DateTime.UtcNow);

    private static bool ExpireIfNeeded(UserReward reward, DateTime now)
    {
        if (reward.Status is "Claimed" or "Redeemed" or "Expired") return false;

        // Unrevealed cards and non-winning cards do not have a customer-facing expiry.
        if (reward.Status == "Available" || reward.RewardType == "NoWin") return false;

        var orderClosed = reward.Order?.Status is "Cancelled" or "Returned";
        if (now >= reward.ExpiresAt || orderClosed)
        {
            reward.Status = "Expired";
            return true;
        }

        return false;
    }

    private static object ToCustomerReward(UserReward reward)
    {
        var isDiscontinuedShippingReward = reward.RewardType == "FreeShipping";
        var customerStatus = isDiscontinuedShippingReward ? "Expired" : reward.Status;

        return new
        {
        reward.Id,
        reward.OrderId,
        orderNumber = reward.Order?.OrderNumber ?? "-",
        Status = customerStatus,
        title = customerStatus is "Revealed" or "Claimed" or "Redeemed"
            ? reward.RewardTitle
            : customerStatus == "Expired" ? "Reward unavailable" : "Scratch to reveal",
        message = customerStatus is "Revealed" or "Claimed" or "Redeemed"
            ? reward.RewardMessage
            : customerStatus == "Expired" ? "This reward is no longer available." : "A FLEX reward is waiting for you.",
        details = customerStatus is "Revealed" or "Claimed" or "Redeemed"
            ? reward.RewardDetails
            : customerStatus == "Expired" ? "Place another order to receive a new FLEX reward." : "Scratch the card to reveal your reward.",
        imageKey = customerStatus is "Revealed" or "Claimed" or "Redeemed" ? reward.ImageKey : "flex-reward",
        rewardType = customerStatus is "Revealed" or "Claimed" or "Redeemed" ? reward.RewardType : null,
        reward.MinimumOrderAmount,
        reward.DiscountAmount,
        reward.DiscountPercent,
        reward.MaximumDiscountAmount,
        reward.Points,
        couponCode = customerStatus is "Claimed" or "Redeemed" ? reward.CouponCode : null,
        reward.CreatedAt,
        reward.RevealedAt,
        reward.ClaimedAt,
        reward.RedeemedOrderId,
        reward.RedeemedAt,
        expiresAt = customerStatus == "Available" || reward.RewardType == "NoWin"
            ? (DateTime?)null
            : reward.ExpiresAt,
        canReveal = customerStatus == "Available",
        canClaim = customerStatus == "Revealed" && reward.RewardType != "NoWin"
        };
    }

    private int? GetCurrentUserId() =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            ? userId
            : null;
}
