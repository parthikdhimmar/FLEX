using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    ApplicationDbContext db,
    RefreshTokenService sessions) : ControllerBase
{
    [HttpGet("users")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetUsers()
    {
        var users = await db.Users
            .AsNoTracking()
            .OrderBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.FirstName,
                x.LastName,
                x.Email,
                x.Phone,
                x.Gender,
                x.DateOfBirth,
                x.ProfileImageUrl,
                x.CreatedAt
            })
            .ToListAsync();

        return Ok(users);
    }

    [HttpPost("signup")]
    public async Task<IActionResult> Signup(SignupRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.FirstName) || string.IsNullOrWhiteSpace(request.LastName)
            || string.IsNullOrWhiteSpace(request.Phone) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Complete all required account fields." });
        var email = EmailSecurity.NormalizeEmail(request.Email);
        if (!EmailSecurity.IsValidEmail(email)) return BadRequest(new { message = "Enter a valid email address." });
        if (request.Password != request.ConfirmPassword) return BadRequest(new { message = "Passwords do not match." });
        if (!IsStrongPassword(request.Password)) return BadRequest(new { message = "Password must be at least 8 characters and include uppercase, lowercase, and a number." });
        if (await db.Users.AnyAsync(x => x.Email == email)) return Conflict(new { message = "Email is already registered." });
        var user = new User { FirstName = request.FirstName.Trim(), LastName = request.LastName.Trim(), Email = email, Phone = request.Phone.Trim(), PasswordHash = PasswordService.Hash(request.Password) };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        var tokens = await sessions.CreateUserSessionAsync(user);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new { token = tokens.AccessToken, user = new { user.Id, user.FirstName, user.LastName, user.Email, user.Phone } });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var email = EmailSecurity.NormalizeEmail(request.Email);
        var user = await db.Users.FirstOrDefaultAsync(x => x.Email == email && x.IsActive);
        if (user is null || !PasswordService.Verify(request.Password, user.PasswordHash)) return Unauthorized(new { message = "Invalid email or password." });
        if (PasswordService.NeedsRehash(user.PasswordHash))
        {
            user.PasswordHash = PasswordService.Hash(request.Password);
            await db.SaveChangesAsync();
        }
        var tokens = await sessions.CreateUserSessionAsync(user);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new { token = tokens.AccessToken, user = new { user.Id, user.FirstName, user.LastName, user.Email, user.Phone, user.ProfileImageUrl } });
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh()
    {
        var tokens = await sessions.RefreshUserSessionAsync(Request.Cookies[AuthCookies.UserRefreshToken]);
        if (tokens is null)
        {
            AuthCookies.Delete(Response, AuthCookies.UserRefreshToken, "/api/auth", Request.IsHttps);
            return Unauthorized(new { message = "Your session has expired. Please sign in again." });
        }

        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new { token = tokens.AccessToken });
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        await sessions.RevokeAsync(Request.Cookies[AuthCookies.UserRefreshToken]);
        AuthCookies.Delete(Response, AuthCookies.UserRefreshToken, "/api/auth", Request.IsHttps);
        return NoContent();
    }

    private void SetRefreshCookie(string refreshToken) =>
        AuthCookies.Set(Response, AuthCookies.UserRefreshToken, refreshToken, "/api/auth", sessions.RefreshTokenLifetime, Request.IsHttps);

    private static bool IsStrongPassword(string value) =>
        value.Length >= 8 && value.Any(char.IsUpper) && value.Any(char.IsLower) && value.Any(char.IsDigit);

}
