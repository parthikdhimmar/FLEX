using System.Security.Claims;

namespace FlexAPI.Services;

public static class IdentityAuthorization
{
    public static int? CurrentUserId(ClaimsPrincipal principal)
    {
        return int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : null;
    }

    public static string? CurrentSellerId(ClaimsPrincipal principal) =>
        principal.FindFirstValue(ClaimTypes.NameIdentifier);
}
