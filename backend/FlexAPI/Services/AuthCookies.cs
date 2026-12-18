using Microsoft.AspNetCore.Http;

namespace FlexAPI.Services;

public static class AuthCookies
{
    public const string UserRefreshToken = "flex_user_refresh";
    public const string SellerRefreshToken = "flex_seller_refresh";

    public static void Set(HttpResponse response, string name, string value, string path, TimeSpan lifetime, bool secure)
    {
        response.Cookies.Append(name, value, new CookieOptions
        {
            HttpOnly = true,
            Secure = secure,
            SameSite = secure ? SameSiteMode.None : SameSiteMode.Lax,
            Path = path,
            MaxAge = lifetime
        });
    }

    public static void Delete(HttpResponse response, string name, string path, bool secure)
    {
        response.Cookies.Delete(name, new CookieOptions
        {
            HttpOnly = true,
            Secure = secure,
            SameSite = SameSiteMode.Lax,
            Path = path
        });
    }
}
