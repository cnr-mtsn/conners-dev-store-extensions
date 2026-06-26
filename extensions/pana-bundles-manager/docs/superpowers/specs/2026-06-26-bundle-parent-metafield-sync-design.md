# Bundle → Parent-Variant Metafield Sync — Design

**Date:** 2026-06-26
**Status:** Approved (design)
**Extends:** `2026-06-26-pana-bundles-manager-design.md`

## Summary

The Pana Bundles Manager stores each bundle as a graph of metaobjects
(Bundle → Bundle Items → Discount). A separate Shopify **Discount Function**
needs to detect, at cart/checkout time, when a bundle's **parent** product
variant is in the cart and apply the bundle's discount to its children. A
Function cannot cheaply traverse metaobject reference graphs at runtime, so we
denormalize each bundle into a single **`json` metafield on the parent item's
ProductVariant**: `custom.bundle_json`.

This document covers **only** keeping that variant metafield in sync with the
bundle metaobjects on create, edit, and delete. The CRUD UI and metaobject
orchestration already exist (see the extends doc). The Function's runtime logic
is out of scope here; this defines the data contract it will consume.

## The contract

- **Metafield:** namespace `custom`, key `bundle_json`, type `json`.
- **Owner resource:** the **parent** Bundle Item's `ProductVariant`.
- **Invariant:** exactly one variant carries `custom.bundle_json` per bundle —
  the current parent. The metafield's mere presence on a variant marks that
  variant as a bundle parent; its value carries everything the Function needs.

### Payload shape

Denormalized snapshot, **variant GIDs only** (no prices — prices live on cart
lines at runtime and would go stale here):

```json
{
  "bundleId": "gid://shopify/Metaobject/123",
  "title": "Summer Kit",
  "discountMethod": "Whole Bundle",
  "discount": { "type": "Percentage", "amount": "10.0" },
  "items": [
    { "variant": "gid://shopify/ProductVariant/1", "role": "Parent", "discount": null },
    { "variant": "gid://shopify/ProductVariant/2", "role": "Child",  "discount": { "type": "Fixed Amount", "amount": "5.0" } }
  ]
}
```

- `discount` (top level) is the whole-bundle discount; `null` when
  `discountMethod` is `Per Item`.
- Each item's `discount` is the per-item discount; `null` when `discountMethod`
  is `Whole Bundle`.
- `items` includes the parent item too, so the payload is fully self-contained.
- `bundleId` is included for traceability/debugging; the Function does not
  strictly need it.

## Why this shape

- **Self-contained:** the Function reads one metafield and has the discount
  method, amounts, and every child variant GID — no metaobject traversal.
- **GIDs not prices:** keeps the snapshot stable; runtime prices come from the
  cart. This mirrors the existing manager, which already discards variant
  price/title when persisting (only the variant GID is stored on Bundle Items).
- **Same source of truth:** built from the exact form state the editor holds and
  already persists to metaobjects, so the metafield can never describe a
  different bundle than the metaobjects do (modulo the failure window below).

## Components & changes

### `lib/bundle.js` (pure, unit-tested)

Add two helpers:

- `parentVariantGid(form)` → the parent item's variant GID, or `null`.
  Single source for "which variant owns the metafield." Assumes the existing
  "exactly one Parent" validation (`validateBundle`, already enforced) has
  passed; if no parent/variant is resolvable, returns `null`.
- `bundleJson(form, bundleId)` → the payload object above (caller
  `JSON.stringify`s it for the metafield value). Per-item and whole-bundle
  `discount` are emitted as `null`/object according to `discountMethod`, so the
  payload matches the persisted metaobject data.

### `api/metaobjects.js` (orchestration)

Add metafield mutations and wire them into the existing save paths. Metafield
writes happen **after** the metaobject writes succeed.

- **`metafieldsSet`** — write `custom.bundle_json` (type `json`) on a variant:
  ```graphql
  mutation SetVariantBundleJson($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields { id }
      userErrors { field message }
    }
  }
  ```
  with `ownerId` = parent variant GID, `namespace: "custom"`,
  `key: "bundle_json"`, `type: "json"`, `value: JSON.stringify(bundleJson(...))`.
- **`metafieldsDelete`** — clear the metafield from a variant by
  `{ ownerId, namespace: "custom", key: "bundle_json" }`.

Wire-up:

- **`createBundle(form)`** — after the Bundle metaobject is created and its GID
  is known, `metafieldsSet` on `parentVariantGid(form)`.
- **`updateBundle(form, original)`** — gains an `original` parameter (the
  pre-edit bundle, which `BundleEditor` already holds as its `initial` prop).
  After the metaobject update:
  1. `metafieldsSet` on the **current** parent variant.
  2. If `parentVariantGid(original)` exists and differs from the current parent
     variant, `metafieldsDelete` on the **old** parent variant. This is the
     critical reconciliation: parent changes (different item marked Parent, or
     the parent item's variant swapped) must not leave a stale metafield behind.
- **`deleteBundle(id, parentVariantGid)`** — gains the parent variant GID.
  After `metaobjectDelete`, `metafieldsDelete` on that variant.

### `components/BundleEditor.jsx`

- Pass the original bundle to update: `updateBundle(form, initial)`.
  (`initial` is the unmodified bundle clone passed in by `AppHome.openEdit`.)
  No other UI change; failures already surface in the existing `<s-banner>` and
  do not navigate away.

### `AppHome.jsx`

- `onDelete(bundle)` already receives the full bundle; pass its parent variant
  GID into `deleteBundle(bundle.id, parentVariantGid(bundle))`.

## Consistency & failure handling

Metaobject writes and metafield writes are separate Admin API calls; the Admin
API offers no cross-resource transaction. Strategy:

- **Order:** metaobjects first, metafield second. The metafield only ever
  describes a bundle that was successfully persisted.
- **Loud failure:** a metafield `userErrors`/transport failure throws, surfaces
  in the editor `<s-banner>`, and does **not** navigate away — the merchant
  retries the save, which is idempotent (`metafieldsSet` upserts;
  re-running create/update re-writes the same metafield).
- **Accepted window:** if the metaobjects save but the metafield write fails and
  the merchant abandons the retry, the metafield is briefly out of sync until
  the next successful save of that bundle. This is the standard
  best-effort-with-loud-failure pattern; true atomicity is not available.

## Access scopes

Variant metafields are product-scoped writes. The app's `shopify.app.toml`
(repo root, `checkout-extensions/`) currently has `read_products`; add
`write_products`. Final scope string merged with existing config during
implementation.

## Already satisfied (no change)

- **Exactly one parent per bundle** is already enforced by `validateBundle`
  (`lib/bundle.js`): save is blocked unless exactly one item has `role = Parent`.
  The sync code relies on this invariant rather than re-checking it.

## Out of scope

- The Discount Function's runtime logic (reading `custom.bundle_json`, matching
  children in the cart, computing discounts). This doc only defines the data it
  will read.
- Cleanup of metafields orphaned by data created before this feature existed.
- Cascade cleanup of orphaned Bundle Item / Discount metaobjects (unchanged from
  the base design).

## Testing

- Unit (`lib/bundle.test.js`): `parentVariantGid` (parent present / absent /
  variant missing) and `bundleJson` (whole-bundle vs per-item discount nulling,
  items include parent, GIDs only).
- GraphQL: validate the `metafieldsSet` / `metafieldsDelete` operations against
  the Admin schema via the Shopify dev MCP before declaring done.
- Manual (browser, per project convention): create a bundle → confirm
  `custom.bundle_json` on the parent variant; edit changing the parent → confirm
  old variant cleared and new one written; delete → confirm cleared.
