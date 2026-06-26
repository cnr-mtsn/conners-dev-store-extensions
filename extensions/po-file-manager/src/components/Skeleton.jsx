import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useApi, useAppMetafields, useOrder } from '@shopify/ui-extensions/customer-account/preact';

import { UploadContext } from "../context/uploaderContext.jsx";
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
        <s-box maxInlineSize={400} background="base" borderRadius="base" padding="base">
            <s-stack gap="small" direction="block">
                <s-skeleton-paragraph size="large" />
                <SkeletonImage blockSize={400} inlineSize="fill" />
            </s-stack>
        </s-box>
    );
}