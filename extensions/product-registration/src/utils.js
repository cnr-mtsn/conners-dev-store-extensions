export const formFields = [
    { key: "category", label: "Category", type: "select", active: true }, 
    { key: "model", label: "Model", type: "select", active: true }, 
    { key: "subModel", label: "Sub Model", type: "select", active: true }, 
    { key: "serialNumber", label: "Serial Number", type: "text", active: true }, 
    { key: "retailer", label: "Retailer", type: "select", active: true }, 
    { key: "purchaseDate", label: "Purchase Date", type: "date_picker", active: true }, 
    { key: "purchasePrice", label: "Purchase Price", type: "text", active: true },
    { key: "proofOfPurchase", label: "Proof of Purchase", type: "file", active: false }, 
    { key: "proofOfSerialNumber", label: "Proof of Serial Number", type: "file", active: false }, 
    { key: "acceptMarketing", label: "Accept Marketing", type: "checkbox", content: "Yes, I would like to receive information on upcoming products, exclusive offers and events.", active: true }
];

export const storefrontApiQuery = async (query) => await fetch("shopify://customer-account/api/2025-01/graphql.json", {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    },
    body: JSON.stringify(query),
})

export const GET_CUSTOMER_QUERY = {
    query: `
        query {
            customer {
                id
                firstName
                lastName
                registeredProducts: metafield(namespace: "custom", key: "registered_products") {
                    jsonValue
                }
            }
        }
    `
};


export const GET_SHOP_METAFIELDS_QUERY = {
    query: `
        query {
            shop {
                categories: metafield(namespace: "registration", key: "categories") {
                    jsonValue
                }
                models: metafield(namespace: "registration", key: "models") {
                    jsonValue
                }
                retailers: metafield(namespace: "registration", key: "retailers") {
                    jsonValue
                }
            }
        }
    `
};


export const getCustomer = async () => {
    const data = await storefrontApiQuery(GET_CUSTOMER_QUERY)
        .then((response) => response.json())
        .then(({ data }) => {
            return data?.customer ?? { error: "Make sure you have access to the customer account API"}
        })
        .catch(console.error)

    return data
}

export const getMetafields = async () => {
    const data = await storefrontApiQuery(GET_SHOP_METAFIELDS_QUERY)
        .then((response) => response.json())
        .then(({ data }) => {
            if(Object.entries(data?.shop)?.length === 0) return { error: "Make sure you have access to the customer account API"}
            return {
                ...(data.shop.categories && { categories: data.shop.categories.jsonValue }),
                ...(data.shop.models && { models: data.shop.models.jsonValue }),
                ...(data.shop.retailers && { retailers: data.shop.retailers.jsonValue })
            }
        })
        .catch(console.error)

    return data
}

export const valuesToOptions = (key, values) => {
    return values.map(value => {
        if(key === "models") return { label: value.model, value: value.model }
        return { label: value, value: value }
    })
}

export const formatDate = date => {
    if(!date) return null
    // convert YYYY-MM-DD to MM-DD-YYYY
    const [year, month, day] = date.split("-")
    return [month, day, year].join("-")
}

export const unformatDate = date => {
    if(!date) return null
    // convert MM-DD-YYYY to YYYY-MM-DD
    const [month, day, year] = date.split("-")
    return [year, month, day].join("-")
}