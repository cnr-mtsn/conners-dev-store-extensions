import '@shopify/ui-extensions/preact';
import { render } from 'preact';


// 1. Choose an extension target
export default async () => {
  render(
	<Extension />
, document.body);
};

function Extension() {
	return null
	return (
		<s-box>
			<s-box />
			<s-box />
			<s-banner tone="success">This extension is rendering in a Draft Order's checkout</s-banner>
		</s-box>
	)
}
