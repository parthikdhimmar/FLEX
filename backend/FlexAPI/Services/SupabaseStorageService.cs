using System.Net.Http.Headers;

namespace FlexAPI.Services;

public class SupabaseStorageService(IHttpClientFactory httpClientFactory, IConfiguration configuration)
{
    public async Task<(string FileName, string Url)> UploadImageAsync(IFormFile file, CancellationToken cancellationToken = default)
    {
        var supabaseUrl = configuration["Supabase:Url"]?.TrimEnd('/')
            ?? throw new InvalidOperationException("Supabase:Url is not configured.");
        var serviceRoleKey = configuration["Supabase:ServiceRoleKey"]
            ?? throw new InvalidOperationException("Supabase:ServiceRoleKey is not configured.");
        var bucket = configuration["Supabase:Bucket"] ?? "flex-uploads";

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var fileName = $"{Guid.NewGuid():N}{extension}";
        var objectPath = $"uploads/{fileName}";
        var uploadUrl = $"{supabaseUrl}/storage/v1/object/{bucket}/{objectPath}";

        var client = httpClientFactory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, uploadUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", serviceRoleKey);
        request.Headers.Add("apikey", serviceRoleKey);

        await using var stream = file.OpenReadStream();
        using var content = new StreamContent(stream);
        content.Headers.ContentType = new MediaTypeHeaderValue(string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType);
        request.Content = content;

        using var response = await client.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(cancellationToken);
            throw new InvalidOperationException($"Supabase Storage upload failed ({(int)response.StatusCode}): {error}");
        }

        var publicUrl = $"{supabaseUrl}/storage/v1/object/public/{bucket}/{objectPath}";
        return (fileName, publicUrl);
    }
}
