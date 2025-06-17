export const GET_CUSTOMER_QUERY = {
    query: `
        query {
            customer {
                displayName
                emailAddress {
                    emailAddress
                }
            }
        }
    `
};

export const GET_ORDER_QUERY = orderId => ({
    query: `
        query {
            order(id: "${orderId}") {
                id
                name 
                number 
                cancelledAt
                requestedCancellation: metafield(namespace: "custom", key: "cancellation_requested") {
                    value 
                    updatedAt
                }
            }
        }
    `
})

export const SET_METAFIELD_MUTATION = (orderId, type, namespace, key, value) => ({
    query: `
        mutation($metafields: [MetafieldsSetInput!]!) {
            metafieldsSet(metafields: $metafields) {
                metafields {
                    namespace 
                    key 
                    value 
                    createdAt
                    updatedAt
                }
                userErrors {
                    field 
                    message 
                    code
                }
            }
        }
    `,
    variables: {
        metafields: [
            {
                ownerId: orderId,
                namespace,
                key,
                type,
                value
            }
        ]
    }
})