import {
  BlockStack,
  reactExtension,
  TextBlock,
  Text,
  Banner,
  useApi,
  useAppMetafields,
  Button,
  DropZone,
  useOrder,
  Heading,
  View,
  Spinner
} from "@shopify/ui-extensions-react/customer-account";
import { UploadContext } from "../context/uploaderContext.jsx";
import { useContext } from "react"
import FileUpload from "./FileUpload.jsx"
import FileView from "./FileView.jsx"
import Skeleton from "./Skeleton.jsx"


export default function App() {
  const { 
        getFile, 
        dropzoneOpen, 
        openDropzone, 
        closeDropzone, 
        setUploading, 
        setStagedFile, 
        poFile,
        setPoFile, 
        uploading,
        loading
    } = useContext(UploadContext)
    
    if(loading) return <Skeleton />
    return (
        <View maxInlineSize={400} background="base" cornerRadius="base" padding="base">
            <BlockStack spacing="tight">
                <Heading level={2}>Purchase Order Upload</Heading>
                {!poFile ? <FileUpload /> : <FileView />}
            </BlockStack>
        </View>
    );
}