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

function variantImage(v) {
  if (v.image && v.image.url) return v.image.url;
  if (v.product && v.product.featuredImage && v.product.featuredImage.url) return v.product.featuredImage.url;
  return null;
}

function toItem(node) {
  const v = node.variant && node.variant.reference;
  const d = node.discount && node.discount.reference;
  return {
    id: node.id,
    role: fv(node.role) || ROLES.CHILD,
    variant: v ? { id: v.id, title: variantLabel(v), image: variantImage(v), price: v.price } : null,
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

// Discounted unit price for one item, given the bundle's discount configuration.
// - Per Item: uses the item's own discount.
// - Whole Bundle + Percentage: applies the percentage to each item.
// - Whole Bundle + Fixed Amount: allocates the fixed discount across items in
//   proportion to each item's share of the bundle subtotal.
export function itemDiscountedPrice(item, discountMethod, bundleDiscount, items) {
  const price = Number(item.variant && item.variant.price) || 0;
  const discount = discountMethod === DISCOUNT_METHODS.PER_ITEM ? item.discount : bundleDiscount;
  const amount = Number(discount && discount.amount) || 0;
  if (amount <= 0) return price;

  if (discount.type === DISCOUNT_TYPES.PERCENTAGE) {
    return Math.max(0, price - price * (amount / 100));
  }
  if (discountMethod === DISCOUNT_METHODS.PER_ITEM) {
    return Math.max(0, price - amount);
  }
  const total = (items || []).reduce((sum, it) => sum + (Number(it.variant && it.variant.price) || 0), 0);
  const share = total > 0 ? price / total : 0;
  return Math.max(0, price - amount * share);
}

// Return the parent item's variant GID, or null if no parent/variant is resolvable.
export function parentVariantGid(form) {
  const parentItem = form.items.find((item) => item.role === ROLES.PARENT);
  return parentItem && parentItem.variant ? parentItem.variant.id : null;
}

// Return the denormalized bundle payload for custom.bundle_json metafield.
// Includes bundleId, title, discountMethod, top-level and per-item discounts
// nulled according to discountMethod, and items array (including parent) with
// variant GIDs only (no prices).
export function bundleJson(form, bundleId) {
  const discount = form.discountMethod === DISCOUNT_METHODS.WHOLE ? form.discount : null;
  const items = form.items.map((item) => ({
    variant: item.variant.id,
    role: item.role,
    discount:
      form.discountMethod === DISCOUNT_METHODS.PER_ITEM
        ? { type: item.discount.type, amount: item.discount.amount }
        : null,
  }));

  return {
    bundleId,
    title: form.title,
    discountMethod: form.discountMethod,
    discount: discount ? { type: discount.type, amount: discount.amount } : null,
    items,
  };
}
