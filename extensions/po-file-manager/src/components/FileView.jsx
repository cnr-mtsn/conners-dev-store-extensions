import { Button, InlineLayout, BlockStack, View } from "@shopify/ui-extensions-react/customer-account";
import { UploadContext } from "../context/uploaderContext.jsx";
import { useContext } from "react"
import ImagePreview from "./ImagePreview.jsx"
import FilePreview from "./FilePreview.jsx"


export default function FileView() {
    const { 
        getFile, 
        dropzoneOpen, 
        openDropzone, 
        closeDropzone, 
        setUploading, 
        setStagedFile, 
        setPoFile, 
        poFile,
        uploading,
        reset,
        remove
    } = useContext(UploadContext)

    const isImage = poFile?.type?.includes('image')

    console.log("PO File: ", poFile, "isImage: ", isImage)
    return (
        <BlockStack spacing="base" maxInlineSize={300}>
            {isImage ? <ImagePreview url={poFile.previewUrl}/> : <FilePreview name={poFile.name} />}
            <InlineLayout spacing="base">
                <Button onPress={reset}>Change</Button>
                <Button appearance="critical" onPress={remove}>Remove</Button>
            </InlineLayout>
        </BlockStack>
    );
}