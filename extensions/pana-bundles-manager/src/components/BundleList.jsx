import { useState } from 'preact/hooks';
import { DISCOUNT_TYPES } from '../lib/bundle.js';

function summarizeDiscount(bundle) {
  if (bundle.discountMethod !== 'Whole Bundle') return 'Per item';
  const { type, amount } = bundle.discount;
  if (!amount) return '—';
  return type === DISCOUNT_TYPES.PERCENTAGE ? `${amount}%` : `$${amount}`;
}

export function BundleList({ bundles, loading, error, onCreate, onEdit, onDelete }) {
  const [pendingDelete, setPendingDelete] = useState(null);

  const confirmDelete = () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (target) onDelete(target);
  };

  return (
    <s-page heading="Bundles">
      <s-button slot="primary-action" variant="primary" onClick={onCreate}>
        Create bundle
      </s-button>

      {error && (
        <s-section>
          <s-banner tone="critical" heading="Couldn't load bundles">{error}</s-banner>
        </s-section>
      )}

      {pendingDelete && (
        <s-section>
          <s-box padding="base" border="base" border-radius="base">
            <s-stack gap="base">
              <s-heading>Delete "{pendingDelete.title}"?</s-heading>
              <s-paragraph>This removes the bundle. Its items and discounts are left in place.</s-paragraph>
              <s-stack direction="inline" gap="base">
                <s-button variant="primary" tone="critical" onClick={confirmDelete}>Delete</s-button>
                <s-button onClick={() => setPendingDelete(null)}>Cancel</s-button>
              </s-stack>
            </s-stack>
          </s-box>
        </s-section>
      )}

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
            <s-button variant="primary" onClick={onCreate}>Create bundle</s-button>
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
                  <s-table-cell><s-text type="strong">{bundle.title}</s-text></s-table-cell>
                  <s-table-cell>{String(bundle.items.length)}</s-table-cell>
                  <s-table-cell>{bundle.discountMethod}</s-table-cell>
                  <s-table-cell>{summarizeDiscount(bundle)}</s-table-cell>
                  <s-table-cell>
                    <s-stack direction="inline" gap="small">
                      <s-button variant="tertiary" onClick={() => onEdit(bundle)}>Edit</s-button>
                      <s-button variant="tertiary" tone="critical" onClick={() => setPendingDelete(bundle)}>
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
    </s-page>
  );
}
