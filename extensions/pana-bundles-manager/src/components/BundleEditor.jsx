import { useState } from 'preact/hooks';
import { createBundle, updateBundle } from '../api/metaobjects.js';
import { validateBundle, DISCOUNT_METHODS, DISCOUNT_TYPES } from '../lib/bundle.js';
import { targetValue } from '../lib/events.js';
import { BundleItemsEditor } from './BundleItemsEditor.jsx';

export function BundleEditor({ initial, onDone }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(form.id);

  const patch = (changes) => setForm((prev) => ({ ...prev, ...changes }));
  const patchDiscount = (changes) =>
    setForm((prev) => ({ ...prev, discount: { ...prev.discount, ...changes } }));

  const save = async () => {
    const found = validateBundle(form);
    setErrors(found);
    setSaveError('');
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      if (isEdit) await updateBundle(form, initial);
      else await createBundle(form);
      shopify.toast.show(isEdit ? 'Bundle updated' : 'Bundle created');
      onDone();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setSaveError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <s-page heading={isEdit ? 'Edit bundle' : 'Create bundle'}>
      <s-button slot="primary-action" variant="primary" onClick={save} loading={saving}>
        Save
      </s-button>
      <s-button slot="back-action" onClick={onDone}>Back</s-button>

      {saveError && (
        <s-section>
          <s-banner tone="critical" heading="Couldn't save bundle">{saveError}</s-banner>
        </s-section>
      )}

      <s-section heading="Details">
        <s-stack gap="base">
          <s-text-field
            label="Title"
            value={form.title}
            error={errors['title']}
            onInput={(e) => patch({ title: targetValue(e) })}
          />
          <s-text-area
            label="Description"
            value={form.description}
            onInput={(e) => patch({ description: targetValue(e) })}
          />
          <s-text-field
            label="Button text"
            value={form.buttonText}
            onInput={(e) => patch({ buttonText: targetValue(e) })}
          />
        </s-stack>
      </s-section>

      <s-section heading="Discount">
        <s-stack gap="base">
          <s-select
            label="Discount method"
            value={form.discountMethod}
            onChange={(e) => patch({ discountMethod: targetValue(e) })}
          >
            <s-option value={DISCOUNT_METHODS.WHOLE}>Whole Bundle</s-option>
            <s-option value={DISCOUNT_METHODS.PER_ITEM}>Per Item</s-option>
          </s-select>

          {form.discountMethod === DISCOUNT_METHODS.WHOLE && (
            <s-stack direction="inline" gap="base">
              <s-select
                label="Discount type"
                value={form.discount.type}
                onChange={(e) => patchDiscount({ type: targetValue(e) })}
              >
                <s-option value={DISCOUNT_TYPES.PERCENTAGE}>Percentage</s-option>
                <s-option value={DISCOUNT_TYPES.FIXED}>Fixed Amount</s-option>
              </s-select>
              <s-number-field
                label="Amount"
                value={form.discount.amount}
                error={errors['discount']}
                onInput={(e) => patchDiscount({ amount: targetValue(e) })}
              />
            </s-stack>
          )}
        </s-stack>
      </s-section>

      <s-section heading="Items">
        <BundleItemsEditor
          items={form.items}
          discountMethod={form.discountMethod}
          bundleDiscount={form.discount}
          errors={errors}
          onChange={(items) => patch({ items })}
        />
      </s-section>
    </s-page>
  );
}
