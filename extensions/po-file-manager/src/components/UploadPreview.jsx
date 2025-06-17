import { ResourceItem, View } from "@shopify/ui-extensions-react/customer-account";
import { UploadContext } from "../context/uploaderContext.jsx";
import { useContext } from "react"
import ImagePreview from "./ImagePreview.jsx"
import FilePreview from "./FilePreview.jsx"


export default function UploadPreview() {
    const { stagedFile } = useContext(UploadContext)

    const isImage = stagedFile?.type?.includes('image')

    return (
        <View inlineAlignment="center" blockAlignment="center">
            {isImage ? <ImagePreview url={stagedFile.previewUrl} /> : <FilePreview file={stagedFile.name} />}
        </View>
    );
}