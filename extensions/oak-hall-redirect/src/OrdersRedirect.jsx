import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useApi, useAppMetafields, useMetafield, useSettings } from '@shopify/ui-extensions/customer-account/preact';

import { GET_CUSTOMER_QUERY, GET_PAGE_QUERY } from "./utils/queries"
import { customerAccountApiRequest, storefrontApiRequest } from "./utils/data"

export default async () => {
  render(<SchoolLink />, document.body);
};

function SchoolLink() {
  const [customer, setCustomer] = useState(null)

  const { navigation } = useApi()

  const { redirect_method } = useSettings()
  console.log("Redirect Method: ", redirect_method)

  const method = redirect_method?.toLowerCase()?.trim() == "automatic" ? "automatic" : "manual"
  console.log("Method: ", method)
  useEffect(() => {
    try {
      const getCustomer = async () => await customerAccountApiRequest(GET_CUSTOMER_QUERY)
        
      getCustomer().then(async customerData => {
        if(customerData.customer) {
          if(!customerData.customer.schoolUrl?.value) {
            console.warn("No school url found for customer");
            setCustomer(customerData.customer)
            return;
          }
          const getHandle = url => url.split('.com/pages/')[1]
          const handle = getHandle(customerData.customer.schoolUrl.value)
          console.log("Handle: ", handle)
          const pagesData = await storefrontApiRequest(GET_PAGE_QUERY(handle))
          console.log("Pages Data: ", pagesData)
          if(!pagesData.pages.nodes.length) {
            console.log("No page found for handle: ", handle);
            setCustomer(customerData.customer)
            return;
          }
          const page = pagesData.pages.nodes[0]
          const schoolPage = {
              page,
              school: JSON.parse(page.school?.value || "{}")
            }
          setCustomer({
            ...customerData.customer, 
            schoolPage
          })
          
          if(method === "automatic") {
            navigation.navigate(schoolPage?.onlineStoreUrl);
          }
        }
      })
    } catch (error) {
      console.error("Error fetching customer data:", error);
    }
  }, [])

  const AutoRedirect = () => (
    <s-box>
      <s-progress />
      <s-text>Redirecting you to your school's unique URL</s-text>
      <s-text>If you are not redirected, please visit <s-link href={customer?.schoolPage?.onlineStoreUrl} target={true}>{customer?.schoolPage?.onlineStoreUrl}</s-link></s-text>
    </s-box>
  )
  const ManualRedirect = () => (
    <s-box>
      <s-heading>Welcome, {customer?.displayName ?? "No name found"}!</s-heading>
      <s-box />
      <s-paragraph>
        <s-stack gap="none" direction="block">
          <s-text>
            Please visit the link below to start your graduation regalia order.
          </s-text>
          <s-link href={customer?.schoolPage?.onlineStoreUrl} target={true}>
            Start Order
          </s-link>
        </s-stack>
      </s-paragraph>
    </s-box>
  )
  const NoSchool = () => (
    <s-box>
      <s-heading>Welcome, {customer?.displayName ?? "No name found"}!</s-heading>
      <s-box />
      <s-paragraph>
        <s-stack gap="none" direction="block">
          <s-text>
            We could not find a school associated with your account. Please contact support for assistance.
          </s-text>
        </s-stack>
      </s-paragraph>
    </s-box>
  )
  if(!customer) return null
  console.log("Customer: ", customer)
  return (
    <s-page>
      <s-box justifyContent="center">
        <s-box border="base" padding="large" maxInlineSize={1000} justifyContent="center">
          <s-stack maxInlineSize={400} justifyContent="center" direction="inline">
            <s-image fit="contain" borderRadius="base" src={customer?.schoolPage?.school?.Logo} />
          </s-stack>
          <s-box />
          {customer?.schoolPage ? method === "automatic" ? <AutoRedirect /> : <ManualRedirect /> : <NoSchool />}
        </s-box>
      </s-box>
    </s-page>
  );
}