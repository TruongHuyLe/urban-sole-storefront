# COD orders and per-size inventory design

**Status:** Reviewed design for the implementation task.

**Scope:** Customer COD orders, per-size stock reservations, and migration from the existing `POST /api/paymentcod` flow.

## Existing behavior and decisions

`checkout-api.mjs` authenticates orders with the seven-day session cookie and derives the order `_id` from the signed-in user plus `requestId`. It validates recipient details, unique `(id, size)` lines, quantity, catalog size and price, and `expectedTotal`, then inserts a `pending`, `unpaid` order into `storefront_orders`. A repeated key with the same fingerprint returns the prior order; a changed payload conflicts. It does not reserve stock. Catalog `sizes` and `soldOut` are the only current availability fields; neither records a per-size quantity.

The v1 route must make order creation and every line's stock reservation one atomic unit. Order prices, identity, and stock remain server-authoritative. COD is the only payment method. Keep the existing route and its response shape during client migration, but route it through the same reservation service once inventory-backed ordering is enabled.

## Customer API contract

All routes use JSON, `Cache-Control: no-store`, the existing session cookie, and the existing same-origin checks for mutations. The authenticated account is always derived from the session; a request body must not select a customer. For every read, query by both order ID and authenticated `userId`; return the same 404 for a missing order and another customer's order. Never return internal database IDs, session details, idempotency hashes, movement records, or stock counters.

### `POST /api/v1/orders`

Requires an authenticated customer and an `Idempotency-Key` header containing a UUID. A missing or invalid key is a 400. Reject unknown fields and malformed values at the boundary. The initial request shape is:

~~~json
{
  "recipient": {
    "name": "Sample Customer",
    "phone": "0912345678",
    "address": "10 Sample Street, District 1"
  },
  "items": [
    { "productId": "cw2288-111", "size": "40", "quantity": 1 }
  ],
  "expectedTotal": 2500000
}
~~~

`expectedTotal` is an optional non-negative safe integer used only as a stale-cart check. The server loads the product and price from `storefront_products`, checks that the requested size is a catalog variant, reads its inventory record, and computes all snapshots and totals. It never accepts client prices or payment status. Validate 1–50 distinct product/size lines, quantities 1–10, bounded recipient fields, product ID syntax, and exact size strings; do not coerce IDs, sizes, or quantities. A missing inventory record is unavailable stock, not implicit infinite stock.

First creation returns 201; a replay with the same key and canonical payload returns 200 with the same order DTO. Reuse of the key with a different recipient, lines, or expected total returns 409. The public order DTO is:

~~~json
{
  "id": "opaque-order-id",
  "status": "pending",
  "paymentMethod": "cod",
  "paymentStatus": "unpaid",
  "currency": "VND",
  "total": 2500000,
  "createdAt": "2026-11-15T12:00:00.000Z",
  "updatedAt": "2026-11-15T12:00:00.000Z",
  "recipient": {
    "name": "Sample Customer",
    "phone": "0912345678",
    "address": "10 Sample Street, District 1"
  },
  "items": [
    {
      "productId": "cw2288-111",
      "name": "Example shoe",
      "brand": "adidas",
      "size": "40",
      "sizeUnit": "EU",
      "quantity": 1,
      "unitPrice": 2500000,
      "lineTotal": 2500000
    }
  ]
}
~~~

Recipient contact details are returned only to the owning customer (and later to explicitly authorized fulfillment staff). The DTO omits `userId`, internal `_id` when it differs from public `id`, `fingerprint`, `inventoryState`, and all inventory quantities.

### `GET /api/v1/orders/{id}`

Requires an authenticated customer and returns the same DTO only when the order belongs to that customer. Use 404 for unknown IDs and IDs owned by someone else to avoid confirming another customer's order.

### `POST /api/v1/orders/{id}/cancel`

Requires the owning customer. A customer may cancel an order in `pending` or `confirmed`; later cancellation is a 409 because fulfillment has started. Cancellation changes the status and releases the reservation in the same transaction. Staff-only transitions require a separately defined staff identity and authorization contract; do not expose them through customer routes.

### Errors

Use the v1 error envelope from `docs/api-contract.md`: `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | Codes and cases |
|---|---|
| 400 | `INVALID_REQUEST`, malformed body, unknown field, invalid idempotency key |
| 401 | `AUTH_REQUIRED` |
| 404 | `ORDER_NOT_FOUND`, including an order owned by another customer |
| 409 | `IDEMPOTENCY_CONFLICT`, `PRICE_CHANGED`, `VARIANT_UNAVAILABLE`, `OUT_OF_STOCK`, or `INVALID_TRANSITION` |
| 503 | `INVENTORY_UNAVAILABLE` or retryable database/transaction failure; retry with the same key |

## Order and payment lifecycle

`status` tracks fulfillment. `paymentStatus` tracks COD collection separately. Each order also has an internal `inventoryState`; it is never part of the customer DTO.

| Order state | Meaning and allowed next state |
|---|---|
| `pending` | Created with all lines reserved; COD unpaid. Owner can cancel; authorized staff can confirm or cancel. |
| `confirmed` | Accepted for fulfillment; stock remains reserved. Owner can cancel; authorized staff can move to `processing` or cancel. |
| `processing` | Being picked/packed; staff can ship or cancel before carrier handoff. |
| `shipped` | Handed to carrier. Staff can mark `delivered` or `returned_to_sender`. |
| `delivered` | Terminal fulfillment state. COD becomes `paid` only when collection is recorded. |
| `cancelled` | Terminal. Reservation released once if it was still reserved. |
| `returned_to_sender` | Terminal order outcome after carrier return; stock is restocked only after warehouse receipt and inspection. |

Allowed transitions are `pending → confirmed | cancelled`, `confirmed → processing | cancelled`, `processing → shipped | cancelled`, and `shipped → delivered | returned_to_sender`. No other status update is valid. Payment transitions are `unpaid → paid` on recorded COD collection. Refunds/returns after delivery require a separately designed returns and refund flow; they must not be inferred from a status edit. The initial API creates and reads orders and allows owner cancellation; staff transition endpoints remain out of scope until staff authorization exists.

Internal inventory states are `reserved`, `released`, `committed`, `return_pending`, `returned`, `not_restockable`, and `legacy_untracked`. Creation sets `reserved`. Pre-shipment cancellation changes `reserved → released`. Shipping changes `reserved → committed` while stock leaves sellable on-hand. A returned-to-sender parcel changes `committed → return_pending`; only an inspected, resellable return changes `return_pending → returned` and adds stock. Damaged/non-resellable goods become `not_restockable`. These guarded transitions and their movement rows make cancellation, shipment, and restock safe to retry.

## Variant data model and indexes

Keep catalog metadata in `storefront_products`. A catalog size says that a variant exists; it does not establish quantity. Store operational quantity separately in `storefront_inventory`:

~~~js
{
  _id: ObjectId,
  productId: "cw2288-111",       // public product ID, matching storefront_products._id
  sizeUnit: "EU",               // copied from the product at stock import
  size: "40",                   // exact canonical catalog string
  onHand: 8,                     // sellable physical units, non-negative integer
  reserved: 2,                   // units held by active orders
  available: 6,                  // maintained invariant: onHand - reserved
  updatedAt: Date
}
~~~

The unique variant key is `(productId, sizeUnit, size)`. Resolve the unit from the catalog on the server and keep size as a string so half sizes and source-specific labels keep their meaning. Leave products with an unverified size unit unavailable for inventory-backed checkout until their variant data is corrected. Validate all counters as non-negative safe integers and maintain `available = onHand - reserved` in every write. Missing variant documents have zero sellable quantity. Product `soldOut: true` also blocks checkout until catalog data is corrected.

Record every committed stock delta in `storefront_inventory_movements`, with an immutable deterministic event ID used as `_id`, `orderId`, `eventType`, variant key, `deltaOnHand`, `deltaReserved`, and `createdAt`. Use one unique event ID per order, transition, and line. For opening stock, use an ID per migration batch and variant. Use the ledger for audit and reconciliation.

Create indexes explicitly before enabling writes:

| Collection | Index | Purpose |
|---|---|---|
| `storefront_inventory` | unique `{ productId: 1, sizeUnit: 1, size: 1 }` | One stock row per canonical size variant |
| `storefront_orders` | unique `{ userId: 1, idempotencyKeyHash: 1 }`, partial on string `idempotencyKeyHash` | One order per customer's key; partial filter permits legacy documents without the field |
| `storefront_orders` | `{ userId: 1, createdAt: -1, _id: -1 }` | Customer-owned order history/read path |
| `storefront_inventory_movements` | unique `{ _id: 1 }` | Idempotent stock movement event IDs |
| `storefront_inventory_movements` | `{ productId: 1, sizeUnit: 1, size: 1, createdAt: 1 }` | Per-variant reconciliation |

Continue to use a stable, opaque order ID. To preserve the current implementation's idempotency behavior, a shared order service may derive the order ID from the authenticated user and the UUID key, while persisting only a hash of the key. Both the legacy route and v1 route must use the same idempotency namespace and unique index.

## Atomic reservation and exactly-once stock effects

Use a MongoDB multi-document transaction for the order, each affected variant row, and its movement rows. Configure transaction reads against the primary, snapshot read concern, and majority write concern. The transaction callback should:

1. Normalize and fingerprint the request (including recipient, sorted distinct lines, quantities, and expected total). Look up the user's idempotency key. Return the prior order for the same fingerprint; reject a different fingerprint with 409.
2. Load products and authoritative prices inside the session; verify product status and exact size; compute line snapshots and total. Reject a supplied `expectedTotal` that no longer matches.
3. Insert the order with `status: pending`, `paymentStatus: unpaid`, and `inventoryState: reserved` in the transaction.
4. Sort variant keys deterministically. For each line, conditionally update its row only where `available >= quantity`, with `$inc: { available: -quantity, reserved: quantity }`. Do not upsert. If a row is missing or the conditional update matches nothing, abort the transaction and return the appropriate 409.
5. Insert one deterministic `reserve` movement per line in the same transaction.
6. Commit. Return the public DTO only after commit.

MongoDB's atomic conditional update prevents two concurrent buyers from taking the same last unit. The transaction makes the whole multi-line order all-or-nothing: if any line fails, no order, counter change, or movement commits. Enforce unique indexes before traffic is enabled; do not depend on seed data or application-only checks for uniqueness.

Use a conditional compare-and-set on the order's current `inventoryState` in the same transaction as the stock updates and movement insert. For cancellation, only a successful `reserved → released` transition may update each variant with `$inc: { available: quantity, reserved: -quantity }`. For shipping, only `reserved → committed` may apply `$inc: { onHand: -quantity, reserved: -quantity }`; available remains unchanged. For an inspected resellable return, only `return_pending → returned` may apply `$inc: { onHand: quantity, available: quantity }`. Add the corresponding uniquely keyed movement rows. If a retry finds the target state already reached, return the current order without applying stock deltas again. If it finds a different state, return 409. Never release stock for `committed` orders or restock a cancellation twice.

Use the Node driver's transaction callback API (`withTransaction`) so transient transaction errors retry the callback and unknown commit results retry commit. Keep callback work deterministic and database-only: do not send SMS, call a carrier, or perform another external side effect inside it. If the request times out or the client loses the response, retry with the same idempotency key; the persisted order resolves whether the first attempt committed. If a database error remains after driver retries, return 503 and let the same-key retry resolve it. Do not fall back to sequential decrements plus best-effort compensation: that can expose partial reservations and cannot guarantee multi-item atomicity.

If two concurrent requests race on the same new key and one gets the unique-index duplicate-key error, read the winning order after abort, compare its fingerprint, and return its DTO only for a matching payload; otherwise return 409. This handles the race where neither request saw the order during its initial lookup.

Reconciliation should compare each inventory row with its opening-stock event plus the sum of committed movement deltas. Alert and stop affected reservations when the balance disagrees; do not automatically rewrite balances from an incomplete legacy history. A repair must use a reviewed migration/adjustment event with a unique ID and audit record.

## Migration and rollout

1. Back up the development/deployment database and deploy explicit index creation as a migration. Verify required indexes and transaction support before enabling inventory-backed ordering.
2. Import per-size quantities from an explicit, reviewed stock count. Catalog `sizes` and `soldOut` cannot be translated into quantities. Create rows for known variants with zero stock until a trusted count is available; do not default stock to one or infer it from existing orders.
3. Treat existing `storefront_orders` that lack `inventoryState` as `legacy_untracked`. Historical delivered/cancelled orders receive no stock adjustment. Freeze or manually reconcile active legacy orders at cutover. If an active order is carried forward, reserve its lines once in an idempotent migration transaction and mark it `reserved`; if it is not carried forward, resolve/cancel it operationally before cutover. Do not both subtract it from imported available stock and replay a reservation. Never make legacy orders eligible for release/ship stock mutations until their state is explicitly reconciled.
4. Keep `POST /api/paymentcod` request and response compatible: map legacy `items: [{ id, size, quantity }]`, body `requestId`, recipient fields, and `expectedTotal` into the shared order service; preserve its response `{ id, total, paymentMethod, paymentStatus, status }` and current `{ message }` error shape. Continue requiring the existing authenticated session. After cutover, the route must reserve stock through the same transaction as v1 and use the same user/key idempotency record. If a legacy client submits an unavailable variant, return the legacy-compatible 409; never accept an unreserved order just to preserve old behavior.
5. Roll out v1 and the adapter together behind the inventory readiness gate. Monitor duplicate-key conflicts, transaction failures, out-of-stock responses, and ledger/balance reconciliation before removing the legacy route in a separate client migration.

For retries of orders created before cutover, look up the existing order by the original ID digest of the authenticated user and request key. Compare it using the original fingerprint format from `checkout-api.mjs`, which excludes `expectedTotal`. Return the existing order for a match without reserving stock again. For new orders, write a fingerprint version and hash the same canonical payload for both routes, including `expectedTotal` when supplied. Before publishing, test an old order replay and a replay through both routes for the same post-cutover order.

## Deployment and local development prerequisites

The README default `mongodb://127.0.0.1:27017/urban_sole` does not identify a replica set and may point at a standalone MongoDB process. MongoDB standalone deployments do not support multi-document transactions; transactions require a replica set or sharded cluster. MongoDB documents minimum feature compatibility versions of 4.0 for replica-set transactions and 4.2 for sharded transactions; use a currently supported server release rather than targeting those historical minimums. Production must use a supported, highly available replica set (or sharded cluster) with majority writes. A one-member local replica set is sufficient to exercise transaction behavior but provides no failover or production availability.

Before implementing or exercising checkout locally:

1. Run a local MongoDB server configured with `replication.replSetName: rs0`, initialize it once with `rs.initiate()`, and verify `rs.status()` reports a primary. Take a backup before converting any existing standalone data directory.
2. Set `.env` `CONNECT_DB` to `mongodb://localhost:27017/urban_sole?replicaSet=rs0` (or the matching replica-set member name). Ensure the advertised member hostname is reachable by the app.
3. Verify the server's transaction feature compatibility and that `hello` reports `setName: "rs0"`; create the indexes and seed only synthetic catalog/stock/order data for development checks.
4. At startup/readiness, verify a replica set or sharded deployment is available and the required indexes exist. If not, mark inventory checkout unavailable and return 503. Keep catalog/auth development usable, but do not create inventory-backed orders on a standalone server.

If local development cannot meet these requirements, use a transaction-capable disposable replica set for checkout checks or a clearly isolated repository test double. A standalone-only fallback may not claim to prove oversell protection and must not write accepted orders or stock counters.

## Implementation verification gate

Before enabling the route, add focused tests with synthetic records for: a multi-line request where the final line is unavailable leaves no order or stock movement; two concurrent requests for the last unit yield exactly one reservation; same-key/same-payload retry creates one order and one movement per line; same-key/different-payload returns 409; another customer cannot read or cancel the order; repeated cancellation/shipment/return events change stock once; unknown variants fail closed; and startup rejects standalone MongoDB. Exercise the transaction path against a replica set, not a standalone test database.

## References

- [MongoDB transaction requirements and production considerations](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)
- [MongoDB Node.js driver transaction API and retry behavior](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/)
- [Convert a standalone self-managed mongod to a replica set](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/)
