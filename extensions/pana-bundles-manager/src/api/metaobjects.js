import {
  toFormState,
  discountFields,
  bundleItemFields,
  bundleFields,
  parentVariantGid,
  bundleJson,
  DISCOUNT_METHODS,
} from '../lib/bundle.js';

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
                      product { title featuredImage { url } }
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

const METAFIELDS_SET = `
  mutation SetVariantBundleJson($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields { id }
      userErrors { field message }
    }
  }
`;

const METAFIELDS_DELETE = `
  mutation DeleteVariantBundleJson($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) {
      deletedMetafields { key namespace ownerId }
      userErrors { field message }
    }
  }
`;

function throwOnUserErrors(userErrors) {
  if (userErrors && userErrors.length) {
    throw new Error(userErrors.map((e) => e.message).join('; '));
  }
}

async function metafieldsSet(variantGid, payload) {
  if (!variantGid) return; // No parent variant, skip metafield sync
  const data = await adminFetch(METAFIELDS_SET, {
    metafields: [
      {
        ownerId: variantGid,
        namespace: 'custom',
        key: 'bundle_json',
        type: 'json',
        value: JSON.stringify(payload),
      },
    ],
  });
  throwOnUserErrors(data.metafieldsSet.userErrors);
}

async function metafieldsDelete(variantGid) {
  if (!variantGid) return; // No variant, skip delete
  const data = await adminFetch(METAFIELDS_DELETE, {
    metafields: [
      {
        ownerId: variantGid,
        namespace: 'custom',
        key: 'bundle_json',
      },
    ],
  });
  throwOnUserErrors(data.metafieldsDelete.userErrors);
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
  const bundleId = await createMetaobject(TYPES.BUNDLE, bundleFields(form, bundleDiscountGid, itemGids));
  await metafieldsSet(parentVariantGid(form), bundleJson(form, bundleId));
  return bundleId;
}

export async function updateBundle(form, original) {
  const itemGids = await resolveItems(form);
  let bundleDiscountGid = null;
  if (form.discountMethod === DISCOUNT_METHODS.WHOLE) {
    bundleDiscountGid = await upsertDiscount(form.discount);
  }
  await updateMetaobject(form.id, bundleFields(form, bundleDiscountGid, itemGids));

  // Sync metafield on the current parent variant
  await metafieldsSet(parentVariantGid(form), bundleJson(form, form.id));

  // If parent variant changed, delete the metafield from the old parent variant
  const oldParentGid = parentVariantGid(original);
  const newParentGid = parentVariantGid(form);
  if (oldParentGid && oldParentGid !== newParentGid) {
    await metafieldsDelete(oldParentGid);
  }
}

export async function deleteBundle(id, variantGid) {
  const data = await adminFetch(DELETE_METAOBJECT, { id });
  throwOnUserErrors(data.metaobjectDelete.userErrors);
  await metafieldsDelete(variantGid);
  return data.metaobjectDelete.deletedId;
}
