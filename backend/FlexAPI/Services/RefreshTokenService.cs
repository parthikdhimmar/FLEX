using System.Security.Cryptography;
using System.Text;
using FlexAPI.Data;
using FlexAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Services;

public sealed record SessionTokens(string AccessToken, string RefreshToken);

public class RefreshTokenService(ApplicationDbContext db, JwtService jwt, IConfiguration configuration)
{
    public const string UserTokenType = "User";
    public const string SellerTokenType = "Seller";

    public TimeSpan RefreshTokenLifetime => TimeSpan.FromDays(
        Math.Max(1, configuration.GetValue<int>("Jwt:RefreshTokenDays", 30)));

    public async Task<SessionTokens> CreateUserSessionAsync(User user)
    {
        var refreshToken = CreateRawToken();
        db.RefreshTokens.Add(new RefreshToken
        {
            TokenHash = Hash(refreshToken),
            TokenType = UserTokenType,
            UserId = user.Id,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.Add(RefreshTokenLifetime)
        });
        await db.SaveChangesAsync();
        return new SessionTokens(jwt.CreateToken(user), refreshToken);
    }

    public async Task<SessionTokens> CreateSellerSessionAsync(Seller seller)
    {
        var refreshToken = CreateRawToken();
        db.RefreshTokens.Add(new RefreshToken
        {
            TokenHash = Hash(refreshToken),
            TokenType = SellerTokenType,
            SellerId = seller.Id,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.Add(RefreshTokenLifetime)
        });
        await db.SaveChangesAsync();
        return new SessionTokens(jwt.CreateSellerToken(seller), refreshToken);
    }

    public async Task<SessionTokens?> RefreshUserSessionAsync(string? rawRefreshToken)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken)) return null;
        var stored = await FindValidAsync(rawRefreshToken, UserTokenType);
        if (stored?.UserId is not int userId) return null;

        var user = await db.Users.FirstOrDefaultAsync(x => x.Id == userId && x.IsActive);
        if (user is null)
        {
            await RevokeAsync(stored);
            return null;
        }

        return await RotateAsync(stored, user.Id, null, jwt.CreateToken(user));
    }

    public async Task<SessionTokens?> RefreshSellerSessionAsync(string? rawRefreshToken)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken)) return null;
        var stored = await FindValidAsync(rawRefreshToken, SellerTokenType);
        if (string.IsNullOrWhiteSpace(stored?.SellerId)) return null;

        var seller = await db.Sellers.FirstOrDefaultAsync(x => x.Id == stored.SellerId && x.IsActive);
        if (seller is null)
        {
            await RevokeAsync(stored);
            return null;
        }

        return await RotateAsync(stored, null, seller.Id, jwt.CreateSellerToken(seller));
    }

    public async Task RevokeAsync(string? rawRefreshToken)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken)) return;
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(x => x.TokenHash == Hash(rawRefreshToken));
        if (stored is not null) await RevokeAsync(stored);
    }

    private async Task<RefreshToken?> FindValidAsync(string rawRefreshToken, string tokenType)
    {
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(x =>
            x.TokenHash == Hash(rawRefreshToken) && x.TokenType == tokenType);
        if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt <= DateTime.UtcNow)
            return null;
        return stored;
    }

    private async Task<SessionTokens> RotateAsync(
        RefreshToken current,
        int? userId,
        string? sellerId,
        string accessToken)
    {
        var nextRawToken = CreateRawToken();
        var nextHash = Hash(nextRawToken);
        current.RevokedAt = DateTime.UtcNow;
        current.ReplacedByTokenHash = nextHash;
        db.RefreshTokens.Add(new RefreshToken
        {
            TokenHash = nextHash,
            TokenType = current.TokenType,
            UserId = userId,
            SellerId = sellerId,
            CreatedAt = DateTime.UtcNow,
            // Rotation renews the credential, not the 30-day session lifetime.
            // The original expiry is preserved so an active session cannot live forever.
            ExpiresAt = current.ExpiresAt
        });
        await db.SaveChangesAsync();
        return new SessionTokens(accessToken, nextRawToken);
    }

    private async Task RevokeAsync(RefreshToken token)
    {
        if (token.RevokedAt is null)
        {
            token.RevokedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }
    }

    private static string CreateRawToken() => Base64Url(RandomNumberGenerator.GetBytes(64));

    private static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    private static string Base64Url(byte[] value) =>
        Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
