using FlexAPI.Models;

namespace FlexAPI.Services;

public static class TrackingService
{
    private const string BusinessTimeZoneId = "Asia/Kolkata";

    public static readonly string[] SellerOrderStatuses = ["Processing", "Packed", "Shipped"];

    public static readonly string[] ReturnStatuses =
    [
        "Requested", "Approved", "Pickup Scheduled", "In Transit", "Item Received",
        "Refund Processing", "Refund Completed", "Rejected"
    ];

    public static readonly string[] CancellationStatuses =
    ["Requested", "Confirmed", "Refund Processing", "Refund Completed", "Rejected"];

    // Customer orders move one step every 24 hours from the order timestamp.
    // Service requests use the same daily cadence for predictable demo tracking.
    public static readonly TimeSpan ServiceRequestStepDelay = TimeSpan.FromDays(1);

    private static readonly (int DayNumber, string Status)[] OrderSteps =
    [
        (0, "Processing"),
        (1, "Packed"),
        (2, "Shipped"),
        (3, "In Transit"),
        (4, "Out for Delivery"),
        (5, "Delivered")
    ];

    public static string GetTrackingStatus(DateTime orderDate, string orderStatus = "") =>
        GetTrackingStatus(orderDate, orderStatus, []);

    public static string GetTrackingStatus(
        DateTime orderDate,
        string orderStatus,
        IEnumerable<(string Status, DateTime StatusDate)> history)
    {
        var current = NormalizeOrderStatus(orderStatus);
        if (!IsOrderLifecycleStatus(current)) return current;

        var historyRows = (history ?? []).ToArray();
        var scheduledStep = GetScheduledStep(orderDate, DateTime.UtcNow);
        // Older builds advanced every stage within minutes. Treat those rows as
        // legacy data and let the date-based schedule repair the visible state.
        if (HasPrematureHistory(orderDate, historyRows))
            return OrderSteps[scheduledStep].Status;

        var persistedStep = Math.Max(GetStep(current), GetHistoryStep(historyRows));
        return OrderSteps[Math.Max(scheduledStep, persistedStep)].Status;
    }

    public static int GetCurrentStatusDay(DateTime orderDate, string orderStatus = "") =>
        GetStep(GetTrackingStatus(orderDate, orderStatus));

    public static int GetCurrentStatusDay(
        DateTime orderDate,
        string orderStatus,
        IEnumerable<(string Status, DateTime StatusDate)> history) =>
        GetStep(GetTrackingStatus(orderDate, orderStatus, history));

    public static DateTime GetDeliveredDate(DateTime orderDate) => AsUtc(orderDate).AddDays(5);

    public static bool IsCancellationWindowOpen(DateTime orderDate, DateTime now) =>
        GetBusinessDate(now) >= GetBusinessDate(orderDate)
        && GetBusinessDate(now) <= GetBusinessDate(orderDate).AddDays(2);

    public static object[] GetTimeline(DateTime orderDate, string orderStatus = "") =>
        GetTimeline(orderDate, orderStatus, []);

    public static object[] GetTimeline(
        DateTime orderDate,
        string orderStatus,
        IEnumerable<(string Status, DateTime StatusDate)> history)
    {
        var normalizedOrderDate = AsUtc(orderDate);
        var actualDates = CanonicalStatusDates(history);
        var currentStatus = GetTimelineStatus(GetTrackingStatus(orderDate, orderStatus, history));
        var currentStep = GetStep(currentStatus);

        return OrderSteps.Select(step =>
        {
            actualDates.TryGetValue(step.Status, out var actualDate);
            var estimatedDate = normalizedOrderDate.AddDays(step.DayNumber);
            var isCompleted = currentStep >= step.DayNumber;
            var hasActualDate = isCompleted && actualDate != default;

            return new
            {
                step.DayNumber,
                Title = step.DayNumber == 0 ? "Order Confirmed" : step.Status,
                step.Status,
                StatusDate = hasActualDate ? estimatedDate : (DateTime?)null,
                EstimatedDate = estimatedDate,
                IsEstimated = !hasActualDate,
                IsCompleted = isCompleted,
                IsCurrent = currentStatus.Equals(step.Status, StringComparison.OrdinalIgnoreCase)
            };
        }).Cast<object>().ToArray();
    }

    // Admin history contains only completed events, with one row per status.
    // This keeps legacy duplicate rows from appearing in the console.
    public static object[] GetStatusHistory(
        DateTime orderDate,
        string orderStatus,
        IEnumerable<(string Status, DateTime StatusDate)> history)
    {
        var normalizedOrderDate = AsUtc(orderDate);
        var actualDates = CanonicalStatusDates(history);
        var currentStatus = GetTrackingStatus(orderDate, orderStatus, history);
        var timelineStatus = GetTimelineStatus(currentStatus);
        var currentStep = GetStep(timelineStatus);
        var result = OrderSteps
            .Where(step => step.DayNumber <= currentStep)
            .Select(step =>
            {
                actualDates.TryGetValue(step.Status, out var actualDate);
                var statusDate = normalizedOrderDate.AddDays(step.DayNumber);

                return new
                {
                    step.DayNumber,
                    Title = step.Status,
                    step.Status,
                    StatusDate = statusDate,
                    EstimatedDate = normalizedOrderDate.AddDays(step.DayNumber),
                    IsEstimated = false,
                    IsCompleted = true,
                    IsCurrent = timelineStatus.Equals(step.Status, StringComparison.OrdinalIgnoreCase)
                };
            })
            .Cast<object>()
            .ToList();

        foreach (var terminalStatus in new[] { "Cancelled", "Returned" })
        {
            if (!actualDates.TryGetValue(terminalStatus, out var statusDate)) continue;
            result.Add(new
            {
                DayNumber = currentStep + 1,
                Title = terminalStatus,
                Status = terminalStatus,
                StatusDate = statusDate,
                EstimatedDate = statusDate,
                IsEstimated = false,
                IsCompleted = true,
                IsCurrent = currentStatus.Equals(terminalStatus, StringComparison.OrdinalIgnoreCase)
            });
        }

        return result.ToArray();
    }

    public static bool AdvanceOrder(Order order, DateTime now)
    {
        var current = NormalizeOrderStatus(order.Status);
        if (!IsOrderLifecycleStatus(current)) return false;

        var changed = false;
        var scheduledStep = GetScheduledStep(order.OrderDate, now);
        var historyRows = order.StatusHistory.Select(x => (x.Status, x.StatusDate)).ToArray();
        var legacyTimeline = HasPrematureHistory(order.OrderDate, historyRows);
        var currentStep = legacyTimeline ? scheduledStep : GetStep(current);
        var historyStep = legacyTimeline ? 0 : GetHistoryStep(historyRows);
        var targetStep = legacyTimeline
            ? scheduledStep
            : Math.Max(Math.Max(currentStep, scheduledStep), historyStep);
        changed |= NormalizeLifecycleHistory(order, targetStep);
        var existingDates = CanonicalStatusDates(order.StatusHistory.Select(x => (x.Status, x.StatusDate)));

        // For repaired legacy rows, revisit all stages up to today's scheduled
        // stage so an old Delivered value can be reset to the correct status.
        var firstStep = legacyTimeline ? 1 : currentStep + 1;
        for (var step = firstStep; step <= targetStep; step++)
        {
            var nextStatus = OrderSteps[step].Status;
            var transitionDate = AsUtc(order.OrderDate).AddDays(step);

            if (!existingDates.ContainsKey(nextStatus))
            {
                order.StatusHistory.Add(new OrderStatusHistory
                {
                    OrderId = order.Id,
                    Status = nextStatus,
                    StatusDate = transitionDate
                });
                existingDates[nextStatus] = transitionDate;
                changed = true;
            }

            if (!order.Status.Equals(nextStatus, StringComparison.OrdinalIgnoreCase))
            {
                order.Status = nextStatus;
                changed = true;
            }
        }

        var scheduledStatus = OrderSteps[targetStep].Status;
        if (!order.Status.Equals(scheduledStatus, StringComparison.OrdinalIgnoreCase))
        {
            order.Status = scheduledStatus;
            changed = true;
        }

        var expectedDelivery = GetDeliveredDate(order.OrderDate);
        if (order.EstimatedDelivery != expectedDelivery)
        {
            order.EstimatedDelivery = expectedDelivery;
            changed = true;
        }

        return changed;
    }

    public static string GetSellerOrderStatus(Order order)
    {
        var latestSellerStatus = order.StatusHistory
            .Where(history => SellerOrderStatuses.Contains(history.Status, StringComparer.OrdinalIgnoreCase))
            .OrderByDescending(history => history.StatusDate)
            .Select(history => SellerOrderStatuses.First(status => status.Equals(history.Status, StringComparison.OrdinalIgnoreCase)))
            .FirstOrDefault();

        return latestSellerStatus
            ?? SellerOrderStatuses.FirstOrDefault(status => status.Equals(order.Status, StringComparison.OrdinalIgnoreCase))
            ?? "Processing";
    }

    public static bool CanSellerSetOrderStatus(Order order, string nextStatus)
    {
        var normalized = SellerOrderStatuses.FirstOrDefault(status => status.Equals(nextStatus, StringComparison.OrdinalIgnoreCase));
        if (normalized is null) return false;

        var current = NormalizeOrderStatus(order.Status);
        var sellerStatus = GetSellerOrderStatus(order);
        if (normalized.Equals(sellerStatus, StringComparison.OrdinalIgnoreCase)) return true;
        if (IsAutomaticOrderStatus(current) || current is "Delivered" or "Cancelled" or "Returned") return false;

        return GetStep(normalized) > GetStep(current);
    }

    public static bool AdvanceServiceRequest(OrderRequest request, DateTime now)
    {
        // Service-request stages represent real business actions. Reading a page
        // must never approve a request, schedule a pickup, receive a parcel, or
        // issue a refund. The seller/admin action endpoints append the history
        // row and update the status explicitly.
        return false;
    }

    public static bool CanSellerSetRequestStatus(string requestType, string current, string next)
    {
        if (current.Equals(next, StringComparison.OrdinalIgnoreCase)) return true;
        if (current.Equals("Rejected", StringComparison.OrdinalIgnoreCase)) return false;
        if (current is "Refund Processing" or "Refund Completed") return false;

        if (requestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase))
            return current.Equals("Requested", StringComparison.OrdinalIgnoreCase) && next is "Confirmed" or "Rejected";

        return (current.Equals("Requested", StringComparison.OrdinalIgnoreCase) && next is "Approved" or "Rejected")
            || (current.Equals("Approved", StringComparison.OrdinalIgnoreCase) && next == "Pickup Scheduled")
            || (current.Equals("Pickup Scheduled", StringComparison.OrdinalIgnoreCase) && next == "In Transit")
            || (current.Equals("In Transit", StringComparison.OrdinalIgnoreCase) && next == "Item Received");
    }

    public static bool CanSellerInitiateRefund(OrderRequest request) =>
        request.Status.Equals("Confirmed", StringComparison.OrdinalIgnoreCase)
        || request.Status.Equals("Item Received", StringComparison.OrdinalIgnoreCase);

    public static object[] GetRequestTimeline(OrderRequest request)
    {
        var flow = GetRequestFlow(request.RequestType).ToList();
        if (request.Status.Equals("Rejected", StringComparison.OrdinalIgnoreCase)) flow.Add("Rejected");
        var actualDates = request.StatusHistory
            .GroupBy(history => history.Status, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(group => group.Key, group => group.Min(history => history.StatusDate), StringComparer.OrdinalIgnoreCase);
        actualDates.TryAdd("Requested", request.RequestDate);

        return flow.Select((status, index) =>
        {
            actualDates.TryGetValue(status, out var statusDate);
            return new
            {
                Status = status,
                StatusDate = statusDate == default ? (DateTime?)null : statusDate,
                EstimatedDate = request.RequestDate.Add(ServiceRequestStepDelay * index),
                IsCompleted = statusDate != default,
                IsCurrent = status.Equals(request.Status, StringComparison.OrdinalIgnoreCase)
            };
        }).Cast<object>().ToArray();
    }

    public static int GetStep(string status) => NormalizeOrderStatus(status) switch
    {
        "Order Confirmed" or "Processing" => 0,
        "Packed" => 1,
        "Shipped" => 2,
        "In Transit" => 3,
        "Out for Delivery" => 4,
        "Delivered" or "Returned" => 5,
        _ => 0
    };

    private static string[] GetRequestFlow(string requestType) =>
        requestType.Equals("Cancellation", StringComparison.OrdinalIgnoreCase)
            ? ["Requested", "Confirmed", "Refund Processing", "Refund Completed"]
            : ["Requested", "Approved", "Pickup Scheduled", "In Transit", "Item Received", "Refund Processing", "Refund Completed"];

    private static bool IsAutomaticOrderStatus(string status) =>
        status is "Processing" or "Packed" or "Shipped" or "In Transit" or "Out for Delivery";

    private static bool IsOrderLifecycleStatus(string status) =>
        IsAutomaticOrderStatus(status) || status.Equals("Delivered", StringComparison.OrdinalIgnoreCase);

    private static int GetHistoryStep(IEnumerable<(string Status, DateTime StatusDate)>? history) =>
        (history ?? [])
            .Select(item => GetStep(CanonicalTimelineStatus(item.Status)))
            .DefaultIfEmpty(0)
            .Max();

    private static bool NormalizeLifecycleHistory(Order order, int maxStep)
    {
        var changed = false;
        foreach (var history in order.StatusHistory)
        {
            var status = CanonicalTimelineStatus(history.Status);
            var stepIndex = Array.FindIndex(OrderSteps, item => item.Status.Equals(status, StringComparison.OrdinalIgnoreCase));
            if (stepIndex < 0 || stepIndex > maxStep) continue;

            var canonicalDate = AsUtc(order.OrderDate).AddDays(stepIndex);
            if (history.StatusDate == canonicalDate) continue;

            history.StatusDate = canonicalDate;
            changed = true;
        }

        return changed;
    }

    private static bool HasPrematureHistory(
        DateTime orderDate,
        IEnumerable<(string Status, DateTime StatusDate)>? history)
    {
        var normalizedOrderDate = AsUtc(orderDate);
        return (history ?? [])
            .Any(item =>
            {
                var status = CanonicalTimelineStatus(item.Status);
                var stepIndex = Array.FindIndex(OrderSteps, step =>
                    step.Status.Equals(status, StringComparison.OrdinalIgnoreCase));

                if (stepIndex <= 0) return false;
                return AsUtc(item.StatusDate) < normalizedOrderDate.AddDays(stepIndex).AddMinutes(-1);
            });
    }

    private static int GetScheduledStep(DateTime orderDate, DateTime now)
    {
        // Tracking is defined by calendar days in the business timezone, not by
        // the server's UTC clock. This makes an order placed on Oct 10 move to
        // Shipped on Oct 12, regardless of the 5:30-hour UTC offset.
        var orderBusinessDate = GetBusinessDate(orderDate);
        var currentBusinessDate = GetBusinessDate(now);
        var elapsedDays = (currentBusinessDate - orderBusinessDate).Days;
        return Math.Clamp(elapsedDays, 0, OrderSteps.Length - 1);
    }

    private static DateTime AsUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };

    private static DateTime GetBusinessDate(DateTime value)
    {
        var utcValue = AsUtc(value);
        var timeZone = GetBusinessTimeZone();
        return TimeZoneInfo.ConvertTimeFromUtc(utcValue, timeZone).Date;
    }

    private static TimeZoneInfo GetBusinessTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(BusinessTimeZoneId);
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
        }
        catch (InvalidTimeZoneException)
        {
            return TimeZoneInfo.Utc;
        }
    }

    private static string GetTimelineStatus(string status) => status switch
    {
        "Returned" => "Delivered",
        "Cancelled" => "Processing",
        _ => status
    };

    private static Dictionary<string, DateTime> CanonicalStatusDates(IEnumerable<(string Status, DateTime StatusDate)>? history)
    {
        return (history ?? [])
            .Where(item => !string.IsNullOrWhiteSpace(item.Status))
            .GroupBy(item => CanonicalTimelineStatus(item.Status), StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                group => group.Key,
                group => group.Min(item => item.StatusDate),
                StringComparer.OrdinalIgnoreCase);
    }

    private static string CanonicalTimelineStatus(string status) =>
        NormalizeOrderStatus(status) == "Order Confirmed" ? "Processing" : NormalizeOrderStatus(status);

    private static string NormalizeOrderStatus(string? status) =>
        string.IsNullOrWhiteSpace(status) ? "Processing" : status.Trim();
}
