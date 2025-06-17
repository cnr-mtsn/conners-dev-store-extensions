import {
	reactExtension,
	Banner,
	View,
	BlockSpacer,
} from "@shopify/ui-extensions-react/checkout"

// 1. Choose an extension target
export default reactExtension("purchase.checkout.block.render", () => (
	<Extension />
))

function Extension() {
	return null
	return (
		<View>
			<BlockSpacer />
			<BlockSpacer />
			<Banner status="success">This extension is rendering in a Draft Order's checkout</Banner>
		</View>
	)
}
