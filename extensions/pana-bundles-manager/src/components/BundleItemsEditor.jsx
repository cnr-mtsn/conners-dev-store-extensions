import { DISCOUNT_METHODS, DISCOUNT_TYPES, ROLES, itemDiscountedPrice } from '../lib/bundle.js';
import { targetValue } from '../lib/events.js';

const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;

export function BundleItemsEditor({ items, discountMethod, bundleDiscount, errors, onChange }) {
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
          image: (v.image && v.image.originalSrc) || null,
          price: v.price,
        },
        discount: { id: null, type: DISCOUNT_TYPES.PERCENTAGE, amount: '' },
      }));
    onChange([...items, ...additions]);
  };

  const updateItem = (idx, changes) => {
    onChange(items.map((item, i) => (i === idx ? { ...item, ...changes } : item)));
  };
  const removeItem = (idx) => onChange(items.filter((_, i) => i !== idx));

  return (
    <s-stack gap="base">
      <s-stack direction="inline" gap="base" align-items="center">
        <s-heading>Items</s-heading>
        <s-button onClick={addVariant}>Add variant</s-button>
      </s-stack>
      {errors['items'] && <s-banner tone="critical">{errors['items']}</s-banner>}

      {items.map((item, idx) => {
        const price = Number(item.variant && item.variant.price) || 0;
        const discounted = itemDiscountedPrice(item, discountMethod, bundleDiscount, items);
        const hasDiscount = Boolean(item.variant) && discounted < price - 0.001;

        return (
          <s-box key={item.variant ? item.variant.id : idx} padding="base" border="base" border-radius="base">
            <s-stack gap="base">
              <s-grid gridTemplateColumns="1fr auto" gap="base" alignItems="start">
                <s-stack direction="inline" gap="base" align-items="center">
                  {item.variant && item.variant.image ? (
                    <s-thumbnail size="base" src={item.variant.image} alt={item.variant.title} />
                  ) : (
                    <s-box
                      min-inline-size="48px"
                      min-block-size="48px"
                      background="subdued"
                      border="base"
                      border-radius="base"
                    />
                  )}

                  <s-stack gap="none">
                    <s-stack direction="inline" gap="small" align-items="center">
                      <s-text type="strong">{item.variant ? item.variant.title : 'No variant'}</s-text>
                      <s-badge tone={item.role === ROLES.PARENT ? 'info' : 'auto'}>{item.role}</s-badge>
                    </s-stack>
                    {item.variant && (
                      hasDiscount ? (
                        <s-stack direction="inline" gap="small" align-items="center">
                          <s-text color="subdued">{money(price)}</s-text>
                          <s-text type="strong" tone="success">{money(discounted)}</s-text>
                        </s-stack>
                      ) : (
                        <s-text color="subdued">{money(price)}</s-text>
                      )
                    )}
                  </s-stack>
                </s-stack>

                <s-button
                  icon="delete"
                  variant="tertiary"
                  tone="critical"
                  accessibility-label="Remove item"
                  onClick={() => removeItem(idx)}
                />
              </s-grid>

              <s-stack direction="inline" gap="base">
                <s-select
                  label="Role"
                  value={item.role}
                  onChange={(e) => updateItem(idx, { role: targetValue(e) })}
                >
                  <s-option value={ROLES.PARENT}>Parent</s-option>
                  <s-option value={ROLES.CHILD}>Child</s-option>
                </s-select>

                {discountMethod === DISCOUNT_METHODS.PER_ITEM && (
                  <>
                    <s-select
                      label="Discount type"
                      value={item.discount.type}
                      onChange={(e) => updateItem(idx, { discount: { ...item.discount, type: targetValue(e) } })}
                    >
                      <s-option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</s-option>
                      <s-option value={DISCOUNT_TYPES.FIXED}>Fixed Amount</s-option>
                    </s-select>
                    <s-number-field
                      label="Amount"
                      value={item.discount.amount}
                      onInput={(e) => updateItem(idx, { discount: { ...item.discount, amount: targetValue(e) } })}
                    />
                  </>
                )}
              </s-stack>

              {errors[`item-${idx}-discount`] && (
                <s-text tone="critical">{errors[`item-${idx}-discount`]}</s-text>
              )}
            </s-stack>
          </s-box>
        );
      })}
    </s-stack>
  );
}
