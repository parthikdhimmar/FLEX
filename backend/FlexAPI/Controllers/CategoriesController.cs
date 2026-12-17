using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/categories")]
public class CategoriesController(ApplicationDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    private const long MaxImageSize = 5 * 1024 * 1024;
    private static readonly string[] AllowedImageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(// LOAD READ-ONLY CATEGORIES WITHOUT ENTITY TRACKING
await db.Categories
    .AsNoTracking()
    .Where(x => x.IsActive).OrderBy(x => x.SortOrder).Select(x => new { x.Id, x.Name, x.Description, x.ImageUrl, ProductCount = x.Products.Count }).ToListAsync());

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> Create([FromForm] CategoryCreateRequest r)
    {
        string imageUrl;
        try { imageUrl = await GetCategoryImageUrlAsync(r); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }

        var category = new Category { Name = r.Name, Description = r.Description, ImageUrl = imageUrl, SortOrder = r.SortOrder, IsActive = r.IsActive };
        db.Categories.Add(category); await db.SaveChangesAsync(); return Ok(category);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> Update(int id, [FromForm] CategoryCreateRequest r)
    {
        var category = await db.Categories.FindAsync(id); if (category is null) return NotFound();
        string imageUrl;
        try { imageUrl = await GetCategoryImageUrlAsync(r, category.ImageUrl); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }

        category.Name = r.Name; category.Description = r.Description; category.ImageUrl = imageUrl; category.SortOrder = r.SortOrder; category.IsActive = r.IsActive;
        await db.SaveChangesAsync(); return Ok(category);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id) { var row = await db.Categories.FindAsync(id); if (row is null) return NotFound(); db.Remove(row); await db.SaveChangesAsync(); return NoContent(); }

    private async Task<string> GetCategoryImageUrlAsync(CategoryCreateRequest request, string existingImageUrl = "")
    {
        if (request.ImageFile is not null)
        {
            return await SaveImageAsync(request.ImageFile);
        }

        return existingImageUrl;
    }

    private async Task<string> SaveImageAsync(IFormFile file)
    {
        if (file.Length == 0) throw new InvalidOperationException("Please select an image.");
        if (file.Length > MaxImageSize) throw new InvalidOperationException("Maximum image size is 5 MB.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedImageExtensions.Contains(extension))
        {
            throw new InvalidOperationException("Only JPG, PNG and WEBP images are allowed.");
        }

        var uploads = Path.Combine(environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"), "uploads");
        Directory.CreateDirectory(uploads);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(uploads, fileName);

        await using var stream = System.IO.File.Create(fullPath);
        await file.CopyToAsync(stream);

        return $"{Request.Scheme}://{Request.Host}/uploads/{fileName}";
    }
}
