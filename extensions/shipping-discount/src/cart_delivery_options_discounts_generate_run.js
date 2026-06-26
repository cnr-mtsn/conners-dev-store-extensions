/**
 * @typedef {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunInput} CartDeliveryOptionsDiscountsGenerateRunInput
 * @typedef {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunResult} CartDeliveryOptionsDiscountsGenerateRunResult
 */

/**
 * @type {CartDeliveryOptionsDiscountsGenerateRunResult}
 */
const EMPTY_DISCOUNT = {
	operations: [],
}

/**
 * @param {CartDeliveryOptionsDiscountsGenerateRunInput} input
 * @returns {CartDeliveryOptionsDiscountsGenerateRunResult}
 */
export function cartDeliveryOptionsDiscountsGenerateRun(input) {
	if (!input?.cart) {
		return EMPTY_DISCOUNT
	}
	const { cart } = input
	const applyDiscount = cart?.isCompanyAddress?.value === "true"

	const selectedDeliveryOption =
		cart?.deliveryGroups?.[0]?.selectedDeliveryOption

	if (applyDiscount && selectedDeliveryOption?.handle) {
		return {
			operations: [
				{
					deliveryDiscountsAdd: {
						selectionStrategy: "ALL",
						candidates: [
							{
								targets: [
									{
										deliveryOption: {
											handle: selectedDeliveryOption.handle,
										},
									},
								],
								value: {
									percentage: {
										value: 100,
									},
								},
								message: "Free Shipping [Company Address]",
								associatedDiscountCode: null,
							},
						],
					},
				},
			],
		}
	}

	return EMPTY_DISCOUNT
}
