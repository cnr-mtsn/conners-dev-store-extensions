import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useApi } from '@shopify/ui-extensions/customer-account/preact';

import { UploadProvider } from "./context/uploaderContext.jsx"
import App from "./components/App.jsx"

export default async () => {
  render(<PoFileManager />, document.body);
};

function PoFileManager() {
  const { i18n } = useApi();


  return (
    <UploadProvider>
      <App />
    </UploadProvider>
  );
}