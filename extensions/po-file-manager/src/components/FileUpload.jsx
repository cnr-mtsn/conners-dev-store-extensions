import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useOrder } from '@shopify/ui-extensions/customer-account/preact';

import { UploadContext } from "../context/uploaderContext.jsx";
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
    <s-stack justifyContent="center" alignContent="center" padding="base" gap="base" background="subdued" border="dashed" borderRadius="base" direction="block">
        {!stagedFile && <s-text>{uploading ? "Uploading..." : "Drag and drop your file here."}</s-text>}
        {dropzoneOpen && !stagedFile && 
            <s-drop-zone onInput={handleFileUpload} multiple={false} disabled={uploading} />
         }
        {dropzoneOpen && stagedFile && <UploadPreview />}
        {dropzoneOpen && uploading && <s-progress tone="auto" />}
        {!dropzoneOpen && <s-button variant="critical" onClick={() => openDropzone()} 
            kind="secondary"
        >
            Select Files
        </s-button>}
        {stagedFile && (
            <s-stack gap="base" direction="inline">
                <s-button onClick={saveFile} disabled={loading}>Save</s-button>
                <s-button onClick={reset} disabled={loading}>Clear</s-button>
            </s-stack>
        )}
    </s-stack>
  );
}