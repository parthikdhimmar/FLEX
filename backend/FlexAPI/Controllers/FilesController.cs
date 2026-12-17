using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FlexAPI.Controllers;

[ApiController]
[Route("api/files")]
[Authorize]
public class FilesController(IWebHostEnvironment environment) : ControllerBase
{
    private static readonly string[] AllowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    [HttpPost("upload")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> Upload(IFormFile? file)
    {
        if (file is null) return BadRequest(new { message = "Please select an image." });
        if (file.Length == 0) return BadRequest(new { message = "Please select an image." });
        if (file.Length > 5 * 1024 * 1024) return BadRequest(new { message = "Maximum image size is 5 MB." });
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension)) return BadRequest(new { message = "Only JPG, PNG and WEBP images are allowed." });
        if (!await HasValidImageSignature(file, extension)) return BadRequest(new { message = "The selected file is not a valid image." });

        var uploads = Path.Combine(environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"), "uploads");
        Directory.CreateDirectory(uploads);
        var fileName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(uploads, fileName);
        await using var stream = System.IO.File.Create(fullPath);
        await file.CopyToAsync(stream);
        var url = $"{Request.Scheme}://{Request.Host}/uploads/{fileName}";
        return Ok(new { fileName, url });
    }

    private static async Task<bool> HasValidImageSignature(IFormFile file, string extension)
    {
        await using var stream = file.OpenReadStream();
        var header = new byte[12];
        var read = await stream.ReadAsync(header);
        return extension switch
        {
            ".jpg" or ".jpeg" => read >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            ".png" => read >= 8 && header.AsSpan(0, 8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            ".webp" => read >= 12 && header.AsSpan(0, 4).SequenceEqual("RIFF"u8) && header.AsSpan(8, 4).SequenceEqual("WEBP"u8),
            _ => false
        };
    }
}
