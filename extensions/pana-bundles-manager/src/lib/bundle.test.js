import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyForm, toFormState, validateBundle,
  discountFields, bundleItemFields, bundleFields, itemDiscountedPrice,
  parentVariantGid, bundleJson,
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
        image: null, price: '5.00', product: { title: 'Strap', featuredImage: { url: 'http://img/strap.png' } } } },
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
  assert.equal(f.items[1].variant.image, 'http://img/strap.png'); // falls back to product featured image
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

test('itemDiscountedPrice handles per-item and whole-bundle discounts', () => {
  const mk = (price, discount) => ({ variant: { price }, discount });
  const pct = (n) => ({ type: DISCOUNT_TYPES.PERCENTAGE, amount: String(n) });
  const fixed = (n) => ({ type: DISCOUNT_TYPES.FIXED, amount: String(n) });

  // Per Item — uses the item's own discount
  assert.equal(itemDiscountedPrice(mk('10', pct(20)), DISCOUNT_METHODS.PER_ITEM, null, []), 8);
  assert.equal(itemDiscountedPrice(mk('10', fixed(3)), DISCOUNT_METHODS.PER_ITEM, null, []), 7);

  // Whole Bundle Percentage — applied per item
  assert.equal(itemDiscountedPrice(mk('10', null), DISCOUNT_METHODS.WHOLE, pct(50), []), 5);

  // Whole Bundle Fixed — allocated proportionally by price share ($8 across $10 + $30)
  const items = [mk('10', null), mk('30', null)];
  assert.equal(itemDiscountedPrice(items[0], DISCOUNT_METHODS.WHOLE, fixed(8), items), 8); // 10 - 8*(10/40)
  assert.equal(itemDiscountedPrice(items[1], DISCOUNT_METHODS.WHOLE, fixed(8), items), 24); // 30 - 8*(30/40)

  // No / empty discount returns the original price; over-discount clamps at 0
  assert.equal(itemDiscountedPrice(mk('10', pct(0)), DISCOUNT_METHODS.PER_ITEM, null, []), 10);
  assert.equal(itemDiscountedPrice(mk('5', fixed(20)), DISCOUNT_METHODS.PER_ITEM, null, []), 0);
});

test('parentVariantGid returns the parent item variant GID or null', () => {
  // Parent present with variant
  const form = {
    items: [
      { role: ROLES.PARENT, variant: { id: 'gid://shopify/ProductVariant/1' } },
      { role: ROLES.CHILD, variant: { id: 'gid://shopify/ProductVariant/2' } },
    ],
  };
  assert.equal(parentVariantGid(form), 'gid://shopify/ProductVariant/1');

  // No parent
  const noneParent = { items: [{ role: ROLES.CHILD, variant: { id: 'gid://shopify/ProductVariant/2' } }] };
  assert.equal(parentVariantGid(noneParent), null);

  // Parent without variant
  const parentNoVariant = { items: [{ role: ROLES.PARENT, variant: null }] };
  assert.equal(parentVariantGid(parentNoVariant), null);

  // Empty items
  assert.equal(parentVariantGid({ items: [] }), null);
});

test('bundleJson generates denormalized metafield payload', () => {
  const bundleId = 'gid://shopify/Metaobject/123';

  // Whole Bundle — top-level discount present, per-item discounts null
  const wholeBundleForm = {
    title: 'Summer Kit',
    discountMethod: DISCOUNT_METHODS.WHOLE,
    discount: { type: DISCOUNT_TYPES.PERCENTAGE, amount: '10.0' },
    items: [
      { role: ROLES.PARENT, variant: { id: 'gid://shopify/ProductVariant/1' }, discount: { type: DISCOUNT_TYPES.FIXED, amount: '5.0' } },
      { role: ROLES.CHILD, variant: { id: 'gid://shopify/ProductVariant/2' }, discount: { type: DISCOUNT_TYPES.FIXED, amount: '2.0' } },
    ],
  };
  const jsonWhole = bundleJson(wholeBundleForm, bundleId);
  assert.equal(jsonWhole.bundleId, bundleId);
  assert.equal(jsonWhole.title, 'Summer Kit');
  assert.equal(jsonWhole.discountMethod, DISCOUNT_METHODS.WHOLE);
  assert.deepEqual(jsonWhole.discount, { type: DISCOUNT_TYPES.PERCENTAGE, amount: '10.0' });
  assert.equal(jsonWhole.items.length, 2);
  assert.deepEqual(jsonWhole.items[0], { variant: 'gid://shopify/ProductVariant/1', role: ROLES.PARENT, discount: null });
  assert.deepEqual(jsonWhole.items[1], { variant: 'gid://shopify/ProductVariant/2', role: ROLES.CHILD, discount: null });

  // Per Item — top-level discount null, per-item discounts present
  const perItemForm = {
    title: 'Multi-Item',
    discountMethod: DISCOUNT_METHODS.PER_ITEM,
    discount: { type: DISCOUNT_TYPES.PERCENTAGE, amount: '10.0' },
    // discounts carry an `id` (as toFormState produces) — bundleJson must strip it
    items: [
      { role: ROLES.PARENT, variant: { id: 'gid://shopify/ProductVariant/1' }, discount: { id: 'gid://shopify/Metaobject/20', type: DISCOUNT_TYPES.PERCENTAGE, amount: '5.0' } },
      { role: ROLES.CHILD, variant: { id: 'gid://shopify/ProductVariant/2' }, discount: { id: 'gid://shopify/Metaobject/21', type: DISCOUNT_TYPES.FIXED, amount: '3.0' } },
    ],
  };
  const jsonPerItem = bundleJson(perItemForm, bundleId);
  assert.equal(jsonPerItem.discountMethod, DISCOUNT_METHODS.PER_ITEM);
  assert.equal(jsonPerItem.discount, null);
  assert.deepEqual(jsonPerItem.items[0].discount, { type: DISCOUNT_TYPES.PERCENTAGE, amount: '5.0' });
  assert.deepEqual(jsonPerItem.items[1].discount, { type: DISCOUNT_TYPES.FIXED, amount: '3.0' });

  // Variant GIDs only (no prices)
  assert(!jsonWhole.items[0].variant.title);
  assert(!jsonWhole.items[0].variant.price);
});
