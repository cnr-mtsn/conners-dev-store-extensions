import {
  BlockStack,
  reactExtension,
  TextBlock,
  Banner,
  useApi,
  Text,
  View,
  DropZone,
  Heading,
  TextField,
  Select,
  DatePicker,
  Checkbox,
  useAppMetafields
} from "@shopify/ui-extensions-react/customer-account";
import { formFields, getCustomer } from "./utils"
import { useEffect } from "react"
import { useState } from "react"
import RegistrationForm from "./RegistrationForm.jsx"
import { getMetafields } from "./utils.js"

export default reactExtension(
  "customer-account.profile.block.render",
  () => <ProductRegistration />
);

function ProductRegistration() {
  const { i18n } = useApi();
  const [customer, setCustomer] = useState(null);
  useEffect(() => {
    getCustomer().then((data) => setCustomer(data))
  }, []);


  return (
    <View padding="loose" border="base" cornerRadius="base" spacing="base">
      <BlockStack spacing="base">
        <Heading size="large">Product Registration</Heading>
        <RegistrationForm />
      </BlockStack>
    </View>
  );
}