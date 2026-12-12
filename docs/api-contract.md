# Urban Sole API Contract

**Status:** Catalog v1 implemented. Orders and inventory design reviewed.
**Updated:** 2026-11-15

This document separates the API already used by the storefront from proposed additions. Existing routes remain compatible while new capabilities are introduced under `/api/v1`.

## Current API

The current API is implemented by `products-api.mjs` and `checkout-api.mjs`, routed by `server.mjs`. JSON responses use `Cache-Control: no-store`. Current errors use `{ "message": "..." }`.

| Method and path | Current behavior |
|---|---|
| `GET /api/products` | Returns the complete product collection as an array, sorted by product ID. |
| `GET /api/product?id={id}` | Returns one product. Invalid IDs return 400; missing products return 404. |
| `GET /api/auth` | Returns `{ "user": null }` or the signed-in user's public name and email. |
| `POST /api/register` | Creates an account and session. Request fields: `name`, `email`, `password`. |
| `POST /api/login` | Signs in and creates a session. Request fields: `email`, `password`. |
| `POST /api/logout` | Deletes the current session and clears its cookie. |
| `POST /api/paymentcod` | Creates an authenticated COD order after checking the current product, size, price, expected total, and idempotency key. |

The session cookie is `HttpOnly`, `SameSite=Strict`, and valid for seven days. `COOKIE_SECURE=1` adds `Secure`. Mutating checkout requests require JSON and reject cross-site origins. The order endpoint uses a client `requestId` for idempotency and returns `{ id, total, paymentMethod, paymentStatus, status }`.

The storefront currently consumes the array response from `GET /api/products`; keep that response unchanged during the first API expansion.

## Shared rules for new `/api/v1` routes

- Use JSON with UTF-8 and a stable error shape: `{ "error": { "code": "...", "message": "..." } }`.
- Validate query and body fields at the API boundary. Reject unknown or malformed values with 400; do not silently coerce IDs, prices, quantities, or sizes.
- Keep product prices, order totals, account identity, and inventory authoritative on the server.
- Return only public DTO fields. Never expose password hashes, salts, session digests, database IDs that are not public product IDs, or internal supplier credentials.
- Preserve existing routes until the frontend has migrated and compatibility has been checked.
- Use explicit database indexes/migrations for new query and uniqueness requirements; do not assume seed data creates production indexes.

## Catalog v1

### `GET /api/v1/products`

Query parameters:

| Parameter | Meaning | Limit |
|---|---|---|
| `q` | Search product name, brand, and model ID | 120 characters |
| `brand`, `category`, `audience` | Exact filters | One value each |
| `size` | Exact available size filter | 20 characters |
| `minPrice`, `maxPrice` | Inclusive VND price range | Safe non-negative integers |
| `limit` | Page size | Default 20, maximum 50 |
| `cursor` | Opaque continuation token | Validated by the server |

Response:

```json
{
  "items": [
    {
      "id": "cw2288-111",
      "name": "Example shoe",
      "brand": "adidas",
      "category": "originals",
      "price": 2500000,
      "image": "/images/example.webp",
      "sizes": ["40", "41"],
      "sizeUnit": "EU",
      "soldOut": false
    }
  ],
  "nextCursor": null
}
```

The exact public fields should follow the existing product data. Pagination must have deterministic ordering and must not require returning the whole catalog or calculating an expensive total count.

### `GET /api/v1/products/{id}`

Returns the same public product DTO as the catalog. Return 404 for an unknown product. Keep `GET /api/product?id=...` working for the existing client during migration.

## Proposed order and inventory slice

Keep `POST /api/paymentcod` compatible while preparing `/api/v1/orders`. New order creation must require an authenticated customer, a valid idempotency key, recipient details, and item IDs/sizes/quantities. The server resolves prices and totals from MongoDB; client-supplied values are only stale-cart checks and never become authoritative.

The [COD orders and inventory design](orders-inventory-design.md) defines variant keys, atomic reservation, allowed order transitions, and compatibility for legacy orders. The existing COD checkout continues to run while the inventory-backed API awaits implementation.

## Roles and task boundaries

- **Codex — External Tech Lead:** maintain this contract, define acceptance criteria and dependencies, review diffs, and coordinate integration.
- **Antigravity (`antigravity-cli`):** catalog DTO, filtering, pagination, and search. Initial implementation scope: `products-api.mjs` and a dedicated catalog module if needed.
- **Copilot (`copilot-cli`):** account/order lifecycle and variant inventory after its Agent status permits automatic dispatch. Initial scope: `checkout-api.mjs` and a dedicated order module if needed.
- Keep the two implementation scopes separate. Changes to shared routing in `server.mjs` should be a small, separately reviewed integration step.

## Next implementation steps

1. Implement order creation, reads, and cancellation against the reviewed design. Exercise the transaction path against a disposable MongoDB replica set.
2. Add admin catalog and order operations after defining staff authorization.
3. Plan deployment, indexes, backups, structured logs, health and readiness checks, and a staged release after the API behaviors stabilize.
