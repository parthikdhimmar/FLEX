using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/order-requests")]
[Authorize]
[UserScope]
public class OrderRequestsController(ApplicationDbContext db) : ControllerBase
{
    private static readonly string[] ReturnStatuses = TrackingService.ReturnStatuses;
    private static readonly string[] CancellationStatuses = TrackingService.CancellationStatuses;

    [HttpPost("cancel")]
    public async Task<IActionResult> Cancel(CancelOrderRequest r)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var order = await db.Orders.Include(x => x.StatusHistory).FirstOrDefaultAsync(x => x.Id == r.OrderId); if (order is null) return NotFound(new { message = "Order not found." });
        if (order.UserId != userId.Value) return Forbid();
        if (order.Status is "Cancelled" or "Returned" or "Delivered") return BadRequest(new { message = "This order can no longer be cancelled." });
        if (!TrackingService.IsCancellationWindowOpen(order.OrderDate, DateTime.UtcNow)) return BadRequest(new { message = "Cancellation is available on the purchase date and the following two calendar days." });
        if (await db.OrderRequests.AnyAsync(x => x.OrderId == order.Id && x.RequestType == "Cancellation" && x.Status != "Rejected" && x.Status != "Refund Completed"))
            return Conflict(new { message = "A cancellation request is already open for this order." });
        var now = DateTime.UtcNow;
        var request = new OrderRequest
        {
            RequestNumber = $"CAN-{now:yyyyMMddHHmmss}",
            UserId = userId.Value,
            OrderId = r.OrderId,
            RequestType = "Cancellation",
            Reason = r.Reason,
            Message = r.Message,
            RefundMethod = r.RefundMethod,
            RefundAmount = order.TotalAmount,
            Status = "Requested",
            RequestDate = now,
            UpdatedDate = now,
            StatusHistory =
            [
                new OrderRequestStatusHistory { Status = "Requested", StatusDate = now, ActorRole = "Customer" }
            ]
        };
        db.OrderRequests.Add(request); await db.SaveChangesAsync(); return Ok(new { request.Id, request.RequestNumber, request.Status, request.RequestDate });
    }

    [HttpPost("return")]
    public async Task<IActionResult> Return(ReturnOrderRequest r)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var order = await db.Orders.Include(x => x.Items).Include(x => x.StatusHistory).FirstOrDefaultAsync(x => x.Id == r.OrderId); if (order is null) return NotFound(new { message = "Order not found." });
        if (order.UserId != userId.Value) return Forbid();
        if (TrackingService.AdvanceOrder(order, DateTime.UtcNow)) await db.SaveChangesAsync();
        if (order.Status is "Cancelled" or "Returned" || TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(x => (x.Status, x.StatusDate))) != "Delivered") return BadRequest(new { message = "Return is available after delivery." });
        if (await db.OrderRequests.AnyAsync(x => x.OrderId == order.Id && x.ProductId == r.ProductId && x.RequestType == "Return" && x.Status != "Rejected" && x.Status != "Refund Completed"))
            return Conflict(new { message = "A return request is already open for this product." });
        var deliveredDate = order.StatusHistory
            .Where(x => x.Status.Equals("Delivered", StringComparison.OrdinalIgnoreCase))
            .OrderBy(x => x.StatusDate)
            .Select(x => x.StatusDate)
            .FirstOrDefault();
        if (deliveredDate == default) deliveredDate = TrackingService.GetDeliveredDate(order.OrderDate);
        if (DateTime.UtcNow.Date > deliveredDate.AddDays(30)) return BadRequest(new { message = "Return window closed. Returns are allowed within 30 days of delivery." });
        var item = order.Items.FirstOrDefault(x => x.ProductId == r.ProductId); if (item is null) return BadRequest(new { message = "Product is not part of this order." });
        var now = DateTime.UtcNow;
        var request = new OrderRequest
        {
            RequestNumber = $"RET-{now:yyyyMMddHHmmss}",
            UserId = userId.Value,
            OrderId = r.OrderId,
            ProductId = r.ProductId,
            RequestType = "Return",
            Reason = r.Reason,
            ItemCondition = r.ItemCondition,
            Message = r.Message,
            RefundMethod = r.RefundMethod,
            RefundAmount = item.UnitPrice * item.Quantity,
            Status = "Requested",
            ImageUrls = string.Join(',', r.ImageUrls ?? Array.Empty<string>()),
            RequestDate = now,
            UpdatedDate = now,
            StatusHistory =
            [
                new OrderRequestStatusHistory { Status = "Requested", StatusDate = now, ActorRole = "Customer" }
            ]
        };
        db.OrderRequests.Add(request);
        await db.SaveChangesAsync();
        return Ok(new { request.Id, request.RequestNumber, request.Status, request.RequestDate });
    }

    [HttpGet("user/{userId:int}")]
    public async Task<IActionResult> GetForUser(int userId)
    {
        var requests = await db.OrderRequests
            .Include(x => x.StatusHistory)
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.RequestDate)
            .ToListAsync();
        var trackingChanged = false;
        foreach (var request in requests) trackingChanged |= TrackingService.AdvanceServiceRequest(request, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();
        return Ok(requests);
    }

    [HttpPut("{id:int}/status")]
    public IActionResult UpdateStatus(int id, [FromBody] Dictionary<string, string> body)
    {
        return Forbid();
    }

}
