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
  Spinner,
  SkeletonText,
  SkeletonImage
} from "@shopify/ui-extensions-react/customer-account";
import { UploadContext } from "../context/uploaderContext.jsx";
import { useContext } from "react"
import FileUpload from "./FileUpload.jsx"
import FileView from "./FileView.jsx"


export default function Skeleton() {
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
    
    return (
        <View maxInlineSize={400} background="base" cornerRadius="base" padding="base">
            <BlockStack spacing="tight">
                <SkeletonText size="large" />
                <SkeletonImage blockSize={400} inlineSize="fill" />
            </BlockStack>
        </View>
    );
}