# FLEX Seller Studio

Seller-only Next.js application. It runs separately from the customer storefront:

```powershell
cd sellerfrontend
npm install
npm run dev -- -p 3001
```

Open `http://localhost:3001`. The app uses the shared ASP.NET Core API at
`http://localhost:5000/api`.

## Routes

- `/login` and `/register`: seller access
- `/dashboard`: revenue, order, inventory and catalog overview
- `/products`: seller catalog and archive action
- `/products/new`: product listing form with per-size quantities
- `/orders`: seller order lines and fulfilment status

The browser stores only the seller summary and id in `localStorage` for this
prototype. Sensitive payout fields are accepted by the API but are never
returned in the public seller summary or product response. Production should
replace this prototype session with JWT authentication and server-side claims.
