import '@shopify/ui-extensions/preact';
import { render } from 'preact';



export default function FilePreview({ name }) {

    return (
        <s-text>{name}</s-text>
    );
}