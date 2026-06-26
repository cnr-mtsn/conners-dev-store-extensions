# Pana Bundles Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the scaffolded App Home extension into a CRUD manager for Bundle metaobjects (view / create / edit / delete), backed by the Admin GraphQL API via direct API access.

**Architecture:** A pure domain layer (`lib/bundle.js`) maps Shopify metaobject graph ↔ a flat editable `BundleForm` and validates it. A data layer (`api/metaobjects.js`) owns all GraphQL: a `fetch('shopify:admin/api/graphql.json')` wrapper, the bundle list query, and create/update/delete orchestration over the metaobject graph. A Preact UI layer (`AppHome.jsx` router → `BundleList` / `BundleEditor` / `BundleItemsEditor`) renders with Polaris web components.

**Tech Stack:** Preact + preact/hooks, Polaris web components (`s-*`), `@shopify/ui-extensions` (rc), Admin GraphQL API, Node `node:test` for pure-logic tests.

## Global Constraints

- API version `2026-04`; target `admin.app.home.render` (single target).
- **Preact only** — no React. Import from `preact` / `preact/hooks`. The global `shopify` object provides `resourcePicker`, `toast`, `i18n`, etc.
- Polaris web components are **globally registered, no import**. Use **kebab-case** attributes (`list-slot`, `accessibility-label`, `grid-template-columns`). String keyword props (`padding`, `gap`, `tone`, `variant`, `size`) take string values, never boolean shorthand.
- Admin GraphQL is called via `fetch('shopify:admin/api/graphql.json', { method:'POST', body: JSON.stringify({ query, variables }) })`. Requires direct API access enabled in `shopify.app.toml`.
- Metaobject type handles: `bundle`, `bundle_item`, `discount` (confirmed in Task 2 step 1). Field keys per `metaobjectDefs/*.json`: Bundle → `title,description,button_text,discount_method,discount,items`; Bundle Item → `variant,role,discount`; Discount → `type,amount`.
- Choice values are literal labels: discount method `Whole Bundle`|`Per Item`; role `Parent`|`Child`; discount type `Percentage`|`Fixed Amount`.
- Reference field values are GID strings; the `items` list reference value is `JSON.stringify([gid, …])`; `amount` is a stringified decimal.
- **No cascade delete.** `deleteBundle` deletes only the Bundle metaobject. On edit, items/discounts dropped from a bundle are dereferenced (orphaned), never deleted.
- **Exactly one Parent** item per bundle; save blocked otherwise.
- **Git:** do NOT run `git commit` (per `blueswitch/CLAUDE.md` the user drives commits). Each task ends with a verification gate and a suggested commit message the user runs.
- Component code is not "done" until the App Home skill's `validate.mjs` exits 0; GraphQL is not "done" until dev-MCP `validate_graphql_codeblocks` passes.

---

### Task 1: Pure domain layer — `lib/bundle.js` (TDD)

**Files:**
- Modify: `package.json` (add `"type": "module"`, `scripts.test`)
- Create: `src/lib/bundle.js`
- Test: `src/lib/bundle.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - Constants `DISCOUNT_METHODS = {WHOLE:'Whole Bundle', PER_ITEM:'Per Item'}`, `ROLES = {PARENT:'Parent', CHILD:'Child'}`, `DISCOUNT_TYPES = {PERCENTAGE:'Percentage', FIXED:'Fixed Amount'}`.
  - `BundleForm` shape: `{ id:string|null, title, description, buttonText, discountMethod, discount:Discount, items:Item[] }`; `Discount = { id:string|null, type, amount:string }`; `Item = { id:string|null, role, variant:{id,title,image,price}|null, discount:Discount }`.
  - `emptyForm(): BundleForm`
  - `toFormState(node): BundleForm` — maps a Bundle GraphQL node (aliased shape from Task 2's `LIST_BUNDLES`) to a form.
  - `validateBundle(form): Record<string,string>` — `{}` when valid.
  - `discountFields(d): {key,value}[]`, `bundleItemFields(item, discountGid|null): {key,value}[]`, `bundleFields(form, discountGid|null, itemGids:string[]): {key,value}[]`.

- [ ] **Step 1: Add ESM + test script to `package.json`**

Replace the file with:

```json
{
  "name": "app-home",
  "private": true,
  "type": "module",
  "version": "1.0.0",
  "license": "UNLICENSED",
  "scripts": {
    "test": "node --test src/lib"
  },
  "dependencies": {
    "preact": "^10.10.x",
    "@shopify/ui-extensions": "rc"
  }
}
```

(`type: module` only affects Node's direct execution of the test files; the Shopify/esbuild bundler reads sources directly and is unaffected.)

- [ ] **Step 2: Write the failing test** — `src/lib/bundle.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyForm, toFormState, validateBundle,
  discountFields, bundleItemFields, bundleFields,
  DISCOUNT_METHODS, ROLES, DISCOUNT_TYPES,
} from './bundle.js';

const sampleNode = {
  id: 'gid://shopify/Metaobject/1',
  title: { value: 'Starter Kit' },
  description: { value: 'desc' },
  buttonText: { value: 'Add bundle' },
  discountMethod: { value: 'Per Item' },
  discount: null,
  items: { references: { nodes: [
    {
      id: 'gid://shopify/Metaobject/10',
      role: { value: 'Parent' },
      variant: { reference: { id: 'gid://shopify/ProductVariant/100', title: 'Default',
        image: { url: 'http://img/1.png' }, price: '20.00', product: { title: 'Camera' } } },
      discount: { reference: { id: 'gid://shopify/Metaobject/20', type: { value: 'Percentage' }, amount: { value: '10.0' } } },
    },
    {
      id: 'gid://shopify/Metaobject/11',
      role: { value: 'Child' },
      variant: { reference: { id: 'gid://shopify/ProductVariant/101', title: 'Small',
        image: null, price: '5.00', product: { title: 'Strap' } } },
      discount: { reference: { id: 'gid://shopify/Metaobject/21', type: { value: 'Fixed Amount' }, amount: { value: '2.0' } } },
    },
  ] } },
};

test('emptyForm has sane defaults', () => {
  const f = emptyForm();
  assert.equal(f.id, null);
  assert.equal(f.title, '');
  assert.equal(f.discountMethod, DISCOUNT_METHODS.WHOLE);
  assert.deepEqual(f.items, []);
});

test('toFormState flattens the bundle graph', () => {
  const f = toFormState(sampleNode);
  assert.equal(f.id, 'gid://shopify/Metaobject/1');
  assert.equal(f.title, 'Starter Kit');
  assert.equal(f.buttonText, 'Add bundle');
  assert.equal(f.discountMethod, DISCOUNT_METHODS.PER_ITEM);
  assert.equal(f.items.length, 2);
  assert.equal(f.items[0].role, ROLES.PARENT);
  assert.equal(f.items[0].variant.title, 'Camera — Default');
  assert.equal(f.items[0].variant.image, 'http://img/1.png');
  assert.equal(f.items[1].variant.image, null);
  assert.equal(f.items[0].discount.amount, '10.0');
});

test('validateBundle requires title, one parent, and at least one item', () => {
  assert.ok(validateBundle(emptyForm()).title);
  const noItems = { ...emptyForm(), title: 'X' };
  assert.ok(validateBundle(noItems).items);

  const twoParents = { ...emptyForm(), title: 'X', discountMethod: DISCOUNT_METHODS.WHOLE,
    discount: { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '10' },
    items: [
      { id: null, role: ROLES.PARENT, variant: { id: 'v1' }, discount: { id: null, type: 'Percentage', amount: '' } },
      { id: null, role: ROLES.PARENT, variant: { id: 'v2' }, discount: { id: null, type: 'Percentage', amount: '' } },
    ] };
  assert.match(validateBundle(twoParents).items, /exactly one Parent/);

  const ok = { ...twoParents, items: [twoParents.items[0], { ...twoParents.items[1], role: ROLES.CHILD }] };
  assert.deepEqual(validateBundle(ok), {});
});

test('validateBundle checks discount amount range', () => {
  const base = { ...emptyForm(), title: 'X', discountMethod: DISCOUNT_METHODS.WHOLE,
    items: [{ id: null, role: ROLES.PARENT, variant: { id: 'v1' }, discount: { id: null, type: 'Percentage', amount: '' } }] };
  assert.ok(validateBundle({ ...base, discount: { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '' } }).discount);
  assert.ok(validateBundle({ ...base, discount: { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '150' } }).discount);
  assert.deepEqual(validateBundle({ ...base, discount: { id: null, type: DISCOUNT_TYPES.FIXED, amount: '150' } }), {});
});

test('field serializers produce metaobject inputs', () => {
  assert.deepEqual(discountFields({ type: 'Percentage', amount: '10' }),
    [{ key: 'type', value: 'Percentage' }, { key: 'amount', value: '10' }]);

  const itemFields = bundleItemFields({ variant: { id: 'gid://v/1' }, role: 'Child' }, 'gid://d/1');
  assert.deepEqual(itemFields, [
    { key: 'variant', value: 'gid://v/1' }, { key: 'role', value: 'Child' }, { key: 'discount', value: 'gid://d/1' },
  ]);
  assert.equal(bundleItemFields({ variant: { id: 'gid://v/1' }, role: 'Child' }, null).length, 2);

  const bf = bundleFields(
    { title: 'X', description: 'd', buttonText: 'b', discountMethod: 'Whole Bundle' },
    'gid://d/1', ['gid://i/1', 'gid://i/2']);
  assert.deepEqual(bf.find((f) => f.key === 'items').value, JSON.stringify(['gid://i/1', 'gid://i/2']));
  assert.ok(bf.find((f) => f.key === 'discount'));
});
```

- [ ] **Step 3: Run the test, verify it fails**

Run: `cd <ext dir> && npm test`
Expected: FAIL — `Cannot find module './bundle.js'`.

- [ ] **Step 4: Implement `src/lib/bundle.js`**

```js
export const DISCOUNT_METHODS = { WHOLE: 'Whole Bundle', PER_ITEM: 'Per Item' };
export const ROLES = { PARENT: 'Parent', CHILD: 'Child' };
export const DISCOUNT_TYPES = { PERCENTAGE: 'Percentage', FIXED: 'Fixed Amount' };

const fv = (field) => (field && field.value != null ? field.value : '');

function emptyDiscount() {
  return { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '' };
}

export function emptyForm() {
  return {
    id: null,
    title: '',
    description: '',
    buttonText: '',
    discountMethod: DISCOUNT_METHODS.WHOLE,
    discount: emptyDiscount(),
    items: [],
  };
}

function toDiscount(ref) {
  if (!ref) return emptyDiscount();
  return { id: ref.id, type: fv(ref.type) || DISCOUNT_TYPES.PERCENTAGE, amount: fv(ref.amount) };
}

function variantLabel(v) {
  const product = v.product && v.product.title ? v.product.title : '';
  if (product && v.title && v.title !== 'Default Title') return `${product} — ${v.title}`;
  return product || v.title || v.id;
}

function toItem(node) {
  const v = node.variant && node.variant.reference;
  const d = node.discount && node.discount.reference;
  return {
    id: node.id,
    role: fv(node.role) || ROLES.CHILD,
    variant: v ? { id: v.id, title: variantLabel(v), image: (v.image && v.image.url) || null, price: v.price } : null,
    discount: toDiscount(d),
  };
}

export function toFormState(node) {
  const items = (node.items && node.items.references && node.items.references.nodes) || [];
  return {
    id: node.id,
    title: fv(node.title),
    description: fv(node.description),
    buttonText: fv(node.buttonText),
    discountMethod: fv(node.discountMethod) || DISCOUNT_METHODS.WHOLE,
    discount: toDiscount(node.discount && node.discount.reference),
    items: items.map(toItem),
  };
}

function validateDiscount(d) {
  if (d.amount === '' || d.amount == null) return 'Amount is required';
  const n = Number(d.amount);
  if (Number.isNaN(n) || n < 0) return 'Amount must be a positive number';
  if (d.type === DISCOUNT_TYPES.PERCENTAGE && n > 100) return 'Percentage cannot exceed 100';
  return null;
}

export function validateBundle(form) {
  const errors = {};
  if (!form.title.trim()) errors.title = 'Title is required';
  if (form.items.length === 0) {
    errors.items = 'Add at least one item';
  } else if (form.items.some((i) => !i.variant)) {
    errors.items = 'Every item must have a variant selected';
  } else if (form.items.filter((i) => i.role === ROLES.PARENT).length !== 1) {
    errors.items = 'A bundle must have exactly one Parent item';
  }
  if (form.discountMethod === DISCOUNT_METHODS.WHOLE) {
    const e = validateDiscount(form.discount);
    if (e) errors.discount = e;
  } else {
    form.items.forEach((item, idx) => {
      const e = validateDiscount(item.discount);
      if (e) errors[`item-${idx}-discount`] = e;
    });
  }
  return errors;
}

export function discountFields(d) {
  return [
    { key: 'type', value: d.type },
    { key: 'amount', value: String(d.amount) },
  ];
}

export function bundleItemFields(item, discountGid) {
  const fields = [
    { key: 'variant', value: item.variant.id },
    { key: 'role', value: item.role },
  ];
  if (discountGid) fields.push({ key: 'discount', value: discountGid });
  return fields;
}

export function bundleFields(form, discountGid, itemGids) {
  const fields = [
    { key: 'title', value: form.title },
    { key: 'description', value: form.description },
    { key: 'button_text', value: form.buttonText },
    { key: 'discount_method', value: form.discountMethod },
    { key: 'items', value: JSON.stringify(itemGids) },
  ];
  if (discountGid) fields.push({ key: 'discount', value: discountGid });
  return fields;
}
```

- [ ] **Step 5: Run the test, verify it passes**

Run: `npm test`
Expected: PASS — all `node:test` cases green.

- [ ] **Step 6: Verification gate + suggested commit**

Gate: `npm test` exits 0. Suggested commit (user runs): `feat(bundles): add bundle domain mapping + validation`

---

### Task 2: App config + GraphQL client + read path — `api/metaobjects.js`

**Files:**
- Modify: `shopify.app.toml` (repo root `checkout-extensions/`) — scopes + direct API access
- Create: `src/api/metaobjects.js` (`adminFetch`, `TYPES`, `LIST_BUNDLES`, `listBundles`)

**Interfaces:**
- Consumes: `toFormState` from `lib/bundle.js`.
- Produces: `adminFetch(query, variables): Promise<data>`; `TYPES = {BUNDLE:'bundle', BUNDLE_ITEM:'bundle_item', DISCOUNT:'discount'}`; `listBundles(): Promise<BundleForm[]>`.

- [ ] **Step 1: Confirm type handles + field types (run once against the dev store)**

Once the app loads in the admin (Task 4) you can also run this in the browser console; before that, run it via the dev store. Operation:

```graphql
query VerifyDefs {
  bundle: metaobjectDefinition(id: "gid://shopify/MetaobjectDefinition/24394858789") { type fieldDefinitions { key type { name } } }
  bundleItem: metaobjectDefinition(id: "gid://shopify/MetaobjectDefinition/25179128101") { type fieldDefinitions { key type { name } } }
  discount: metaobjectDefinition(id: "gid://shopify/MetaobjectDefinition/24394826021") { type fieldDefinitions { key type { name } } }
}
```

Expected: handles `bundle`, `bundle_item`, `discount`; field types — references are `metaobject_reference` (`items` is `list.metaobject_reference`), `variant` is `product_variant_reference`, `amount` is `number_decimal`, choices are `single_line_text_field`. If any handle differs, update `TYPES` in step 3 and the type-string in `LIST_BUNDLES`.

- [ ] **Step 2: Enable direct API access in `shopify.app.toml`**

Read the current file first. Merge (do not duplicate existing keys):

```toml
[access_scopes]
scopes = "read_metaobjects,write_metaobjects,read_products"

[access.admin]
embedded_app_direct_api_access = true
direct_api_mode = "online"
```

- [ ] **Step 3: Write `src/api/metaobjects.js` (read path)**

```js
import { toFormState } from '../lib/bundle.js';

export const TYPES = { BUNDLE: 'bundle', BUNDLE_ITEM: 'bundle_item', DISCOUNT: 'discount' };

export async function adminFetch(query, variables) {
  const res = await fetch('shopify:admin/api/graphql.json', {
    method: 'POST',
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors && json.errors.length) {
    throw new Error(json.errors.map((e) => e.message).join('; '));
  }
  return json.data;
}

const DISCOUNT_FIELDS = `
  id
  type: field(key: "type") { value }
  amount: field(key: "amount") { value }
`;

const LIST_BUNDLES = `
  query ListBundles {
    metaobjects(type: "${TYPES.BUNDLE}", first: 100) {
      nodes {
        id
        title: field(key: "title") { value }
        description: field(key: "description") { value }
        buttonText: field(key: "button_text") { value }
        discountMethod: field(key: "discount_method") { value }
        discount: field(key: "discount") {
          reference { ... on Metaobject { ${DISCOUNT_FIELDS} } }
        }
        items: field(key: "items") {
          references(first: 50) {
            nodes {
              ... on Metaobject {
                id
                role: field(key: "role") { value }
                variant: field(key: "variant") {
                  reference {
                    ... on ProductVariant {
                      id
                      title
                      price
                      image { url altText }
                      product { title }
                    }
                  }
                }
                discount: field(key: "discount") {
                  reference { ... on Metaobject { ${DISCOUNT_FIELDS} } }
                }
              }
            }
          }
        }
      }
    }
  }
`;

export async function listBundles() {
  const data = await adminFetch(LIST_BUNDLES);
  return data.metaobjects.nodes.map(toFormState);
}
```

- [ ] **Step 4: Validate the GraphQL**

Validate `LIST_BUNDLES` (and the verify query) with the dev-MCP `validate_graphql_codeblocks` against the Admin API. Fix any field/shape errors it reports.
Expected: valid.

- [ ] **Step 5: Verification gate + suggested commit**

Gate: GraphQL validates; `npm test` still passes (no regressions). Manual confirmation of live data happens in Task 4. Suggested commit: `feat(bundles): add admin graphql client + bundle list query`

---

### Task 3: Write path — create / update / delete orchestration

**Files:**
- Modify: `src/api/metaobjects.js` (add mutations + `createBundle`, `updateBundle`, `deleteBundle`)

**Interfaces:**
- Consumes: `discountFields, bundleItemFields, bundleFields, DISCOUNT_METHODS` from `lib/bundle.js`; `adminFetch, TYPES` from this module.
- Produces: `createBundle(form): Promise<string>`, `updateBundle(form): Promise<string>`, `deleteBundle(id): Promise<string>`.

- [ ] **Step 1: Add mutations + low-level helpers**

Append to `src/api/metaobjects.js`:

```js
import { discountFields, bundleItemFields, bundleFields, DISCOUNT_METHODS } from '../lib/bundle.js';

const CREATE_METAOBJECT = `
  mutation CreateMetaobject($metaobject: MetaobjectCreateInput!) {
    metaobjectCreate(metaobject: $metaobject) {
      metaobject { id }
      userErrors { field message }
    }
  }
`;

const UPDATE_METAOBJECT = `
  mutation UpdateMetaobject($id: ID!, $metaobject: MetaobjectUpdateInput!) {
    metaobjectUpdate(id: $id, metaobject: $metaobject) {
      metaobject { id }
      userErrors { field message }
    }
  }
`;

const DELETE_METAOBJECT = `
  mutation DeleteMetaobject($id: ID!) {
    metaobjectDelete(id: $id) {
      deletedId
      userErrors { field message }
    }
  }
`;

function throwOnUserErrors(userErrors) {
  if (userErrors && userErrors.length) {
    throw new Error(userErrors.map((e) => e.message).join('; '));
  }
}

async function createMetaobject(type, fields) {
  const data = await adminFetch(CREATE_METAOBJECT, { metaobject: { type, fields } });
  throwOnUserErrors(data.metaobjectCreate.userErrors);
  return data.metaobjectCreate.metaobject.id;
}

async function updateMetaobject(id, fields) {
  const data = await adminFetch(UPDATE_METAOBJECT, { id, metaobject: { fields } });
  throwOnUserErrors(data.metaobjectUpdate.userErrors);
  return data.metaobjectUpdate.metaobject.id;
}

async function upsertDiscount(discount) {
  const fields = discountFields(discount);
  return discount.id ? updateMetaobject(discount.id, fields) : createMetaobject(TYPES.DISCOUNT, fields);
}

async function upsertItem(item, discountGid) {
  const fields = bundleItemFields(item, discountGid);
  return item.id ? updateMetaobject(item.id, fields) : createMetaobject(TYPES.BUNDLE_ITEM, fields);
}
```

- [ ] **Step 2: Add the three orchestration functions**

Append:

```js
// Resolve item GIDs and (when Per Item) their discount GIDs, creating/updating in place.
async function resolveItems(form) {
  return Promise.all(form.items.map(async (item) => {
    let itemDiscountGid = null;
    if (form.discountMethod === DISCOUNT_METHODS.PER_ITEM) {
      itemDiscountGid = await upsertDiscount(item.discount);
    }
    return upsertItem(item, itemDiscountGid);
  }));
}

export async function createBundle(form) {
  const itemGids = await resolveItems(form);
  let bundleDiscountGid = null;
  if (form.discountMethod === DISCOUNT_METHODS.WHOLE) {
    bundleDiscountGid = await createMetaobject(TYPES.DISCOUNT, discountFields(form.discount));
  }
  return createMetaobject(TYPES.BUNDLE, bundleFields(form, bundleDiscountGid, itemGids));
}

export async function updateBundle(form) {
  const itemGids = await resolveItems(form);
  let bundleDiscountGid = null;
  if (form.discountMethod === DISCOUNT_METHODS.WHOLE) {
    bundleDiscountGid = await upsertDiscount(form.discount);
  }
  return updateMetaobject(form.id, bundleFields(form, bundleDiscountGid, itemGids));
}

export async function deleteBundle(id) {
  const data = await adminFetch(DELETE_METAOBJECT, { id });
  throwOnUserErrors(data.metaobjectDelete.userErrors);
  return data.metaobjectDelete.deletedId;
}
```

> Note: existing items/discounts are updated in place; items removed from the bundle are dropped from the `items` list and orphaned (per the no-cascade-delete decision). Switching method Per Item → Whole Bundle leaves stale per-item discount references on the item metaobjects; consumers ignore them based on `discount_method`. Accepted limitation.

- [ ] **Step 3: Validate the mutations**

Validate `CREATE_METAOBJECT`, `UPDATE_METAOBJECT`, `DELETE_METAOBJECT` with dev-MCP `validate_graphql_codeblocks`. Confirm input types `MetaobjectCreateInput` / `MetaobjectUpdateInput` and the `metaobjectUpdate(id:, metaobject:)` arg shape. Fix per validator output.
Expected: valid.

- [ ] **Step 4: Verification gate + suggested commit**

Gate: GraphQL validates; `npm test` passes. Suggested commit: `feat(bundles): add create/update/delete metaobject orchestration`

---

### Task 4: List view + app router — `AppHome.jsx`, `components/BundleList.jsx`

**Files:**
- Rewrite: `src/AppHome.jsx`
- Create: `src/components/BundleList.jsx`

**Interfaces:**
- Consumes: `listBundles, deleteBundle` from `api/metaobjects.js`; `emptyForm` from `lib/bundle.js`; `BundleEditor` from Task 5 (import lands here, component built in Task 5).
- Produces: working list + delete + navigation to editor.

- [ ] **Step 1: Write `src/AppHome.jsx` (router)**

```jsx
import { render } from 'preact';
import { useState, useEffect, useCallback } from 'preact/hooks';
import { listBundles, deleteBundle } from './api/metaobjects.js';
import { emptyForm } from './lib/bundle.js';
import { BundleList } from './components/BundleList.jsx';
import { BundleEditor } from './components/BundleEditor.jsx';

export default async () => {
  render(<App />, document.body);
};

function App() {
  const [view, setView] = useState('list');
  const [bundles, setBundles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBundles(await listBundles());
    } catch (err) {
      shopify.toast.show(`Failed to load bundles: ${err.message}`, { isError: true });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(emptyForm());
    setView('editor');
  };
  const openEdit = (bundle) => {
    setEditing(structuredClone(bundle));
    setView('editor');
  };
  const backToList = () => {
    setEditing(null);
    setView('list');
    load();
  };

  const onDelete = async (bundle) => {
    try {
      await deleteBundle(bundle.id);
      shopify.toast.show('Bundle deleted');
      load();
    } catch (err) {
      shopify.toast.show(`Delete failed: ${err.message}`, { isError: true });
    }
  };

  if (view === 'editor' && editing) {
    return <BundleEditor initial={editing} onDone={backToList} />;
  }
  return (
    <BundleList
      bundles={bundles}
      loading={loading}
      onCreate={openCreate}
      onEdit={openEdit}
      onDelete={onDelete}
    />
  );
}
```

- [ ] **Step 2: Write `src/components/BundleList.jsx`**

Search docs first: `s-table`, `s-modal`, `s-button`, `s-spinner`. Confirm the modal open/close mechanism (`<s-modal id>` + a trigger using `command`/`command-for`, or `shopify.modal`). Then:

```jsx
import { useState } from 'preact/hooks';
import { DISCOUNT_TYPES } from '../lib/bundle.js';

function summarizeDiscount(bundle) {
  if (bundle.discountMethod !== 'Whole Bundle') return 'Per item';
  const { type, amount } = bundle.discount;
  if (!amount) return '—';
  return type === DISCOUNT_TYPES.PERCENTAGE ? `${amount}%` : `$${amount}`;
}

export function BundleList({ bundles, loading, onCreate, onEdit, onDelete }) {
  const [pendingDelete, setPendingDelete] = useState(null);

  const confirmDelete = () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (target) onDelete(target);
  };

  return (
    <s-page heading="Bundles">
      <s-button slot="primary-action" variant="primary" onclick={onCreate}>
        Create bundle
      </s-button>

      {loading && (
        <s-section>
          <s-stack direction="inline" gap="base" align-items="center">
            <s-spinner accessibility-label="Loading bundles" />
            <s-text>Loading bundles…</s-text>
          </s-stack>
        </s-section>
      )}

      {!loading && bundles.length === 0 && (
        <s-section accessibility-label="Empty state">
          <s-grid gap="base" justify-items="center" padding-block="large-400">
            <s-stack align-items="center" gap="small">
              <s-heading>No bundles yet</s-heading>
              <s-paragraph>Create your first bundle to get started.</s-paragraph>
            </s-stack>
            <s-button variant="primary" onclick={onCreate}>Create bundle</s-button>
          </s-grid>
        </s-section>
      )}

      {!loading && bundles.length > 0 && (
        <s-section padding="none" accessibility-label="Bundles table">
          <s-table>
            <s-table-header-row>
              <s-table-header list-slot="primary">Title</s-table-header>
              <s-table-header>Items</s-table-header>
              <s-table-header>Discount method</s-table-header>
              <s-table-header>Discount</s-table-header>
              <s-table-header>Actions</s-table-header>
            </s-table-header-row>
            <s-table-body>
              {bundles.map((bundle) => (
                <s-table-row key={bundle.id}>
                  <s-table-cell><s-text weight="bold">{bundle.title}</s-text></s-table-cell>
                  <s-table-cell>{String(bundle.items.length)}</s-table-cell>
                  <s-table-cell>{bundle.discountMethod}</s-table-cell>
                  <s-table-cell>{summarizeDiscount(bundle)}</s-table-cell>
                  <s-table-cell>
                    <s-stack direction="inline" gap="small">
                      <s-button variant="tertiary" onclick={() => onEdit(bundle)}>Edit</s-button>
                      <s-button variant="tertiary" tone="critical" onclick={() => setPendingDelete(bundle)}>
                        Delete
                      </s-button>
                    </s-stack>
                  </s-table-cell>
                </s-table-row>
              ))}
            </s-table-body>
          </s-table>
        </s-section>
      )}

      {pendingDelete && (
        <s-modal heading="Delete bundle?" open onclose={() => setPendingDelete(null)}>
          <s-paragraph>
            Delete “{pendingDelete.title}”? This removes the bundle. Its items and discounts are left in place.
          </s-paragraph>
          <s-button slot="primary-action" variant="primary" tone="critical" onclick={confirmDelete}>
            Delete
          </s-button>
          <s-button slot="secondary-actions" onclick={() => setPendingDelete(null)}>Cancel</s-button>
        </s-modal>
      )}
    </s-page>
  );
}
```

- [ ] **Step 3: Validate the components**

Write each component to a temp file and run the App Home skill's `validate.mjs --target app-home` until it exits 0. Fix prop/attribute errors per the search → fix → re-validate loop (esp. the `<s-modal>` open/close API and `<s-table>` structure — adjust to whatever the validator/docs confirm).
Expected: validate.mjs exits 0 for `AppHome.jsx` and `BundleList.jsx`.

- [ ] **Step 4: Manual browser verification**

Run the app (`shopify app dev`) and open it in the admin. Confirm:
- existing bundles render in the table with correct title / item count / discount summary;
- "Create bundle" navigates to the (Task 5) editor;
- "Delete" opens the modal and, on confirm, removes the bundle and refreshes the list (no errors in console / toast).

- [ ] **Step 5: Verification gate + suggested commit**

Gate: validate.mjs exits 0; list + delete verified in browser. Suggested commit: `feat(bundles): add bundle list view + app router`

---

### Task 5: Editor — `components/BundleEditor.jsx`, `components/BundleItemsEditor.jsx`

**Files:**
- Create: `src/components/BundleEditor.jsx`
- Create: `src/components/BundleItemsEditor.jsx`

**Interfaces:**
- Consumes: `createBundle, updateBundle` from `api/metaobjects.js`; `validateBundle, DISCOUNT_METHODS, DISCOUNT_TYPES, ROLES` from `lib/bundle.js`; `shopify.resourcePicker`, `shopify.toast`.
- Produces: working create/edit form wired into the router via `BundleEditor({ initial, onDone })`.

- [ ] **Step 1: Write `src/components/BundleItemsEditor.jsx`**

Search docs first: `s-select`, `s-number-field`, `s-thumbnail`, `s-stack`, and the `shopify.resourcePicker` signature for `type: 'variant'`.

```jsx
import { DISCOUNT_METHODS, DISCOUNT_TYPES, ROLES } from '../lib/bundle.js';

export function BundleItemsEditor({ items, discountMethod, errors, onChange }) {
  const addVariant = async () => {
    const selection = await shopify.resourcePicker({ type: 'variant', multiple: true });
    if (!selection || selection.length === 0) return;
    const existing = new Set(items.map((i) => i.variant && i.variant.id));
    const additions = selection
      .filter((v) => !existing.has(v.id))
      .map((v) => ({
        id: null,
        role: items.length === 0 ? ROLES.PARENT : ROLES.CHILD,
        variant: {
          id: v.id,
          title: v.product && v.product.title ? `${v.product.title} — ${v.title}` : v.title,
          image: (v.image && v.image.originalSrc) || (v.image && v.image.url) || null,
          price: v.price,
        },
        discount: { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '' },
      }));
    onChange([...items, ...additions]);
  };

  const updateItem = (idx, patch) => {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };
  const removeItem = (idx) => onChange(items.filter((_, i) => i !== idx));

  return (
    <s-stack gap="base">
      <s-stack direction="inline" gap="base" align-items="center">
        <s-heading>Items</s-heading>
        <s-button onclick={addVariant}>Add variant</s-button>
      </s-stack>
      {errors.items && <s-banner tone="critical">{errors.items}</s-banner>}

      {items.map((item, idx) => (
        <s-box key={item.variant ? item.variant.id : idx} padding="base" border="base" border-radius="base">
          <s-stack gap="small">
            <s-stack direction="inline" gap="base" align-items="center">
              {item.variant && item.variant.image && (
                <s-thumbnail size="small" src={item.variant.image} alt={item.variant.title} />
              )}
              <s-stack gap="none">
                <s-text weight="bold">{item.variant ? item.variant.title : 'No variant'}</s-text>
                {item.variant && item.variant.price && <s-text tone="subdued">${item.variant.price}</s-text>}
              </s-stack>
            </s-stack>

            <s-select
              label="Role"
              value={item.role}
              onchange={(e) => updateItem(idx, { role: e.target.value })}
            >
              <s-option value={ROLES.PARENT}>Parent</s-option>
              <s-option value={ROLES.CHILD}>Child</s-option>
            </s-select>

            {discountMethod === DISCOUNT_METHODS.PER_ITEM && (
              <s-stack direction="inline" gap="base">
                <s-select
                  label="Discount type"
                  value={item.discount.type}
                  onchange={(e) => updateItem(idx, { discount: { ...item.discount, type: e.target.value } })}
                >
                  <s-option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</s-option>
                  <s-option value={DISCOUNT_TYPES.FIXED}>Fixed Amount</s-option>
                </s-select>
                <s-number-field
                  label="Amount"
                  value={item.discount.amount}
                  oninput={(e) => updateItem(idx, { discount: { ...item.discount, amount: e.target.value } })}
                />
              </s-stack>
            )}
            {errors[`item-${idx}-discount`] && (
              <s-text tone="critical">{errors[`item-${idx}-discount`]}</s-text>
            )}

            <s-button variant="tertiary" tone="critical" onclick={() => removeItem(idx)}>Remove</s-button>
          </s-stack>
        </s-box>
      ))}
    </s-stack>
  );
}
```

- [ ] **Step 2: Write `src/components/BundleEditor.jsx`**

Search docs first: `s-form`, `s-text-field`, `s-text-area`, `s-select`, `s-number-field`, `s-banner`.

```jsx
import { useState } from 'preact/hooks';
import { createBundle, updateBundle } from '../api/metaobjects.js';
import { validateBundle, DISCOUNT_METHODS, DISCOUNT_TYPES } from '../lib/bundle.js';
import { BundleItemsEditor } from './BundleItemsEditor.jsx';

export function BundleEditor({ initial, onDone }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState(null);
  const isEdit = Boolean(form.id);

  const patch = (changes) => setForm((prev) => ({ ...prev, ...changes }));
  const patchDiscount = (changes) =>
    setForm((prev) => ({ ...prev, discount: { ...prev.discount, ...changes } }));

  const handleSubmit = async (event) => {
    const run = async () => {
      const found = validateBundle(form);
      setErrors(found);
      if (Object.keys(found).length > 0) return;
      try {
        if (isEdit) await updateBundle(form);
        else await createBundle(form);
        shopify.toast.show(isEdit ? 'Bundle updated' : 'Bundle created');
        onDone();
      } catch (err) {
        setSaveError(err.message);
      }
    };
    const promise = run();
    if (event && event.waitUntil) event.waitUntil(promise);
    return promise;
  };

  return (
    <s-page heading={isEdit ? 'Edit bundle' : 'Create bundle'}>
      <s-button slot="back-action" onclick={onDone}>Back</s-button>
      <s-form id="bundle-form" onsubmit={handleSubmit} onreset={onDone}>
        {saveError && <s-banner tone="critical" heading="Couldn’t save bundle">{saveError}</s-banner>}

        <s-section heading="Details">
          <s-stack gap="base">
            <s-text-field
              label="Title"
              value={form.title}
              error={errors.title}
              oninput={(e) => patch({ title: e.target.value })}
            />
            <s-text-area
              label="Description"
              value={form.description}
              oninput={(e) => patch({ description: e.target.value })}
            />
            <s-text-field
              label="Button text"
              value={form.buttonText}
              oninput={(e) => patch({ buttonText: e.target.value })}
            />
          </s-stack>
        </s-section>

        <s-section heading="Discount">
          <s-stack gap="base">
            <s-select
              label="Discount method"
              value={form.discountMethod}
              onchange={(e) => patch({ discountMethod: e.target.value })}
            >
              <s-option value={DISCOUNT_METHODS.WHOLE}>Whole Bundle</s-option>
              <s-option value={DISCOUNT_METHODS.PER_ITEM}>Per Item</s-option>
            </s-select>

            {form.discountMethod === DISCOUNT_METHODS.WHOLE && (
              <s-stack direction="inline" gap="base">
                <s-select
                  label="Discount type"
                  value={form.discount.type}
                  onchange={(e) => patchDiscount({ type: e.target.value })}
                >
                  <s-option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</s-option>
                  <s-option value={DISCOUNT_TYPES.FIXED}>Fixed Amount</s-option>
                </s-select>
                <s-number-field
                  label="Amount"
                  value={form.discount.amount}
                  error={errors.discount}
                  oninput={(e) => patchDiscount({ amount: e.target.value })}
                />
              </s-stack>
            )}
          </s-stack>
        </s-section>

        <s-section heading="Items">
          <BundleItemsEditor
            items={form.items}
            discountMethod={form.discountMethod}
            errors={errors}
            onChange={(items) => patch({ items })}
          />
        </s-section>
      </s-form>
    </s-page>
  );
}
```

- [ ] **Step 3: Validate the components**

Run `validate.mjs --target app-home` for both files until exit 0. Pay attention to: `s-form` submit/reset event names + contextual save bar behavior, `s-text-field`/`s-number-field` `error` prop name, `s-select`/`s-option` value binding, and the `resourcePicker` return shape (`originalSrc` vs `url`, `price` location) — adjust `BundleItemsEditor`'s mapping to what the picker actually returns.
Expected: validate.mjs exits 0 for both.

- [ ] **Step 4: Manual browser verification (the acceptance test)**

In the running app:
1. Create a Whole-Bundle bundle: title, 1 Parent + 1 Child variant, 10% discount → Save → appears in list with `10%`.
2. Edit it: change title, add a child, switch to Per Item with per-item amounts → Save → reflected in list (`Per item`).
3. Try to save with two Parents → blocked with "exactly one Parent" error.
4. Try to save with empty title / no items → blocked.
5. Delete a bundle → removed from list.
6. Reload the page → persisted state matches (data is in metaobjects, not local state).

- [ ] **Step 5: Verification gate + suggested commit**

Gate: validate.mjs exits 0; all six manual checks pass. Suggested commit: `feat(bundles): add bundle editor + items editor`

---

## Self-Review

**Spec coverage:**
- View all bundles → Task 4 (`listBundles` + `BundleList`). ✓
- Create → Task 3 `createBundle` + Task 5 editor. ✓
- Edit → Task 3 `updateBundle` + Task 5 editor. ✓
- Delete (no cascade) → Task 3 `deleteBundle` (single `metaobjectDelete`) + Task 4 modal. ✓
- Metaobject graph (Bundle→Discount, Bundle→Items→Variant/Discount) → `LIST_BUNDLES` (Task 2) + orchestration (Task 3). ✓
- Discount method switch (Whole Bundle / Per Item) → editor conditional + `resolveItems`/`bundleFields` (Tasks 3, 5). ✓
- Exactly one Parent → `validateBundle` (Task 1) + manual check (Task 5). ✓
- Direct API config → Task 2 step 2. ✓
- Variant selection via resource picker → Task 5 `BundleItemsEditor`. ✓

**Placeholder scan:** No TBD/TODO; every code step contains full code; verification steps name exact commands/validators. The `(verify)` items (type handles, picker field names, modal API) are explicit verification *steps*, not deferred work.

**Type consistency:** `BundleForm`/`Discount`/`Item` shapes from Task 1 are consumed unchanged in Tasks 2–5. `listBundles → BundleForm[]`, `createBundle/updateBundle(form) → id`, `deleteBundle(id) → id`, `BundleEditor({initial,onDone})`, `BundleList({bundles,loading,onCreate,onEdit,onDelete})`, `BundleItemsEditor({items,discountMethod,errors,onChange})` are referenced identically across tasks.
