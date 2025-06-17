export const GET_CUSTOMER_QUERY = ({
    query: `
        query {
            customer {
                firstName
                displayName
                schoolUrl: metafield(namespace: "custom", key: "school_url") {
                    value
                }
            }
        }
    `
})

export const GET_PAGE_QUERY = handle => ({
    query: `
        query {
            pages(first: 1, query: "handle:${handle}") {
                nodes {
                    id
                    handle
                    onlineStoreUrl
                    school: metafield(namespace: "custom", key: "school") {
                        value
                    }
                }
            }
        }
    `
})