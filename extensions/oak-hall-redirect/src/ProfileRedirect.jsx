import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useApi } from '@shopify/ui-extensions/customer-account/preact';


export default async () => {
  render(<SchoolLink />, document.body);
};

function SchoolLink() {
  const [customer, setCustomer] = useState(null)
  const [progressValue, setProgressValue] = useState(0)

  const { i18n } = useApi();
  const { navigation } = useApi()

  const GET_CUSTOMER_QUERY = {
    query: `
      query {
        customer {
          schoolUrl: metafield(namespace: "custom", key: "school_url") {
            value
          }
        }
      }
    `
  }

  useEffect(() => {
    try {
      const getCustomer = async () => {
        const response = await fetch('shopify://customer-account/api/unstable/graphql.json', {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(GET_CUSTOMER_QUERY)
        })
        if(!response.ok) {
          console.error("Failed to fetch customer data");
          throw new Error("Failed to fetch customer data");
        }
        const data = await response.json()
        return data.data.customer;
      }
      getCustomer().then(customerData => {
        if(customerData) {
          console.log("getCustomer: ", customerData);
          setCustomer(customerData)
          if(!customerData.schoolUrl || !customerData.schoolUrl.value) {
            console.warn("No school URL found for customer");
            return; 
          }
            // Start progress increment every second
            // let progress = 0;
            // const intervalId = setInterval(() => {
            //   progress += 20;
            //   setProgressValue(progress);
            //   if (progress >= 100) {
            //     clearInterval(intervalId);
            //   }
            // }, 200);

            setTimeout(() => {
              navigation.navigate(customerData.schoolUrl?.value);
              // clearInterval(intervalId);
            }, 3000);
        }
      })
    } catch (error) {
      console.error("Error fetching customer data:", error);
    }
  }, [])

  const progressProps = {
    accessibilityLabel: "Redirecting to school URL",
    id: "school-url-redirect-progress",
    tone: "critical", // options: "critical", "auto"
    max: 100, // any floating point number greater than 0, used with `value` to determine the progress
    value: null, // any floating point number greater than or equal to 0 and less than or equal to `max`, null shows bouncing progress bar

  }
  return (
    <s-page title="Start your Order">
      <s-progress {...progressProps} />
      <s-text>Redirecting you to your school's unique URL</s-text>
      <s-text>If you are not redirected, please visit <s-link href={customer?.schoolUrl?.value} target={true}>{customer?.schoolUrl?.value}</s-link></s-text>
    </s-page>
  );
}