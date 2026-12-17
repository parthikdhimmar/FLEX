# FLEX Store

FLEX is a full-stack clothing storefront built with Next.js 16, React 19,
ASP.NET Core 8, Entity Framework Core, SQLite, JWT authentication, and Swagger.

The original animated homepage is still powered by `frontend/content/home.html`
and `frontend/public/legacy.js`. Store, collection, product, checkout, and account
pages use the React application and ASP.NET Core API.

## Project Structure

```text
.
|-- backend/
|   `-- FlexAPI/
|       |-- Controllers/       HTTP endpoints
|       |-- Data/              EF Core context and database upgrades
|       |-- DTOs/              API request and response contracts
|       |-- Middleware/        API exception handling
|       |-- Models/            Domain entities and enums
|       |-- Services/          Mapping, passwords, uploads, and tokens
|       |-- wwwroot/uploads/   User-uploaded images
|       |-- Program.cs         API composition root
|       `-- flex-store.db      Local SQLite data
|-- frontend/
|   |-- content/               Preserved homepage HTML
|   |-- public/                Static images and legacy homepage script
|   `-- src/
|       |-- app/               Next.js routes and global styles
|       |-- components/        Shared UI and storefront components
|       |-- features/          Feature-specific API modules
|       |-- hooks/             Shared React hooks
|       |-- lib/               Auth, API, events, and collection helpers
|       `-- services/api/      Domain HTTP service modules
|-- sellerfrontend/             Seller-only Next.js workspace (port 3001)
|   |-- app/                    Login, onboarding, dashboard, products, orders
|   |-- components/             Seller shell and navigation
|   |-- lib/                    Seller API client and formatting
|   `-- package.json
|-- API-ENDPOINTS.md
|-- start-flex-full.bat
|-- start-seller.bat
`-- start-flex.bat
```

Generated folders such as `node_modules`, `.next`, `bin`, `obj`, `.build-*`,
and `.codex-build` are ignored and are not part of the source architecture.

## Run On Windows

Use `start-flex-full.bat`, or start each application manually. Use
`start-flex.bat` for only the customer storefront and `start-seller.bat` for
only Seller Studio.

Backend:

```powershell
cd backend\FlexAPI
dotnet restore
dotnet run --urls http://localhost:5000
```

Frontend:

```powershell
cd frontend
npm ci
npm run dev -- -p 3000
```

Seller frontend:

```powershell
cd sellerfrontend
npm ci
npm run dev -- -p 3001
```

- Storefront: `http://localhost:3000`
- Seller Studio: `http://localhost:3001`
- Swagger: `http://localhost:5000/swagger`
- API: `http://localhost:5000/api`

Create an account through `/create-account`, then sign in through `/login`.

## Collections

Collections are API and database records, not a hardcoded frontend product list.
The six showcase cards come from `GET /api/collections`, and each detail route
loads only products assigned to that collection.

The relationship is many-to-many:

```text
Products <-> ProductCollections <-> Collections
```

Manage collection metadata and product assignments through the collection
endpoints in Swagger. A product with no collection assignment remains available
in the main shop but does not appear on a collection detail page.

## Data And Uploads

The checked-in `backend/FlexAPI/flex-store.db` contains the current local store
data. Startup applies additive schema upgrades without replacing that database.
Return-request uploads are stored in `backend/FlexAPI/wwwroot/uploads` and accept
up to three JPG, PNG, or WEBP images, with a 5 MB limit per image.

Frontend API configuration is read from `frontend/.env.local`:

```text
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## Verification

```powershell
cd frontend
npm run build

cd ..\backend\FlexAPI
dotnet build

cd ..\..\sellerfrontend
npm run build
```
