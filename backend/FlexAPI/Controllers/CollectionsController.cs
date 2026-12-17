using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/collections")]
public class CollectionsController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var collections = await db.Collections
            .AsNoTracking()
            .Include(x => x.ProductCollections)
            .Where(x => x.IsActive)
            .OrderBy(x => x.SortOrder == 0 ? x.Id : x.SortOrder)
            .ThenBy(x => x.Id)
            .ToListAsync();

        return Ok(collections.Select(ApiMapper.Collection));
    }

    [HttpGet("{slug}")]
    public async Task<IActionResult> GetOne(string slug)
    {
        var collection = await FindCollectionBySlug(slug)
            .AsNoTracking()
            .Include(x => x.ProductCollections)
            .FirstOrDefaultAsync();

        return collection is null
            ? NotFound(new { message = "Collection not found." })
            : Ok(ApiMapper.Collection(collection));
    }

    [HttpGet("{slug}/products")]
    public async Task<IActionResult> GetProducts(string slug)
    {
        var collection = await FindCollectionBySlug(slug)
            .AsNoTracking()
            .Include(x => x.ProductCollections)
                .ThenInclude(x => x.Product)!
                .ThenInclude(x => x!.Category)
            .FirstOrDefaultAsync();

        if (collection is null)
        {
            return NotFound(new { message = "Collection not found." });
        }

        var products = collection.ProductCollections
            .Where(x => x.Product is not null && x.Product.IsActive)
            .OrderBy(x => x.SortOrder == 0 ? x.Product!.SortOrder : x.SortOrder)
            .ThenBy(x => x.ProductId)
            .Select(x => x.Product!)
            .ToList();

        return Ok(products.Select(ApiMapper.Product));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [Consumes("application/json")]
    public async Task<IActionResult> Create([FromBody] CollectionRequest request)
    {
        var validation = ValidateCollection(request);
        if (validation is not null) return BadRequest(new { message = validation });

        var slug = NormalizeSlug(request.Slug);
        if (await db.Collections.AnyAsync(x => x.Slug == slug))
        {
            return BadRequest(new { message = "Collection slug already exists." });
        }

        var collection = new Collection
        {
            Slug = slug,
            Name = request.Name.Trim(),
            Description = request.Description.Trim(),
            ImageUrl = request.ImageUrl.Trim(),
            Badge = (request.Badge ?? "").Trim(),
            Label = (request.Label ?? "").Trim(),
            SortOrder = request.SortOrder,
            IsActive = request.IsActive
        };

        db.Collections.Add(collection);
        await db.SaveChangesAsync();

        await ReplaceCollectionProducts(collection.Id, request.ProductIds);

        var saved = await db.Collections
            .Include(x => x.ProductCollections)
            .FirstAsync(x => x.Id == collection.Id);

        return Ok(ApiMapper.Collection(saved));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    [Consumes("application/json")]
    public async Task<IActionResult> Update(int id, [FromBody] CollectionRequest request)
    {
        var collection = await db.Collections.FindAsync(id);
        if (collection is null) return NotFound(new { message = "Collection not found." });

        var validation = ValidateCollection(request);
        if (validation is not null) return BadRequest(new { message = validation });

        var slug = NormalizeSlug(request.Slug);
        if (await db.Collections.AnyAsync(x => x.Id != id && x.Slug == slug))
        {
            return BadRequest(new { message = "Collection slug already exists." });
        }

        collection.Slug = slug;
        collection.Name = request.Name.Trim();
        collection.Description = request.Description.Trim();
        collection.ImageUrl = request.ImageUrl.Trim();
        collection.Badge = (request.Badge ?? "").Trim();
        collection.Label = (request.Label ?? "").Trim();
        collection.SortOrder = request.SortOrder;
        collection.IsActive = request.IsActive;

        await ReplaceCollectionProducts(id, request.ProductIds);
        await db.SaveChangesAsync();

        var saved = await db.Collections
            .Include(x => x.ProductCollections)
            .FirstAsync(x => x.Id == id);

        return Ok(ApiMapper.Collection(saved));
    }

    [HttpPut("{id:int}/products")]
    [Authorize(Roles = "Admin")]
    [Consumes("application/json")]
    public async Task<IActionResult> ReplaceProducts(int id, [FromBody] CollectionProductsRequest request)
    {
        if (!await db.Collections.AnyAsync(x => x.Id == id))
        {
            return NotFound(new { message = "Collection not found." });
        }

        await ReplaceCollectionProducts(id, request.ProductIds);
        await db.SaveChangesAsync();

        var saved = await db.Collections
            .Include(x => x.ProductCollections)
            .FirstAsync(x => x.Id == id);

        return Ok(ApiMapper.Collection(saved));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var collection = await db.Collections.Include(c => c.ProductCollections).FirstOrDefaultAsync(c => c.Id == id);
        if (collection is null) return NotFound(new { message = "Collection not found." });

        if (collection.ProductCollections.Any())
        {
            db.ProductCollections.RemoveRange(collection.ProductCollections);
        }

        db.Collections.Remove(collection);
        await db.SaveChangesAsync();
        return Ok(new { message = "Collection deleted successfully." });
    }

    private IQueryable<Collection> FindCollectionBySlug(string slug)
    {
        var normalized = NormalizeSlug(slug);
        return db.Collections.Where(x => x.Slug == normalized && x.IsActive);
    }

    private async Task ReplaceCollectionProducts(int collectionId, IEnumerable<int>? productIds)
    {
        var existing = await db.ProductCollections
            .Where(x => x.CollectionId == collectionId)
            .ToListAsync();

        db.ProductCollections.RemoveRange(existing);

        var ids = (productIds ?? [])
            .Where(id => id > 0)
            .Distinct()
            .ToList();

        if (ids.Count == 0) return;

        var validIds = await db.Products
            .Where(x => ids.Contains(x.Id))
            .Select(x => x.Id)
            .ToListAsync();

        var sortOrder = 1;
        foreach (var productId in ids.Where(validIds.Contains))
        {
            db.ProductCollections.Add(new ProductCollection
            {
                CollectionId = collectionId,
                ProductId = productId,
                SortOrder = sortOrder++
            });
        }
    }

    private static string? ValidateCollection(CollectionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Slug)) return "Collection slug is required.";
        if (string.IsNullOrWhiteSpace(request.Name)) return "Collection name is required.";
        if (string.IsNullOrWhiteSpace(request.ImageUrl)) return "Collection image URL is required.";
        return null;
    }

    private static string NormalizeSlug(string value)
    {
        var chars = value
            .Trim()
            .ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : '-')
            .ToArray();

        return string.Join('-', new string(chars)
            .Split('-', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    }
}
