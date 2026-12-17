using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/users")]
[Authorize]
[UserScope]
public class UsersController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet("{userId:int}/profile")]
    public async Task<IActionResult> GetProfile(int userId)
    {
        var user = await db.Users.FindAsync(userId);
        if (user is null) return NotFound(new { message = "User not found." });
        return Ok(new { user.Id, FullName = $"{user.FirstName} {user.LastName}", user.Email, user.Phone, user.Gender, user.DateOfBirth, user.ProfileImageUrl, MemberSince = user.CreatedAt.ToString("MMM dd, yyyy") });
    }

    [HttpPut("{userId:int}/profile")]
    public async Task<IActionResult> UpdateProfile(int userId, UpdateProfileRequest request)
    {
        var user = await db.Users.FindAsync(userId);
        if (user is null) return NotFound(new { message = "User not found." });
        var email = EmailSecurity.NormalizeEmail(request.Email);
        if (string.IsNullOrWhiteSpace(request.FullName) || !EmailSecurity.IsValidEmail(email))
            return BadRequest(new { message = "Enter a valid name and email address." });
        if (await db.Users.AnyAsync(x => x.Id != userId && x.Email == email))
            return Conflict(new { message = "Email is already registered." });
        var names = request.FullName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
        user.FirstName = names.ElementAtOrDefault(0) ?? user.FirstName;
        user.LastName = names.ElementAtOrDefault(1) ?? "";
        user.Email = email; user.Phone = request.Phone.Trim(); user.Gender = request.Gender.Trim(); user.DateOfBirth = request.DateOfBirth;
        if (!string.IsNullOrWhiteSpace(request.ProfileImageUrl)) user.ProfileImageUrl = request.ProfileImageUrl;
        await db.SaveChangesAsync();
        return Ok(new { message = "Profile updated." });
    }
}
