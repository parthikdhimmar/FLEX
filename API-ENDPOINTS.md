# FLEX API Endpoints

## Authentication
- `POST /api/auth/signup`
- `POST /api/auth/login`

## Products and categories
- `GET /api/categories`
- `POST /api/categories`
- `PUT /api/categories/{id}`
- `DELETE /api/categories/{id}`
- `GET /api/products`
- `GET /api/products/{idOrSlug}`
- `POST /api/products`
- `PUT /api/products/{id}`
- `DELETE /api/products/{id}`

## Collections

- `GET /api/collections`
- `GET /api/collections/{slug}`
- `GET /api/collections/{slug}/products`
- `POST /api/collections`
- `PUT /api/collections/{id}`
- `PUT /api/collections/{id}/products`
- `DELETE /api/collections/{id}`

Collection create and update requests accept `productIds`. The API stores those
assignments in `ProductCollections`, allowing one product to appear in multiple
collections or in none.

Product filters:
- `?category=Men`
- `?category=Women`
- `?category=Jackets`
- `?search=jacket`
- `?newOnly=true`
- `?featured=true`
- `?trending=true` returns every active product marked `IsTrending`, ordered by `TrendingRank`, then rating and review count. The frontend carousel shows five at a time and arrows reveal the rest.

Product create and update requests include:
- `IsTrending`: set `true` to include a product on the Trending page.
- `TrendingRank`: use a positive number for the display order; `1` is shown first. Use `0` for an unranked trending product.

## Seller Studio

- `POST /api/sellers/register`
- `POST /api/sellers/login`
- `GET /api/sellers` lists registered sellers and their real string IDs
- `GET /api/sellers/{sellerId}`
- `GET /api/sellers/{sellerId}/dashboard`
- `GET /api/sellers/{sellerId}/products`
- `POST /api/sellers/{sellerId}/products`
- `PUT /api/sellers/{sellerId}/products/{productId}`
- `DELETE /api/sellers/{sellerId}/products/{productId}` archives the product
- `GET /api/sellers/{sellerId}/orders`

Seller-created products are returned by the public product endpoints with
`seller`, `sellerId`, `sizeQuantities`, `productInformation`, `currency`,
`subCategoryName`, and `status`. The seller workspace runs at
`http://localhost:3001`; the customer storefront remains at
`http://localhost:3000`.

## User account
- `GET /api/users/{userId}/profile`
- `PUT /api/users/{userId}/profile`
- `GET /api/users/{userId}/addresses`
- `POST /api/users/{userId}/addresses`
- `PUT /api/users/{userId}/addresses/{id}`
- `DELETE /api/users/{userId}/addresses/{id}`

## Favorites
- `GET /api/users/{userId}/favorites`
- `POST /api/users/{userId}/favorites`
- `DELETE /api/users/{userId}/favorites/{productId}`

## Cart
- `GET /api/users/{userId}/cart`
- `POST /api/users/{userId}/cart`
- `PUT /api/users/{userId}/cart/{id}`
- `DELETE /api/users/{userId}/cart/{id}`

## Orders
- `GET /api/users/{userId}/orders`
- `GET /api/orders/{id}`
- `GET /api/orders/{id}/tracking`

## Cancellation and returns
- `POST /api/order-requests/cancel`
- `POST /api/order-requests/return`
- `GET /api/order-requests/user/{userId}`
- `PUT /api/order-requests/{id}/status`

## Support and uploads
- `POST /api/support`
- `GET /api/support`
- `POST /api/files/upload`

## Recently viewed products (JWT required)
- `GET /api/recently-viewed`
- `POST /api/recently-viewed`
- `POST /api/recently-viewed/merge`
- `DELETE /api/recently-viewed`

The API reads the current user ID from the JWT token. The frontend does not send a user ID for these endpoints. Lists are newest-first, unique by product and limited to 10 records.

## Payment modes and checkout
- `GET /api/payment-modes`
- `GET /api/payment-modes/checkout` — JWT required
- `POST /api/payment-modes/checkout` — JWT required

Checkout validates the logged-in user's address, cart, selected payment mode and available product stock before creating the order.
