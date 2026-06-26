// @ts-check

/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 */

/**
 * @type {CartTransformRunResult}
 */
const NO_CHANGES = {
  operations: [],
};

/**
 * Merges cart lines that share the same `_bundle_id` line item property into a
 * single bundle line. Within each group, the line flagged with
 * `_bundle_parent: true` supplies the published product variant that represents
 * the merged line (its title, image, and base price).
 *
 * @param {CartTransformRunInput} input
 * @returns {CartTransformRunResult}
 */
export function cartTransformRun(input) {
  /** @type {Map<string, CartTransformRunInput["cart"]["lines"]>} */
  const bundles = new Map();

  // Group every line that carries a `_bundle_id` by its value.
  for (const line of input.cart.lines) {
    const bundleId = line.bundleId?.value;
    if (!bundleId) {
      continue;
    }

    const group = bundles.get(bundleId);
    if (group) {
      group.push(line);
    } else {
      bundles.set(bundleId, [line]);
    }
  }

  const operations = [];

  for (const lines of bundles.values()) {
    // A lone line isn't a bundle.
    if (lines.length < 2) {
      continue;
    }

    // The line flagged `_bundle_parent: true` provides the variant that the
    // merged line displays as. Without a resolvable variant we can't merge.
    const parentLine = lines.find(
      (line) => line.bundleParent?.value?.toLowerCase() === "true",
    );
    if (
      parentLine == null ||
      parentLine.merchandise.__typename !== "ProductVariant"
    ) {
      continue;
    }

    operations.push({
      linesMerge: {
        parentVariantId: parentLine.merchandise.id,
        cartLines: lines.map((line) => ({
          cartLineId: line.id,
          quantity: line.quantity,
        })),
      },
    });
  }

  return operations.length > 0 ? { operations } : NO_CHANGES;
}
