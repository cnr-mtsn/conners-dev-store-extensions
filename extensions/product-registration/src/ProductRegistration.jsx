import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useApi, useAppMetafields } from '@shopify/ui-extensions/customer-account/preact';

import { formFields, getCustomer } from "./utils"
import RegistrationForm from "./RegistrationForm.jsx"
import { getMetafields } from "./utils.js"

export default async () => {
  render(<ProductRegistration />, document.body);
};

function ProductRegistration() {
  const { i18n } = useApi();
  const [customer, setCustomer] = useState(null);
  useEffect(() => {
    getCustomer().then((data) => setCustomer(data))
  }, []);


  return (
    <s-box padding="large" border="base" borderRadius="base" gap="base">
      <s-stack gap="base" direction="block">
        <s-heading size="large">Product Registration</s-heading>
        <RegistrationForm />
      </s-stack>
    </s-box>
  );
}