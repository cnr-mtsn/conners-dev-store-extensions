import '@shopify/ui-extensions/preact';
import {render} from "preact";

// 1. Export the extension
export default async () => {
  render(<Extension />, document.body)
};

function Extension() {
  // 2. Check instructions for feature availability
  if (!shopify.instructions.value.metafields.canSetCartMetafields) {
    return (
      <s-banner heading="Location Selection Link" tone="warning">
        {shopify.i18n.translate("metafieldChangesAreNotSupported")}
      </s-banner>
    );
  }



  // 3. Render a UI
  return (
    <s-button
      href="https://shopify.com/70279397669/account/locations"
      target="_blank"
      variant="primary"
    >
      Change Location
    </s-button>
  )

}
