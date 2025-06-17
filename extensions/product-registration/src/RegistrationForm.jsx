import { Checkbox, DatePicker, Select, TextField, Form, Button, BlockStack, DateField } from '@shopify/ui-extensions-react/checkout'
import { DropZone } from '@shopify/ui-extensions-react/customer-account'
import React, { useEffect, useState } from 'react'
import { formatDate, getMetafields, unformatDate, valuesToOptions } from './utils'

export default function RegistrationForm() {
    const [metafields, setMetafields] = useState(null)
    const [formData, setFormData] = useState({})

    useEffect(() => {
        getMetafields().then((data) => setMetafields(data))
    }, []);

    const handleFileDrop = async files => console.log("handleFileDrop: ", files)
    const handleFileDropRejection = async files => console.log("handleFileDropRejection: ", files)
    const handleSubmit = async () => console.log("Form Data: ", formData)
    const handleChange = (key, value) => setFormData({ ...formData, [key]: value })
    const getSubmodels = () => {
        if(!formData?.model) return []
        return metafields?.models?.find(({ model }) => model === formData?.model)?.subModels ?? []
    }


    if(!metafields) return null

    return (
        <Form onSubmit={handleSubmit}>
            <BlockStack spacing="base">
                <Select label="Category" name="category" value={formData?.category ?? ""} options={valuesToOptions("categories", metafields?.categories)} onChange={val => handleChange('category', val)} />
                <Select label="Model" name="model" value={formData?.model ?? ""} options={valuesToOptions("models", metafields?.models)} onChange={val => handleChange('model', val)}/>
                <Select label="Submodel" name="submodel" value={formData?.subModel ?? ""} options={valuesToOptions("subModels", getSubmodels())} onChange={val => handleChange('subModel', val)} />
                <TextField label="Serial Number" name="serial_number" value={formData?.serialNumber ?? ""} onChange={val => handleChange('serialNumber', val)} />
                <Select label="Retailer" name="retailer" value={formData?.retailer ?? ""} options={valuesToOptions('retailers', metafields?.retailers)} onChange={val => handleChange('retailer', val)} />
                <DateField label="Purchase Date" name="purchase_date" value={formData?.purchaseDate} onChange={val => handleChange('purchaseDate', val)}/>
                <TextField label="Purchase Price" name="purchase_price" value={formData?.purchasePrice ?? ""} onChange={val => handleChange('purchasePrice', val)} />
                {/* <DropZone label="Proof of Purchase" onDrop={handleFileDrop} onDropRejected={handleFileDropRejection} />
                <DropZone label="Proof of Serial Number" onDrop={handleFileDrop} onDropRejected={handleFileDropRejection} /> */}
                <Checkbox label="Accept Marketing" name="accept_marketing" value={formData?.acceptsMarketing ?? false} checked={formData?.acceptsMarketing ?? false} onChange={bool => handleChange('acceptsMarketing', bool)}>Yes, I would like to receive information on upcoming products, exclusive offers and events.</Checkbox>
            </BlockStack>
            <Button submit>Submit</Button>
        </Form>
    )
}