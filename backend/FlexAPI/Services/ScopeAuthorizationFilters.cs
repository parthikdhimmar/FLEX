using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace FlexAPI.Services;

public sealed class UserScopeAttribute : Attribute, IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var routeUserId = context.RouteData.Values["userId"]?.ToString();
        if (string.IsNullOrWhiteSpace(routeUserId) || context.HttpContext.User.Identity?.IsAuthenticated != true)
        {
            await next();
            return;
        }

        var claimUserId = context.HttpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.Equals(routeUserId, claimUserId, StringComparison.Ordinal))
        {
            context.Result = new ForbidResult();
            return;
        }

        await next();
    }
}

public sealed class SellerScopeAttribute : Attribute, IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var routeSellerId = context.RouteData.Values["sellerId"]?.ToString();
        if (string.IsNullOrWhiteSpace(routeSellerId) || context.HttpContext.User.Identity?.IsAuthenticated != true)
        {
            await next();
            return;
        }

        var claimSellerId = context.HttpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.Equals(routeSellerId, claimSellerId, StringComparison.Ordinal))
        {
            context.Result = new ForbidResult();
            return;
        }

        await next();
    }
}
