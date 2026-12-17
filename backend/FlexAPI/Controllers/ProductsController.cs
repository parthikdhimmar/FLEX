using FlexAPI.Data;
using FlexAPI.DTOs;
using FlexAPI.Models;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController(ApplicationDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? category,
        [FromQuery] string? search,
        [FromQuery] bool? newOnly,
        [FromQuery] bool? featured,
        [FromQuery] bool? trending,
        [FromQuery] ProductCategoryId? categoryId,
        [FromQuery] ProductGender? gender,
        [FromQuery] ProductFit? fit,
        [FromQuery] ProductSeason? season)
    {
        // LOAD READ-ONLY PRODUCTS WITHOUT ENTITY TRACKING
        IQueryable<Product> query = db.Products
            .AsNoTracking()
            .Include(x => x.Category)
            .Include(x => x.Seller)
            .Where(x => x.IsActive);
        if (!string.IsNullOrWhiteSpace(category))
        {
            var normalized = category.Trim().ToLower();
            query = normalized switch
            {
                "men" => query.Where(x => x.Category!.Name != "Women"),
                "women" => query.Where(x => x.Category!.Name == "Women"),
                _ => query.Where(x => x.Category!.Name.ToLower() == normalized || x.Category!.Name.ToLower().Contains(normalized))
            };
        }
        if (newOnly == true) query = query.Where(x => x.IsNew);
        if (featured == true) query = query.Where(x => x.IsFeatured);
        if (trending == true) query = query.Where(x => x.IsTrending);
        if (categoryId.HasValue) query = query.Where(x => x.CategoryId == (int)categoryId.Value);
        if (gender.HasValue)
        {
            var requestedGender = gender.Value;
            query = requestedGender == ProductGender.Men || requestedGender == ProductGender.Women
                ? query.Where(x => x.Gender == requestedGender || x.Gender == ProductGender.Unisex)
                : query.Where(x => x.Gender == requestedGender);
        }
        if (fit.HasValue) query = query.Where(x => x.Fit == fit.Value);
        if (season.HasValue) query = query.Where(x => x.Season == season.Value);
        var products = await query.ToListAsync();

        if (!string.IsNullOrWhiteSpace(search))
        {
            products = products
                .Where(product => ProductMatchesSearch(product, search))
                .ToList();
        }

        products = trending == true
            ? products
                .OrderBy(x => x.TrendingRank == 0 ? int.MaxValue : x.TrendingRank)
                .ThenByDescending(x => x.Rating)
                .ThenByDescending(x => x.ReviewCount)
                .ThenBy(x => x.Id)
                .ToList()
            : products
                .OrderBy(x => x.SortOrder == 0 ? x.Id : x.SortOrder)
                .ThenBy(x => x.Id)
                .ToList();

        return Ok(products.Select(ApiMapper.Product));
    }

    [HttpGet("{idOrSlug}")]
    public async Task<IActionResult> GetOne(string idOrSlug)
    {
        Product? product;
        // LOAD A READ-ONLY PRODUCT BY ID
        if (int.TryParse(idOrSlug, out var id))
        {
            product = await db.Products
                .AsNoTracking()
                .Include(x => x.Category)
                .Include(x => x.Seller)
                .FirstOrDefaultAsync(x => x.Id == id && x.IsActive);
        }
        // LOAD A READ-ONLY PRODUCT BY SLUG
        else
        {
            product = await db.Products
                .AsNoTracking()
                .Include(x => x.Category)
                .Include(x => x.Seller)
                .FirstOrDefaultAsync(x => x.Slug == idOrSlug && x.IsActive);
        }
        return product is null ? NotFound(new { message = "Product not found." }) : Ok(ApiMapper.Product(product));
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [Consumes("application/json")]
    public async Task<IActionResult> Create([FromBody] ProductCreateRequest r)
    {
        var basicValidation = ValidateProductRequest(r);
        if (basicValidation is not null) return BadRequest(new { message = basicValidation });
        var categoryId = (int)r.CategoryId;
        if (!await db.Categories.AnyAsync(x => x.Id == categoryId)) return BadRequest(new { message = "Invalid category." });
        var sellerIdResult = await ResolveSellerId(r.SellerId);
        if (!sellerIdResult.IsValid) return BadRequest(new { message = sellerIdResult.Message });
        var keywords = NormalizeKeywords(r.Keywords);
        if (!keywords.IsValid) return BadRequest(new { message = keywords.Message });
        var sizes = NormalizeSizes(r.Sizes);
        if (!sizes.IsValid) return BadRequest(new { message = sizes.Message });
        var sizeQuantities = NormalizeSizeQuantities(r.SizeQuantities, sizes.Value);
        if (!sizeQuantities.IsValid) return BadRequest(new { message = sizeQuantities.Message });
        var imageResult = ResolveProductImages(r);
        var p = new Product { SellerId = sellerIdResult.Value, Slug = r.Slug, Name = r.Name, Description = r.Description, LongDescription = r.LongDescription, FabricCare = FormatEnumLabel(r.FabricCare), Price = r.Price, CompareAtPrice = r.CompareAtPrice, Currency = NormalizeCurrency(r.Currency), Color = FormatEnumLabel(r.Color), Sizes = sizes.Value, SizeQuantities = sizeQuantities.Value, StockQuantity = sizeQuantities.HasValues ? ParseStockQuantity(sizeQuantities.Value) : r.StockQuantity ?? 0, ImageUrl = imageResult.ImageUrl, GalleryImages = imageResult.GalleryImages, Badge = r.Badge, IsNew = r.IsNew, IsFeatured = r.IsFeatured, IsTrending = r.IsTrending, TrendingRank = NormalizeTrendingRank(r.IsTrending, r.TrendingRank), Keywords = keywords.Value, Gender = r.Gender, Fit = r.Fit, Material = FormatEnumLabel(r.Material), Style = FormatEnumLabel(r.Style), Season = r.Season, IsActive = r.IsActive, Status = NormalizeStatus(r.Status), SortOrder = r.SortOrder, CategoryId = categoryId, SubCategoryName = r.SubCategoryName.Trim(), GenericName = ProductInformationValue(r.ProductInformation?.GenericName, r.GenericName), ManufactureDetails = ProductInformationValue(r.ProductInformation?.ManufactureDetails, r.ManufactureDetails), PackerDetails = ProductInformationValue(r.ProductInformation?.PackerDetails, r.PackerDetails), PackingQuantity = ResolvePackingQuantity(r.ProductInformation?.PackingQuantity, r.PackingQuantity), Weight = ProductInformationValue(r.ProductInformation?.Weight, r.Weight) };
        db.Products.Add(p); await db.SaveChangesAsync(); return Ok(ApiMapper.Product((await db.Products.Include(x => x.Category).Include(x => x.Seller).FirstAsync(x => x.Id == p.Id))));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    [Consumes("application/json")]
    public async Task<IActionResult> Update(int id, [FromBody] ProductCreateRequest r)
    {
        var p = await db.Products.FindAsync(id); if (p is null) return NotFound();
        var basicValidation = ValidateProductRequest(r);
        if (basicValidation is not null) return BadRequest(new { message = basicValidation });
        var categoryId = (int)r.CategoryId;
        if (!await db.Categories.AnyAsync(x => x.Id == categoryId)) return BadRequest(new { message = "Invalid category." });
        var sellerIdResult = await ResolveSellerId(r.SellerId, p.SellerId);
        if (!sellerIdResult.IsValid) return BadRequest(new { message = sellerIdResult.Message });
        var keywords = NormalizeKeywords(r.Keywords);
        if (!keywords.IsValid) return BadRequest(new { message = keywords.Message });
        var sizes = NormalizeSizes(r.Sizes);
        if (!sizes.IsValid) return BadRequest(new { message = sizes.Message });
        var sizeQuantities = NormalizeSizeQuantities(r.SizeQuantities, sizes.Value);
        if (!sizeQuantities.IsValid) return BadRequest(new { message = sizeQuantities.Message });
        var imageResult = ResolveProductImages(r, p.ImageUrl, p.GalleryImages);
        var storedSizeQuantities = r.SizeQuantities is null ? p.SizeQuantities : sizeQuantities.Value;
        var storedStockQuantity = sizeQuantities.HasValues ? ParseStockQuantity(sizeQuantities.Value) : r.StockQuantity ?? p.StockQuantity;
        p.SellerId = sellerIdResult.Value; p.Slug = r.Slug; p.Name = r.Name; p.Description = r.Description; p.LongDescription = r.LongDescription; p.FabricCare = FormatEnumLabel(r.FabricCare); p.Price = r.Price; p.CompareAtPrice = r.CompareAtPrice; p.Currency = NormalizeCurrency(r.Currency); p.Color = FormatEnumLabel(r.Color); p.Sizes = sizes.Value; p.SizeQuantities = storedSizeQuantities; p.StockQuantity = storedStockQuantity; p.ImageUrl = imageResult.ImageUrl; p.GalleryImages = imageResult.GalleryImages; p.Badge = r.Badge; p.IsNew = r.IsNew; p.IsFeatured = r.IsFeatured; p.IsTrending = r.IsTrending; p.TrendingRank = NormalizeTrendingRank(r.IsTrending, r.TrendingRank); p.Keywords = keywords.Value; p.Gender = r.Gender; p.Fit = r.Fit; p.Material = FormatEnumLabel(r.Material); p.Style = FormatEnumLabel(r.Style); p.Season = r.Season; p.IsActive = r.IsActive; p.Status = NormalizeStatus(r.Status); p.SortOrder = r.SortOrder; p.CategoryId = categoryId; p.SubCategoryName = r.SubCategoryName.Trim(); p.GenericName = ProductInformationValue(r.ProductInformation?.GenericName, r.GenericName); p.ManufactureDetails = ProductInformationValue(r.ProductInformation?.ManufactureDetails, r.ManufactureDetails); p.PackerDetails = ProductInformationValue(r.ProductInformation?.PackerDetails, r.PackerDetails); p.PackingQuantity = ResolvePackingQuantity(r.ProductInformation?.PackingQuantity, r.PackingQuantity); p.Weight = ProductInformationValue(r.ProductInformation?.Weight, r.Weight);
        await db.SaveChangesAsync(); return Ok(ApiMapper.Product((await db.Products.Include(x => x.Category).Include(x => x.Seller).FirstAsync(x => x.Id == p.Id))));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id) { var p = await db.Products.FindAsync(id); if (p is null) return NotFound(); db.Remove(p); await db.SaveChangesAsync(); return NoContent(); }

    private static int NormalizeTrendingRank(bool isTrending, int rank) =>
        isTrending ? Math.Max(0, rank) : 0;

    private static string? ValidateProductRequest(ProductCreateRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return "Product name is required.";
        if (request.Name.Trim().Length > 200) return "Product name must be 200 characters or less.";
        if (request.Price <= 0) return "Product price must be greater than zero.";
        if (request.CompareAtPrice is <= 0) return "Compare-at price must be greater than zero.";
        if (request.CompareAtPrice.HasValue && request.CompareAtPrice.Value < request.Price)
            return "Compare-at price cannot be lower than the selling price.";
        if (request.StockQuantity is < 0) return "Stock quantity cannot be negative.";
        return null;
    }

    private async Task<(bool IsValid, string? Value, string? Message)> ResolveSellerId(string? requestedSellerId, string? existingSellerId = null)
    {
        if (string.IsNullOrWhiteSpace(requestedSellerId))
        {
            return (true, existingSellerId, null);
        }

        var sellerId = requestedSellerId.Trim();
        return await db.Sellers.AnyAsync(x => x.Id == sellerId)
            ? (true, sellerId, null)
            : (false, null, $"Seller '{sellerId}' was not found. Use the real seller ID from GET /api/sellers.");
    }

    private static string NormalizeCurrency(string? currency) =>
        string.IsNullOrWhiteSpace(currency) ? "INR" : currency.Trim().ToUpperInvariant();

    private static string NormalizeStatus(string? status) =>
        string.IsNullOrWhiteSpace(status) ? "Published" : status.Trim();

    private static string ProductInformationValue(string? nestedValue, string? flatValue) =>
        string.IsNullOrWhiteSpace(nestedValue) ? (flatValue ?? "").Trim() : nestedValue.Trim();

    private static int ResolvePackingQuantity(int? nestedValue, int flatValue) =>
        Math.Max(1, nestedValue ?? flatValue);

    private static int ParseStockQuantity(string sizeQuantities) =>
        sizeQuantities
            .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(part => part.Split(':', 2, StringSplitOptions.TrimEntries))
            .Where(part => part.Length == 2 && int.TryParse(part[1], out _))
            .Sum(part => int.Parse(part[1]));

    private static (bool IsValid, bool HasValues, string Value, string? Message) NormalizeSizeQuantities(
        Dictionary<string, int>? quantities,
        string sizes)
    {
        if (quantities is null)
        {
            return (true, false, "", null);
        }

        var allowedSizes = sizes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var normalized = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var quantity in quantities)
        {
            var size = quantity.Key.Trim().ToUpperInvariant();
            if (!allowedSizes.Contains(size))
            {
                return (false, false, "", $"Size quantity '{quantity.Key}' does not match the product sizes.");
            }

            if (quantity.Value < 0)
            {
                return (false, false, "", $"Quantity for size '{size}' cannot be negative.");
            }

            normalized[size] = quantity.Value;
        }

        var value = string.Join(';', allowedSizes
            .Where(normalized.ContainsKey)
            .Select(size => $"{size.ToUpperInvariant()}:{normalized[size]}"));
        return (true, normalized.Count > 0, value, null);
    }

    private static (string ImageUrl, string GalleryImages) ResolveProductImages(
        ProductCreateRequest request,
        string existingImageUrl = "",
        string existingGalleryImages = "")
    {
        var imageUrl = NormalizeImageUrl(request.ImageUrl);
        if (string.IsNullOrWhiteSpace(imageUrl))
        {
            imageUrl = existingImageUrl ?? "";
        }

        var galleryUrls = request.GalleryImages is null
            ? SplitUrls(existingGalleryImages).ToList()
            : NormalizeImageUrls(request.GalleryImages).ToList();

        galleryUrls = galleryUrls
            .Where(url => !string.Equals(url, imageUrl, StringComparison.OrdinalIgnoreCase))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        return (imageUrl, string.Join(',', galleryUrls));
    }

    private static IEnumerable<string> SplitUrls(string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? []
            : value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    }

    private static IEnumerable<string> NormalizeImageUrls(IEnumerable<string>? urls) =>
        (urls ?? [])
            .Select(NormalizeImageUrl)
            .Where(url => !string.IsNullOrWhiteSpace(url));

    private static string NormalizeImageUrl(string? url) => (url ?? "").Trim();

    private static string FormatEnumLabel(Enum value)
    {
        var name = value.ToString();
        var result = new List<char>(name.Length + 8);

        for (var index = 0; index < name.Length; index++)
        {
            var current = name[index];
            var previous = index > 0 ? name[index - 1] : '\0';
            var next = index < name.Length - 1 ? name[index + 1] : '\0';

            if (
                index > 0 &&
                char.IsUpper(current) &&
                (char.IsLower(previous) || char.IsDigit(previous) || char.IsLower(next))
            )
            {
                result.Add(' ');
            }

            result.Add(current);
        }

        return new string(result.ToArray());
    }

    private static (bool IsValid, string Value, string? Message) NormalizeSizes(IEnumerable<string>? sizes)
    {
        var allowedSizes = new[] { "XS", "S", "M", "L", "XL", "XXL", "XXXL" };
        var selectedSizes = (sizes ?? [])
            .SelectMany(size => size.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Select(size => size.ToUpperInvariant())
            .Distinct()
            .ToList();

        if (selectedSizes.Count == 0)
        {
            return (true, "S,M,L,XL,XXL", null);
        }

        var invalidSizes = selectedSizes
            .Where(size => !allowedSizes.Contains(size, StringComparer.OrdinalIgnoreCase))
            .ToList();

        if (invalidSizes.Count > 0)
        {
            return (
                false,
                "",
                $"Invalid size value: {string.Join(", ", invalidSizes)}. Allowed sizes: XS, S, M, L, XL, XXL, XXXL. Example: L,XL,XXL."
            );
        }

        return (true, string.Join(',', selectedSizes), null);
    }

    private static (bool IsValid, string Value, string? Message) NormalizeKeywords(IEnumerable<string>? keywords)
    {
        var normalized = (keywords ?? [])
            .SelectMany(x => x.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Select(x => x.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (normalized.Count > 5)
        {
            return (false, "", "Maximum 5 keywords are allowed.");
        }

        if (normalized.Any(x => x.Length > 40))
        {
            return (false, "", "Each keyword must be 40 characters or less.");
        }

        return (true, string.Join(',', normalized), null);
    }

    private static bool ProductMatchesSearch(Product product, string search)
    {
        var query = search.Trim();
        if (query.Length < 2)
        {
            return false;
        }

        var queryText = NormalizeSearchText(query);
        var nameText = NormalizeSearchText(product.Name);
        var colorText = NormalizeSearchText(product.Color);
        var keywordText = NormalizeSearchText(product.Keywords);

        if (nameText.Contains(queryText, StringComparison.OrdinalIgnoreCase) ||
            colorText.Contains(queryText, StringComparison.OrdinalIgnoreCase) ||
            keywordText.Contains(queryText, StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var queryTokens = SearchTokens(queryText);
        if (queryTokens.Count == 0)
        {
            return false;
        }

        var searchableTokens = SearchTokens($"{nameText} {colorText} {keywordText}");
        return queryTokens.All(token => searchableTokens.Contains(token));
    }

    private static string NormalizeSearchText(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return "";
        }

        var chars = value
            .ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : ' ')
            .ToArray();

        return string.Join(' ', new string(chars)
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    }

    private static HashSet<string> SearchTokens(string value) =>
        value
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(token => token.Length >= 2)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
}
