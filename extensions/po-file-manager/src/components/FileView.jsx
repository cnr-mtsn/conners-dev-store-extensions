import '@shopify/ui-extensions/preact';
import { render } from 'preact';

import { UploadContext } from "../context/uploaderContext.jsx";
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
        <s-stack gap="base" maxInlineSize={300} direction="block">
            {isImage ? <s-image Preview url={poFile.previewUrl} /> : <FilePreview name={poFile.name} />}
            <s-grid gap="base">
                <s-button onClick={reset}>Change</s-button>
                <s-button variant="critical" onClick={remove}>Remove</s-button>
            </s-grid>
        </s-stack>
    );
}