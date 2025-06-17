import {
    Text,
    Button,
    DropZone,
    useOrder,
    InlineStack,
    BlockStack,
    Progress,
} from "@shopify/ui-extensions-react/customer-account";
import { UploadContext } from "../context/uploaderContext.jsx";
import { useContext } from "react"
import UploadPreview from "./UploadPreview.jsx"


export default function FileUpload() {

  const { 
        getFile, 
        dropzoneOpen, 
        openDropzone, 
        closeDropzone, 
        setUploading, 
        stagedFile,
        setStagedFile, 
        setPoFile, 
        uploading,
        uploadFile,
        loading,
        saveFile,
        reset
    } = useContext(UploadContext)


   const handleFileUpload = async (files) => {
    const file = files[0];
    if (!file) {
      console.error("No file provided.");
      return;
    }
    const uploadedFile = await uploadFile(file)
    console.log("Uploaded File: ", uploadedFile)
  };
  return (
    <BlockStack inlineAlignment="center" blockAlignment="center" padding="base" spacing="base" background="subdued" border="dashed" cornerRadius="base">
        {!stagedFile && <Text>{uploading ? "Uploading..." : "Drag and drop your file here."}</Text>}
        {dropzoneOpen && !stagedFile && 
            <DropZone
                onInput={handleFileUpload}
                multiple={false}
                disabled={uploading}
            />
         }
        {dropzoneOpen && stagedFile && <UploadPreview />}
        {dropzoneOpen && uploading && <Progress tone="auto"/>}
        {!dropzoneOpen && <Button 
            appearance="critical" 
            onPress={() => openDropzone()} 
            kind="secondary"
        >
            Select Files
        </Button>}
        {stagedFile && (
            <InlineStack spacing="base">
                <Button onPress={saveFile} disabled={loading}>Save</Button>
                <Button onPress={reset} disabled={loading}>Clear</Button>
            </InlineStack>
        )}
    </BlockStack>
  );
}