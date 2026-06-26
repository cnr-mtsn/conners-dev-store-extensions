import { describe, it, expect } from 'vitest';
import { cartDeliveryOptionsDiscountsGenerateRun } from './cart_delivery_options_discounts_generate_run';

/**
 * @typedef {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunResult} CartDeliveryOptionsDiscountsGenerateRunResult
 */

describe('shipping discounts function', () => {
  it('returns no discounts without configuration', () => {
    const result = cartDeliveryOptionsDiscountsGenerateRun({
      discountNode: {
        metafield: null
      }
    });
    const expected = /** @type {CartDeliveryOptionsDiscountsGenerateRunResult} */ ({
      operations: [],
    });

    expect(result).toEqual(expected);
  });
});