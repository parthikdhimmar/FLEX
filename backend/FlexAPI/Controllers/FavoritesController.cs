using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/users/{userId:int}/favorites")]
[Authorize]
[UserScope]
public class FavoritesController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(int userId)
    {
        var products = await db.Favorites.Where(x => x.UserId == userId).Include(x => x.Product)!.ThenInclude(x => x!.Category).OrderByDescending(x => x.CreatedAt).Select(x => x.Product!).ToListAsync();
        return Ok(products.Select(ApiMapper.Product));
    }

    [HttpPost]
    public async Task<IActionResult> Add(int userId, FavoriteRequest request)
    {
        if (!await db.Products.AnyAsync(x => x.Id == request.ProductId)) return NotFound(new { message = "Product not found." });
        if (!await db.Favorites.AnyAsync(x => x.UserId == userId && x.ProductId == request.ProductId)) { db.Favorites.Add(new Favorite { UserId = userId, ProductId = request.ProductId }); await db.SaveChangesAsync(); }
        return Ok(new { message = "Added to favorites." });
    }

    [HttpDelete("{productId:int}")]
    public async Task<IActionResult> Remove(int userId, int productId)
    {
        var row = await db.Favorites.FirstOrDefaultAsync(x => x.UserId == userId && x.ProductId == productId);
        if (row is not null) { db.Favorites.Remove(row); await db.SaveChangesAsync(); }
        return NoContent();
    }
}
