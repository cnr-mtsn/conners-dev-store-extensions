/**
 * @typedef {import("../generated/api").RunInput} RunInput
 * @typedef {import("../generated/api").FunctionRunResult} FunctionRunResult
 */

/**
 * @type {FunctionRunResult}
 */
const EMPTY_DISCOUNT = {
	discounts: [],
}

/**
 * @param {RunInput} input
 * @returns {FunctionRunResult}
 */
export function run(input) {
	if (!input?.cart) {
		return EMPTY_DISCOUNT
	}
	const { cart } = input
	const applyDiscount = cart?.isCompanyAddress?.value === "true"

	const selectedDeliveryOption =
		cart?.deliveryGroups?.[0]?.selectedDeliveryOption

	if (applyDiscount && selectedDeliveryOption?.handle) {
		return {
			discounts: [
				{
					message: "Free Shipping [Company Address]",
					value: {
						percentage: {
							value: 100,
						},
					},
					targets: [
						{
							deliveryOption: {
								handle: selectedDeliveryOption.handle,
							},
						},
					],
				},
			],
		}
	}

	return EMPTY_DISCOUNT
}
