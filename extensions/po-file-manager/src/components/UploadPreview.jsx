import '@shopify/ui-extensions/preact';
import { render } from 'preact';

import { UploadContext } from "../context/uploaderContext.jsx";
import ImagePreview from "./ImagePreview.jsx"
import FilePreview from "./FilePreview.jsx"


export default function UploadPreview() {
    const { stagedFile } = useContext(UploadContext)

    const isImage = stagedFile?.type?.includes('image')

    return (
        <s-box justifyContent="center" alignContent="center">
            {isImage ? <s-image Preview url={stagedFile.previewUrl} /> : <FilePreview file={stagedFile.name} />}
        </s-box>
    );
}