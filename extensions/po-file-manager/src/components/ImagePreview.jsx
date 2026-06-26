import '@shopify/ui-extensions/preact';
import { render } from 'preact';



export default function ImagePreview({ url }) {
    return (
      <s-clickable border="none" overlay={ <s-modal title="Preview" padding="large" size="large">
            <ResourceItem>
              <s-image src={url} fit="contain" />
            </ResourceItem>
          </s-modal>
        }>
        <s-box>
          <s-image src={url} />
        </s-box>
      </s-clickable>
    );
}