import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useApi, useAttributeValues } from '@shopify/ui-extensions/checkout/preact';

// 1. Choose an extension target
export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
	const { extension } = useApi()

	// 2. Read the two cart attributes the demo cares about. useAttributeValues
	// returns values positionally (same order as the keys) and re-renders
	// automatically whenever those attributes change on the cart. These are the
	// same attributes set by the cart permalink's `attributes[VIN]`/`attributes[EIN]`.
	const [vin, ein] = useAttributeValues(["VIN", "EIN"])

	//{shop}.myshopify.com/cart/{VARIANT_ID}:{QTY}?attributes[VIN]={VIN_VALUE}&attributes[EIN]={EIN_VALUE}
	// https://conners-dev-store.myshopify.com/cart/52486756532517:1?attributes[VIN]=1FT37FHUI39DJ25&attributes[EIN]=88-2942650
	// 3. Render a UI
	https: return (
		<s-stack direction="block" gap="base">
			<s-banner heading="Vermeer Demo" tone="info">
				Reading cart attributes from target {extension.target}
			</s-banner>

			<s-section heading="Cart attributes from permalink">
				<s-stack direction="block" gap="small-100">
					<s-text>
						<s-text type="strong">VIN:</s-text>{" "}
						{vin || "Not provided"}
					</s-text>
					<s-text>
						<s-text type="strong">EIN:</s-text>{" "}
						{ein || "Not provided"}
					</s-text>
				</s-stack>
			</s-section>
		</s-stack>
	)
}
