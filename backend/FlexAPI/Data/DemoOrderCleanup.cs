using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Data;

public static class DemoOrderCleanup
{
    // Remove demo rows created by the temporary order-action preview.
    public static async Task RemoveAsync(ApplicationDbContext db)
    {
        var demoOrders = await db.Orders
            .Where(x => x.OrderNumber.StartsWith("FX-DEMO-CANCEL-")
                || x.OrderNumber.StartsWith("FX-DEMO-RETURN-")
                || x.OrderNumber.StartsWith("FX-DEMO-RET-"))
            .ToListAsync();

        if (demoOrders.Count == 0)
        {
            return;
        }

        var orderIds = demoOrders.Select(x => x.Id).ToArray();
        var requestRows = await db.OrderRequests
            .Where(x => orderIds.Contains(x.OrderId))
            .ToListAsync();
        var requestIds = requestRows.Select(x => x.Id).ToArray();
        var historyRows = await db.OrderRequestStatusHistory
            .Where(x => requestIds.Contains(x.OrderRequestId))
            .ToListAsync();
        var itemRows = await db.OrderItems
            .Where(x => orderIds.Contains(x.OrderId))
            .ToListAsync();

        db.OrderRequestStatusHistory.RemoveRange(historyRows);
        db.OrderRequests.RemoveRange(requestRows);
        db.OrderItems.RemoveRange(itemRows);
        db.Orders.RemoveRange(demoOrders);
        await db.SaveChangesAsync();
    }
}
