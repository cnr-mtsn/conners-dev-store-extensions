import {
  useApi,
  reactExtension,
} from "@shopify/ui-extensions-react/customer-account";
import { UploadProvider } from "./context/uploaderContext.jsx"
import App from "./components/App.jsx"

export default reactExtension(
  "customer-account.order-status.block.render",
  () => <PoFileManager />
);

function PoFileManager() {
  const { i18n } = useApi();


  return (
    <UploadProvider>
      <App />
    </UploadProvider>
  );
}