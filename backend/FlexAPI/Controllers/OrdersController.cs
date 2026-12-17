using FlexAPI.Data;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Authorize]
[UserScope]
public class OrdersController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet("api/users/{userId:int}/orders")]
    public async Task<IActionResult> GetUserOrders(int userId)
    {
        var orders = await db.Orders
            .Where(x => x.UserId == userId)
            .Include(x => x.Items)
            .Include(x => x.StatusHistory)
            .Include(x => x.Reward)
            .AsSplitQuery()
            .OrderByDescending(x => x.OrderDate)
            .ToListAsync();

        var trackingChanged = false;
        foreach (var order in orders) trackingChanged |= TrackingService.AdvanceOrder(order, DateTime.UtcNow);
        if (trackingChanged) await db.SaveChangesAsync();

        var openCancellationOrderIds = await db.OrderRequests
            .Where(request => orders.Select(order => order.Id).Contains(request.OrderId)
                && request.RequestType == "Cancellation"
                && request.Status != "Rejected"
                && request.Status != "Refund Completed")
            .Select(request => request.OrderId)
            .ToListAsync();
        var openCancellationOrderIdSet = openCancellationOrderIds.ToHashSet();
        var requestStates = await db.OrderRequests
            .Where(request => orders.Select(order => order.Id).Contains(request.OrderId))
            .OrderByDescending(request => request.RequestDate)
            .Select(request => new { request.OrderId, request.RequestType, request.Status })
            .ToListAsync();
        var latestCancellationStates = requestStates
            .Where(request => request.RequestType == "Cancellation")
            .GroupBy(request => request.OrderId)
            .ToDictionary(group => group.Key, group => group.First().Status);
        var latestReturnStates = requestStates
            .Where(request => request.RequestType == "Return")
            .GroupBy(request => request.OrderId)
            .ToDictionary(group => group.Key, group => group.First().Status);

        return Ok(orders.Select(order => ApiMapper.Order(
            order,
            !openCancellationOrderIdSet.Contains(order.Id)
                && TrackingService.IsCancellationWindowOpen(order.OrderDate, DateTime.UtcNow)
                && order.Status is not ("Cancelled" or "Returned" or "Delivered"),
            latestCancellationStates.GetValueOrDefault(order.Id),
            latestReturnStates.GetValueOrDefault(order.Id))));
    }

    [HttpDelete("api/users/{userId:int}/orders/{id:int}")]
    public async Task<IActionResult> DeleteForUser(int userId, int id)
    {
        var order = await db.Orders.FirstOrDefaultAsync(x => x.Id == id);
        if (order is null)
        {
            return NotFound(new { message = "Order not found." });
        }

        if (order.UserId != userId)
        {
            return Forbid();
        }

        if (order.Status is not ("Cancelled" or "Returned"))
        {
            return Conflict(new { message = "Only cancelled or returned orders can be deleted. Active order history is kept safe." });
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var requestRows = await db.OrderRequests
            .Where(x => x.OrderId == id)
            .ToListAsync();
        var requestIds = requestRows.Select(x => x.Id).ToList();

        if (requestIds.Count > 0)
        {
            var requestHistory = await db.OrderRequestStatusHistory
                .Where(x => requestIds.Contains(x.OrderRequestId))
                .ToListAsync();
            db.OrderRequestStatusHistory.RemoveRange(requestHistory);
            db.OrderRequests.RemoveRange(requestRows);
        }

        var orderItemIds = await db.OrderItems
            .Where(x => x.OrderId == id)
            .Select(x => x.Id)
            .ToListAsync();
        var reviews = await db.ProductReviews
            .Where(x => x.OrderId == id || (x.OrderItemId.HasValue && orderItemIds.Contains(x.OrderItemId.Value)))
            .ToListAsync();
        foreach (var review in reviews)
        {
            review.OrderId = null;
            review.OrderItemId = null;
        }

        var orderStatusHistory = await db.OrderStatusHistory
            .Where(x => x.OrderId == id)
            .ToListAsync();
        db.OrderStatusHistory.RemoveRange(orderStatusHistory);

        var orderItems = await db.OrderItems
            .Where(x => x.OrderId == id)
            .ToListAsync();
        db.OrderItems.RemoveRange(orderItems);
        db.Orders.Remove(order);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        return NoContent();
    }

    [HttpGet("api/orders/{id:int}")]
    public async Task<IActionResult> GetOne(int id)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var order = await db.Orders
            .Include(x => x.Items)
            .Include(x => x.StatusHistory)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);

        if (order is not null && TrackingService.AdvanceOrder(order, DateTime.UtcNow)) await db.SaveChangesAsync();
        var hasOpenCancellationRequest = order is not null && await db.OrderRequests.AnyAsync(request =>
            request.OrderId == order.Id
            && request.RequestType == "Cancellation"
            && request.Status != "Rejected"
            && request.Status != "Refund Completed");
        return order is null
            ? NotFound(new { message = "Order not found." })
            : Ok(ApiMapper.Order(
                order,
                !hasOpenCancellationRequest
                && TrackingService.IsCancellationWindowOpen(order.OrderDate, DateTime.UtcNow)
                && order.Status is not ("Cancelled" or "Returned" or "Delivered")));
    }

    [HttpGet("api/orders/{id:int}/tracking")]
    public async Task<IActionResult> GetTracking(int id)
    {
        var userId = IdentityAuthorization.CurrentUserId(User);
        if (userId is null) return Unauthorized();
        var order = await db.Orders
            .Include(x => x.Items)
            .Include(x => x.StatusHistory)
            .FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId.Value);

        if (order is null)
        {
            return NotFound(new { message = "Order not found." });
        }

        var serviceRequest = await db.OrderRequests
            .Include(x => x.StatusHistory)
            .Where(x => x.OrderId == order.Id)
            .OrderByDescending(x => x.RequestDate)
            .FirstOrDefaultAsync();

        var trackingChanged = TrackingService.AdvanceOrder(order, DateTime.UtcNow);
        if (serviceRequest is not null)
        {
            trackingChanged |= TrackingService.AdvanceServiceRequest(serviceRequest, DateTime.UtcNow);
            await ApplyRequestOrderState(serviceRequest, order);
        }
        if (trackingChanged) await db.SaveChangesAsync();

        var currentStatus = TrackingService.GetTrackingStatus(order.OrderDate, order.Status, order.StatusHistory.Select(x => (x.Status, x.StatusDate)));
        var currentStatusDay = TrackingService.GetCurrentStatusDay(order.OrderDate, order.Status, order.StatusHistory.Select(x => (x.Status, x.StatusDate)));
        var deliveryTimelineStatus = currentStatus switch
        {
            "Returned" => "Delivered",
            "Cancelled" => "Processing",
            _ => currentStatus
        };
        var deliveryTimeline = TrackingService.GetTimeline(
            order.OrderDate,
            deliveryTimelineStatus,
            order.StatusHistory.Select(x => (x.Status, x.StatusDate)));

        return Ok(new
        {
            order.Id,
            order.OrderNumber,
            order.OrderDate,
            order.PaymentMethod,
            order.Subtotal,
            order.DiscountAmount,
            order.Shipping,
            order.Tax,
            order.TotalAmount,
            order.ShippingAddress,
            order.EstimatedDelivery,
            EstimatedDeliveryDate = order.EstimatedDelivery == default ? (DateTime?)null : order.EstimatedDelivery,
            order.CourierPartner,
            order.TrackingId,
            CurrentStatus = currentStatus,
            CurrentStatusDay = currentStatusDay,
            CurrentStep = currentStatusDay,
            Timeline = deliveryTimeline,
            DeliveryTimeline = deliveryTimeline,
            ServiceRequest = serviceRequest is null ? null : new
            {
                serviceRequest.RequestNumber,
                serviceRequest.RequestType,
                serviceRequest.Status,
                serviceRequest.RefundAmount,
                serviceRequest.RefundMethod,
                serviceRequest.RefundReference,
                serviceRequest.RefundProcessedDate,
                serviceRequest.RefundCompletedDate,
                serviceRequest.AdminNote,
                serviceRequest.RequestDate,
                serviceRequest.UpdatedDate,
                StatusHistory = serviceRequest.StatusHistory.OrderBy(x => x.StatusDate).Select(x => new
                {
                    x.Status,
                    x.StatusDate,
                    x.ActorRole,
                    x.Note
                }),
                StatusTimeline = TrackingService.GetRequestTimeline(serviceRequest)
            },
            Items = order.Items.Select(i => new
            {
                i.ProductId,
                i.ProductName,
                i.ImageUrl,
                i.Quantity,
                i.UnitPrice,
                LineTotal = i.UnitPrice * i.Quantity
            })
        });
    }

    private async Task ApplyRequestOrderState(OrderRequest request, Order order)
    {
        if (request.RequestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase) && request.Status == "Confirmed" && order.Status != "Cancelled")
        {
            order.Status = "Cancelled";
            order.StatusHistory.Add(new OrderStatusHistory { OrderId = order.Id, Status = order.Status, StatusDate = request.UpdatedDate });
        }

        if (request.RequestType.Equals("Return", StringComparison.OrdinalIgnoreCase) && request.Status == "Item Received" && order.Status != "Returned")
        {
            order.Status = "Returned";
            order.StatusHistory.Add(new OrderStatusHistory { OrderId = order.Id, Status = order.Status, StatusDate = request.UpdatedDate });
            if (request.ProductId.HasValue)
            {
                var reviews = await db.ProductReviews
                    .Where(review => review.OrderId == order.Id && review.ProductId == request.ProductId.Value)
                    .ToListAsync();
                foreach (var review in reviews) review.IsActive = false;
            }
        }
    }
}
