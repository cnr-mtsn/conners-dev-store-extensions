export const storefrontApiRequest = async query => {
    try {
        const response = await fetch('https://conners-dev-store.myshopify.com/api/2025-04/graphql.json', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Shopify-Storefront-Access-Token": "7ee74d8ee70ac9a42631e478400752d0"
            },
            body: JSON.stringify(query)
        })
        if(!response.ok) {
            console.error("Failed to fetch data from Storefront API");
            throw new Error("Failed to fetch data from Storefront API");
        }
        const data = await response.json()
        return data.data;
    } catch (error) {
        console.error(error);
        return { 
            error, 
            message: "An error occurred while fetching data from the Storefront API.", 
        }
    }
}

export const customerAccountApiRequest = async query => {
     try {
        const response = await fetch('shopify://customer-account/api/unstable/graphql.json', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(query)
        })
        if(!response.ok) {
            console.error("Failed to fetch data from Customer Account API");
            throw new Error("Failed to fetch data from Customer Account API");
        }
        const data = await response.json()
        return data.data;
    } catch (error) {
        console.error(error);
        return { 
            error, 
            message: "An error occurred while fetching data from the Customer Account API.", 
        }
    }
}

