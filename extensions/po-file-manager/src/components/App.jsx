import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useApi, useAppMetafields, useOrder } from '@shopify/ui-extensions/customer-account/preact';

import { UploadContext } from "../context/uploaderContext.jsx";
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
        <s-box maxInlineSize={400} background="base" borderRadius="base" padding="base">
            <s-stack gap="small" direction="block">
                <s-heading level={2}>Purchase Order Upload</s-heading>
                {!poFile ? <FileUpload /> : <FileView />}
            </s-stack>
        </s-box>
    );
}