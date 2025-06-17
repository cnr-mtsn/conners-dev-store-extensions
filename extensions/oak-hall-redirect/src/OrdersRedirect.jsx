import {
  BlockStack,
  reactExtension,
  TextBlock,
  Banner,
  useApi,
  Link,
  Button,
  Page,
  Text,
  Progress,
  View,
  Heading,
  Image,
  InlineStack,
  BlockSpacer,
  useAppMetafields,
  useMetafield,
  useSettings
} from "@shopify/ui-extensions-react/customer-account";
import { useEffect, useState } from "react"
import { GET_CUSTOMER_QUERY, GET_PAGE_QUERY } from "./utils/queries"
import { customerAccountApiRequest, storefrontApiRequest } from "./utils/data"

export default reactExtension(
  "customer-account.order-index.block.render",
  () => <SchoolLink />
);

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
    <View>
      <Progress />
      <Text>Redirecting you to your school's unique URL</Text>
      <Text>If you are not redirected, please visit <Link to={customer?.schoolPage?.onlineStoreUrl} external={true}>{customer?.schoolPage?.onlineStoreUrl}</Link></Text>
    </View>
  )
  const ManualRedirect = () => (
    <View>
      <Heading>Welcome, {customer?.displayName ?? "No name found"}!</Heading>
      <BlockSpacer />
      <TextBlock>
        <BlockStack spacing="none">
          <Text>
            Please visit the link below to start your graduation regalia order.
          </Text>
          <Link to={customer?.schoolPage?.onlineStoreUrl} external={true}>
            Start Order
          </Link>
        </BlockStack>
      </TextBlock>
    </View>
  )
  const NoSchool = () => (
    <View>
      <Heading>Welcome, {customer?.displayName ?? "No name found"}!</Heading>
      <BlockSpacer />
      <TextBlock>
        <BlockStack spacing="none">
          <Text>
            We could not find a school associated with your account. Please contact support for assistance.
          </Text>
        </BlockStack>
      </TextBlock>
    </View>
  )
  if(!customer) return null
  console.log("Customer: ", customer)
  return (
    <Page>
      <View inlineAlignment="center">
        <View border="base" padding="loose" maxInlineSize={1000} inlineAlignment="center">
          <InlineStack 
            maxInlineSize={400}
            inlineAlignment="center"
          >
            <Image fit="contain" cornerRadius="base"  source={customer?.schoolPage?.school?.Logo} />
          </InlineStack>
          <BlockSpacer />
          {customer?.schoolPage ? method === "automatic" ? <AutoRedirect /> : <ManualRedirect /> : <NoSchool />}
        </View>
      </View>
    </Page>
  );
}