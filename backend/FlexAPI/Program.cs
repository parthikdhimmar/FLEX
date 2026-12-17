using FlexAPI.Data;
using FlexAPI.Middleware;
using FlexAPI.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using FlexAPI.Serialization;
using System.Text;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

// Keep application logs portable for local development and hosted environments.
builder.Logging.ClearProviders();
builder.Logging.AddConsole();
builder.Logging.AddDebug();

builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 50 * 1024 * 1024;
});

builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    options.JsonSerializerOptions.Converters.Add(new UtcDateTimeJsonConverter());
});
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "FLEX Store API",
        Version = "v1",
        Description = "Customer storefront and seller operations for products, inventory, orders, collections, accounts, tracking, returns and support."
    });

    const string bearerScheme = "bearer";
    options.AddSecurityDefinition(bearerScheme, new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter only the JWT token returned by Login."
    });
    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference(bearerScheme, document)] = []
    });

    options.TagActionsBy(api =>
    {
        var controller = api.ActionDescriptor.RouteValues["controller"] ?? "";
        return
        [
            controller switch
            {
                "Auth" => "1. Auth",
                "Products" => "2. Products",
                "Collections" => "3. Collections",
                "Categories" => "4. Categories",
                "Addresses" => "5. Addresses",
                "Cart" => "6. Cart",
                "Favorites" => "7. Favorites",
                "Files" => "8. Files",
                "Orders" => "9. Orders",
                "OrderRequests" => "10. Order Requests",
                "PaymentModes" => "11. Payment Modes",
                "Rewards" => "12. Rewards",
                "RecentlyViewed" => "13. Recently Viewed",
                "ProductReviews" => "14. Reviews",
                "Support" => "15. Support",
                "Users" => "16. Users",
                "Sellers" => "17. Sellers",
                "Admin" => "18. Admin",
                _ => $"99. {controller}"
            }
        ];
    });

    options.OrderActionsBy(api =>
    {
        var controller = api.ActionDescriptor.RouteValues["controller"] ?? "";
        var order = controller switch
        {
            "Auth" => "01",
            "Products" => "02",
            "Collections" => "03",
            "Categories" => "04",
            "Addresses" => "05",
            "Cart" => "06",
            "Favorites" => "07",
            "Files" => "08",
            "Orders" => "09",
            "OrderRequests" => "10",
            "PaymentModes" => "11",
            "Rewards" => "12",
            "RecentlyViewed" => "13",
            "ProductReviews" => "14",
            "Support" => "15",
            "Users" => "16",
            "Sellers" => "17",
            "Admin" => "18",
            _ => "99"
        };

        return $"{order}_{controller}_{api.RelativePath}_{api.HttpMethod}";
    });
});

var configuredConnectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=flex-store.db";
var connectionString = configuredConnectionString.Equals("Data Source=flex-store.db", StringComparison.OrdinalIgnoreCase)
    ? $"Data Source={Path.Combine(builder.Environment.ContentRootPath, "flex-store.db")}"
    : configuredConnectionString;

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlite(connectionString));

builder.Services.AddCors(options =>
{
    var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    options.AddPolicy("FrontendPolicy", policy =>
    {
        if (configuredOrigins.Length == 0)
        {
            policy.SetIsOriginAllowed(origin => Uri.TryCreate(origin, UriKind.Absolute, out var uri)
                && (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
                    || uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase)));
        }
        else
        {
            policy.WithOrigins(configuredOrigins);
        }

        policy.AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});

builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<RefreshTokenService>();

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey))
    throw new InvalidOperationException("Jwt:Key is missing. Configure it with appsettings.Development.json locally or an environment variable in deployment.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        RequireExpirationTime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidAudience = builder.Configuration["Jwt:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        ClockSkew = TimeSpan.FromMinutes(1)
    };
});

var app = builder.Build();
app.UseMiddleware<ExceptionMiddleware>();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "FLEX Store API v1");
        options.RoutePrefix = "swagger";
    });
}
app.UseStaticFiles();
app.UseCors("FrontendPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    await db.Database.EnsureCreatedAsync();

    // ADD NEW TABLES WITHOUT REPLACING THE EXISTING DATABASE
    await DatabaseUpgrade.ApplyAsync(db);

    await DemoOrderCleanup.RemoveAsync(db);
    await DefaultAddressCleanup.RemoveAsync(db);

}

app.MapGet("/", (IHostEnvironment environment) => environment.IsDevelopment()
    ? Results.Redirect("/swagger")
    : Results.Ok(new { service = "FLEX API", status = "ok" }));
app.Run();
