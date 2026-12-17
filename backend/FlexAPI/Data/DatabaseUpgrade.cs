using Microsoft.EntityFrameworkCore;
using System.Data;
using FlexAPI.Models;

namespace FlexAPI.Data;

public static class DatabaseUpgrade
{
    public static async Task ApplyAsync(ApplicationDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "Sellers" (
                "Id" TEXT NOT NULL CONSTRAINT "PK_Sellers" PRIMARY KEY,
                "Email" TEXT NOT NULL,
                "Phone" TEXT NOT NULL DEFAULT '',
                "PasswordHash" TEXT NOT NULL DEFAULT '',
                "SellerName" TEXT NOT NULL DEFAULT '',
                "StoreName" TEXT NOT NULL DEFAULT '',
                "StoreLogoUrl" TEXT NOT NULL DEFAULT '',
                "StoreCategory" TEXT NOT NULL DEFAULT '',
                "StoreAddress1" TEXT NOT NULL DEFAULT '',
                "StoreAddress2" TEXT NOT NULL DEFAULT '',
                "StoreCity" TEXT NOT NULL DEFAULT '',
                "StoreState" TEXT NOT NULL DEFAULT '',
                "StorePincode" TEXT NOT NULL DEFAULT '',
                "AccountHolderName" TEXT NOT NULL DEFAULT '',
                "AccountNumber" TEXT NOT NULL DEFAULT '',
                "IfscCode" TEXT NOT NULL DEFAULT '',
                "PanCardNumber" TEXT NOT NULL DEFAULT '',
                "AadhaarNumber" TEXT NOT NULL DEFAULT '',
                "AgreementsAccepted" INTEGER NOT NULL DEFAULT 0,
                "AgreementsAcceptedAt" TEXT NULL,
                "AgreementsVersion" TEXT NOT NULL DEFAULT '',
                "IsVerified" INTEGER NOT NULL DEFAULT 0,
                "Rating" TEXT NOT NULL DEFAULT '0',
                "CreatedAt" TEXT NOT NULL
            );
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Sellers_Email" ON "Sellers" ("Email");
            """);

        // PERSISTED ADMIN CREDENTIALS
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "AdminAccounts" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_AdminAccounts" PRIMARY KEY AUTOINCREMENT,
                "Email" TEXT NOT NULL,
                "PasswordHash" TEXT NOT NULL,
                "IsActive" INTEGER NOT NULL DEFAULT 1,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NOT NULL
            );
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_AdminAccounts_Email" ON "AdminAccounts" ("Email");
            """);

        // ROTATING USER AND SELLER REFRESH SESSIONS
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "RefreshTokens" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_RefreshTokens" PRIMARY KEY AUTOINCREMENT,
                "TokenHash" TEXT NOT NULL,
                "TokenType" TEXT NOT NULL,
                "UserId" INTEGER NULL,
                "SellerId" TEXT NULL,
                "CreatedAt" TEXT NOT NULL,
                "ExpiresAt" TEXT NOT NULL,
                "RevokedAt" TEXT NULL,
                "ReplacedByTokenHash" TEXT NULL,
                CONSTRAINT "FK_RefreshTokens_Users_UserId"
                    FOREIGN KEY ("UserId") REFERENCES "Users" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_RefreshTokens_Sellers_SellerId"
                    FOREIGN KEY ("SellerId") REFERENCES "Sellers" ("Id") ON DELETE CASCADE
            );
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_RefreshTokens_TokenHash" ON "RefreshTokens" ("TokenHash");
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS "IX_RefreshTokens_Owner" ON "RefreshTokens" ("TokenType", "UserId", "SellerId");
            """);
        // ADD RECENTLY VIEWED TABLE TO EXISTING SQLITE DATABASES
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "RecentlyViewedProducts" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_RecentlyViewedProducts" PRIMARY KEY AUTOINCREMENT,
                "UserId" INTEGER NOT NULL,
                "ProductId" INTEGER NOT NULL,
                "ViewedDate" TEXT NOT NULL,
                CONSTRAINT "FK_RecentlyViewedProducts_Users_UserId"
                    FOREIGN KEY ("UserId") REFERENCES "Users" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_RecentlyViewedProducts_Products_ProductId"
                    FOREIGN KEY ("ProductId") REFERENCES "Products" ("Id") ON DELETE CASCADE
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS
                "IX_RecentlyViewedProducts_UserId_ProductId"
            ON "RecentlyViewedProducts" ("UserId", "ProductId");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS
                "IX_RecentlyViewedProducts_ProductId"
            ON "RecentlyViewedProducts" ("ProductId");
            """);

        // ADD PRODUCT REVIEW TABLE TO EXISTING SQLITE DATABASES
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "ProductReviews" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_ProductReviews" PRIMARY KEY AUTOINCREMENT,
                "UserId" INTEGER NOT NULL,
                "ProductId" INTEGER NOT NULL,
                "OrderId" INTEGER NULL,
                "OrderItemId" INTEGER NULL,
                "Rating" INTEGER NOT NULL,
                "Comment" TEXT NOT NULL DEFAULT '',
                "ImageUrls" TEXT NOT NULL DEFAULT '',
                "IsVerifiedPurchase" INTEGER NOT NULL DEFAULT 1,
                "IsActive" INTEGER NOT NULL DEFAULT 1,
                "Status" TEXT NOT NULL DEFAULT 'Published',
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NOT NULL,
                CONSTRAINT "FK_ProductReviews_Users_UserId"
                    FOREIGN KEY ("UserId") REFERENCES "Users" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_ProductReviews_Products_ProductId"
                    FOREIGN KEY ("ProductId") REFERENCES "Products" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_ProductReviews_Orders_OrderId"
                    FOREIGN KEY ("OrderId") REFERENCES "Orders" ("Id") ON DELETE SET NULL,
                CONSTRAINT "FK_ProductReviews_OrderItems_OrderItemId"
                    FOREIGN KEY ("OrderItemId") REFERENCES "OrderItems" ("Id") ON DELETE SET NULL
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS
                "IX_ProductReviews_UserId_ProductId_OrderItemId"
            ON "ProductReviews" ("UserId", "ProductId", "OrderItemId");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS
                "IX_ProductReviews_ProductId"
            ON "ProductReviews" ("ProductId");
            """);

        // ADD PAYMENT MODE TABLE TO EXISTING SQLITE DATABASES
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "PaymentModes" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_PaymentModes" PRIMARY KEY AUTOINCREMENT,
                "Code" TEXT NOT NULL,
                "Name" TEXT NOT NULL,
                "Description" TEXT NOT NULL,
                "Icon" TEXT NOT NULL,
                "SortOrder" INTEGER NOT NULL,
                "IsActive" INTEGER NOT NULL
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS
                "IX_PaymentModes_Code"
            ON "PaymentModes" ("Code");
            """);

        // PERSISTED SCRATCH REWARDS: ONE SERVER-OWNED REWARD PER ORDER
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "UserRewards" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_UserRewards" PRIMARY KEY AUTOINCREMENT,
                "UserId" INTEGER NOT NULL,
                "OrderId" INTEGER NOT NULL,
                "RewardType" TEXT NOT NULL DEFAULT 'NoWin',
                "RewardTitle" TEXT NOT NULL DEFAULT 'Better luck next time',
                "RewardMessage" TEXT NOT NULL DEFAULT 'No reward this time. Thank you for shopping with FLEX.',
                "RewardDetails" TEXT NOT NULL DEFAULT '',
                "ImageKey" TEXT NOT NULL DEFAULT 'better-luck',
                "MinimumOrderAmount" TEXT NULL,
                "DiscountAmount" TEXT NULL,
                "DiscountPercent" TEXT NULL,
                "MaximumDiscountAmount" TEXT NULL,
                "Points" INTEGER NULL,
                "CouponCode" TEXT NULL,
                "Status" TEXT NOT NULL DEFAULT 'Available',
                "CreatedAt" TEXT NOT NULL,
                "RevealedAt" TEXT NULL,
                "ClaimedAt" TEXT NULL,
                "RedeemedOrderId" INTEGER NULL,
                "RedeemedAt" TEXT NULL,
                "ExpiresAt" TEXT NOT NULL,
                CONSTRAINT "FK_UserRewards_Users_UserId"
                    FOREIGN KEY ("UserId") REFERENCES "Users" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_UserRewards_Orders_OrderId"
                    FOREIGN KEY ("OrderId") REFERENCES "Orders" ("Id") ON DELETE CASCADE
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_UserRewards_OrderId"
            ON "UserRewards" ("OrderId");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_UserRewards_CouponCode"
            ON "UserRewards" ("CouponCode");
            """);

        await AddUserColumnIfMissingAsync(db, "FlexPoints", "INTEGER NOT NULL DEFAULT 0");
        await AddColumnIfMissingAsync(db, "Orders", "DiscountAmount", "TEXT NOT NULL DEFAULT '0'");
        await AddColumnIfMissingAsync(db, "Orders", "AppliedCouponCode", "TEXT NOT NULL DEFAULT ''");
        await AddColumnIfMissingAsync(db, "UserRewards", "RedeemedOrderId", "INTEGER NULL");
        await AddColumnIfMissingAsync(db, "UserRewards", "RedeemedAt", "TEXT NULL");

        // ADD REQUEST STATUS HISTORY TO EXISTING SQLITE DATABASES
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "OrderRequestStatusHistory" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_OrderRequestStatusHistory" PRIMARY KEY AUTOINCREMENT,
                "OrderRequestId" INTEGER NOT NULL,
                "Status" TEXT NOT NULL DEFAULT 'Requested',
                "StatusDate" TEXT NOT NULL,
                CONSTRAINT "FK_OrderRequestStatusHistory_OrderRequests_OrderRequestId"
                    FOREIGN KEY ("OrderRequestId") REFERENCES "OrderRequests" ("Id") ON DELETE CASCADE
            );
            """);


        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS
                "IX_OrderRequestStatusHistory_OrderRequestId_StatusDate"
            ON "OrderRequestStatusHistory" ("OrderRequestId", "StatusDate");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "Collections" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_Collections" PRIMARY KEY AUTOINCREMENT,
                "Slug" TEXT NOT NULL,
                "Name" TEXT NOT NULL,
                "Description" TEXT NOT NULL,
                "ImageUrl" TEXT NOT NULL,
                "Badge" TEXT NOT NULL,
                "Label" TEXT NOT NULL,
                "SortOrder" INTEGER NOT NULL,
                "IsActive" INTEGER NOT NULL
            ); 
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE UNIQUE INDEX IF NOT EXISTS
                "IX_Collections_Slug"
            ON "Collections" ("Slug");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "ProductCollections" (
                "ProductId" INTEGER NOT NULL,
                "CollectionId" INTEGER NOT NULL,
                "SortOrder" INTEGER NOT NULL,
                CONSTRAINT "PK_ProductCollections" PRIMARY KEY ("ProductId", "CollectionId"),
                CONSTRAINT "FK_ProductCollections_Products_ProductId"
                    FOREIGN KEY ("ProductId") REFERENCES "Products" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_ProductCollections_Collections_CollectionId"
                    FOREIGN KEY ("CollectionId") REFERENCES "Collections" ("Id") ON DELETE CASCADE
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS
                "IX_ProductCollections_CollectionId"
            ON "ProductCollections" ("CollectionId");
            """);

        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "OrderStatusHistory" (
                "Id" INTEGER NOT NULL CONSTRAINT "PK_OrderStatusHistory" PRIMARY KEY AUTOINCREMENT,
                "OrderId" INTEGER NOT NULL,
                "Status" TEXT NOT NULL DEFAULT 'Processing',
                "StatusDate" TEXT NOT NULL,
                CONSTRAINT "FK_OrderStatusHistory_Orders_OrderId"
                    FOREIGN KEY ("OrderId") REFERENCES "Orders" ("Id") ON DELETE CASCADE
            );
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE INDEX IF NOT EXISTS "IX_OrderStatusHistory_OrderId_StatusDate"
            ON "OrderStatusHistory" ("OrderId", "StatusDate");
            """);

        var ordersMissingStatusHistory = await db.Orders
            .Where(order => !db.OrderStatusHistory.Any(history => history.OrderId == order.Id))
            .Select(order => new { order.Id, order.Status, order.OrderDate })
            .ToListAsync();
        if (ordersMissingStatusHistory.Count > 0)
        {
            db.OrderStatusHistory.AddRange(ordersMissingStatusHistory.Select(order => new OrderStatusHistory
            {
                OrderId = order.Id,
                Status = string.IsNullOrWhiteSpace(order.Status) ? "Processing" : order.Status,
                StatusDate = order.OrderDate
            }));
            await db.SaveChangesAsync();
        }

        await db.Database.ExecuteSqlRawAsync("""
            UPDATE "Orders"
            SET "CourierPartner" = '',
                "TrackingId" = ''
            WHERE "CourierPartner" = 'DTDC Express'
               OR "TrackingId" LIKE 'DTDCFX%';
            """);

        await AddProductColumnIfMissingAsync(db, "Keywords", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "SellerId", "TEXT NULL");
        await AddProductColumnIfMissingAsync(db, "SizeQuantities", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "Currency", "TEXT NOT NULL DEFAULT 'INR'");
        await AddProductColumnIfMissingAsync(db, "SubCategoryName", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "GenericName", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "ManufactureDetails", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "PackerDetails", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "PackingQuantity", "INTEGER NOT NULL DEFAULT 1");
        await AddProductColumnIfMissingAsync(db, "Weight", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "Status", "TEXT NOT NULL DEFAULT 'Published'");
        await AddProductColumnIfMissingAsync(db, "Gender", "INTEGER NOT NULL DEFAULT 2");
        await RepairLegacyProductGenderAsync(db);
        await AddProductColumnIfMissingAsync(db, "Fit", "INTEGER NOT NULL DEFAULT 0");
        await AddProductColumnIfMissingAsync(db, "Material", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "Style", "TEXT NOT NULL DEFAULT ''");
        await AddProductColumnIfMissingAsync(db, "Season", "INTEGER NOT NULL DEFAULT 2");
        await AddProductColumnIfMissingAsync(db, "IsActive", "INTEGER NOT NULL DEFAULT 1");
        await AddProductColumnIfMissingAsync(db, "SortOrder", "INTEGER NOT NULL DEFAULT 0");
        await AddProductColumnIfMissingAsync(db, "IsTrending", "INTEGER NOT NULL DEFAULT 0");
        await AddProductColumnIfMissingAsync(db, "TrendingRank", "INTEGER NOT NULL DEFAULT 0");
        await AddUserColumnIfMissingAsync(db, "IsActive", "INTEGER NOT NULL DEFAULT 1");
        await AddSellerColumnIfMissingAsync(db, "IsActive", "INTEGER NOT NULL DEFAULT 1");
        await AddSellerColumnIfMissingAsync(db, "AgreementsAccepted", "INTEGER NOT NULL DEFAULT 0");
        await AddSellerColumnIfMissingAsync(db, "AgreementsAcceptedAt", "TEXT NULL");
        await AddSellerColumnIfMissingAsync(db, "AgreementsVersion", "TEXT NOT NULL DEFAULT ''");
        await AddOrderRequestColumnIfMissingAsync(db, "RefundReference", "TEXT NOT NULL DEFAULT ''");
        await AddOrderRequestColumnIfMissingAsync(db, "RefundProcessedDate", "TEXT NULL");
        await AddOrderRequestColumnIfMissingAsync(db, "RefundCompletedDate", "TEXT NULL");
        await AddOrderRequestColumnIfMissingAsync(db, "AdminNote", "TEXT NOT NULL DEFAULT ''");
        await AddOrderRequestHistoryColumnIfMissingAsync(db, "ActorRole", "TEXT NOT NULL DEFAULT 'System'");
        await AddOrderRequestHistoryColumnIfMissingAsync(db, "Note", "TEXT NOT NULL DEFAULT ''");
        await AddAddressColumnIfMissingAsync(db, "LabelColor", "TEXT NOT NULL DEFAULT 'green'");
        await db.Database.ExecuteSqlRawAsync("""
            UPDATE "Addresses"
            SET "LabelColor" = CASE LOWER("Label")
                WHEN 'work' THEN 'blue'
                WHEN 'gym' THEN 'orange'
                WHEN 'company' THEN 'purple'
                WHEN 'studio' THEN 'yellow'
                WHEN 'parents' THEN 'rose'
                WHEN 'other' THEN 'slate'
                ELSE 'green'
            END;
            """);

        // EXISTING DEMO PRODUCTS USED OLD STATIC RATINGS.
        // RESET PRODUCTS WITH NO ACTIVE REVIEWS SO THE UI SHOWS 0 BY DEFAULT.
        await db.Database.ExecuteSqlRawAsync("""
            UPDATE "Products"
            SET "Rating" = 0,
                "ReviewCount" = 0
            WHERE NOT EXISTS (
                SELECT 1
                FROM "ProductReviews"
                WHERE "ProductReviews"."ProductId" = "Products"."Id"
                  AND "ProductReviews"."IsActive" = 1
                  AND "ProductReviews"."Status" = 'Published'
            );
            """);

    }

    private static async Task RepairLegacyProductGenderAsync(ApplicationDbContext db)
    {
        // Gender was introduced after the original demo catalog. SQLite assigned its default
        // enum value (Unisex) to those rows, so repair only the first time and keep ambiguous names Unisex.
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "__FlexDatabaseMigrations" (
                "Name" TEXT NOT NULL CONSTRAINT "PK___FlexDatabaseMigrations" PRIMARY KEY,
                "AppliedAt" TEXT NOT NULL
            );
            """);

        await db.Database.ExecuteSqlRawAsync("""
            UPDATE "Products"
            SET "Gender" = CASE
                WHEN LOWER("Name") LIKE '%unisex%'
                  OR (LOWER("Name") LIKE '%men%' AND LOWER("Name") LIKE '%women%') THEN 2
                WHEN LOWER("Name") LIKE '%women%' THEN 1
                WHEN LOWER("Name") LIKE '%men%' THEN 0
                ELSE "Gender"
            END
            WHERE "Gender" = 2
              AND NOT EXISTS (
                  SELECT 1
                  FROM "__FlexDatabaseMigrations"
                  WHERE "Name" = 'repair-legacy-product-gender-v1'
              );

            INSERT OR IGNORE INTO "__FlexDatabaseMigrations" ("Name", "AppliedAt")
            VALUES ('repair-legacy-product-gender-v1', CURRENT_TIMESTAMP);
            """);
    }

    private static async Task AddProductColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;

        if (shouldClose)
        {
            await connection.OpenAsync();
        }

        try
        {
            var exists = false;

            await using (var command = connection.CreateCommand())
            {
                command.CommandText = "PRAGMA table_info(\"Products\");";

                await using var reader = await command.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    if (string.Equals(reader["name"]?.ToString(), columnName, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
            }

            if (exists)
            {
                return;
            }

            await using var alterCommand = connection.CreateCommand();
            alterCommand.CommandText = $"""ALTER TABLE "Products" ADD COLUMN "{columnName}" {columnDefinition};""";
            await alterCommand.ExecuteNonQueryAsync();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task AddAddressColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;

        if (shouldClose)
        {
            await connection.OpenAsync();
        }

        try
        {
            var exists = false;

            await using (var command = connection.CreateCommand())
            {
                command.CommandText = "PRAGMA table_info(\"Addresses\");";

                await using var reader = await command.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    if (string.Equals(reader["name"]?.ToString(), columnName, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
            }

            if (exists)
            {
                return;
            }

            await using var alterCommand = connection.CreateCommand();
            alterCommand.CommandText = $"ALTER TABLE \"Addresses\" ADD COLUMN \"{columnName}\" {columnDefinition};";
            await alterCommand.ExecuteNonQueryAsync();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task AddOrderRequestColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
        => await AddColumnIfMissingAsync(db, "OrderRequests", columnName, columnDefinition);

    private static async Task AddOrderRequestHistoryColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
        => await AddColumnIfMissingAsync(db, "OrderRequestStatusHistory", columnName, columnDefinition);

    private static async Task AddUserColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
        => await AddColumnIfMissingAsync(db, "Users", columnName, columnDefinition);

    private static async Task AddSellerColumnIfMissingAsync(ApplicationDbContext db, string columnName, string columnDefinition)
        => await AddColumnIfMissingAsync(db, "Sellers", columnName, columnDefinition);

    private static async Task AddColumnIfMissingAsync(ApplicationDbContext db, string tableName, string columnName, string columnDefinition)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose) await connection.OpenAsync();
        try
        {
            var exists = false;
            await using (var command = connection.CreateCommand())
            {
                command.CommandText = $"PRAGMA table_info(\"{tableName}\");";
                await using var reader = await command.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    if (string.Equals(reader["name"]?.ToString(), columnName, StringComparison.OrdinalIgnoreCase))
                    {
                        exists = true;
                        break;
                    }
                }
            }
            if (!exists)
            {
                await using var alterCommand = connection.CreateCommand();
                alterCommand.CommandText = $"ALTER TABLE \"{tableName}\" ADD COLUMN \"{columnName}\" {columnDefinition};";
                await alterCommand.ExecuteNonQueryAsync();
            }
        }
        finally
        {
            if (shouldClose) await connection.CloseAsync();
        }
    }
}
