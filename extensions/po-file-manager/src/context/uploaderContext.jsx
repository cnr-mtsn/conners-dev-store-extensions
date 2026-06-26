import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useApi, useAppMetafields, useOrder } from '@shopify/ui-extensions/customer-account/preact';

import { getFileById, saveFileToOrder, uploadFileToStore } from '../utils/operations';

// Create the context object
const UploadContext = createContext();

// Create a provider component
const UploadProvider = ({ children }) => {
    const [error, setError] = useState(null);
    const [poFile, setPoFile] = useState(null);
    const [largePreview, setLargePreview] = useState({
        open: false,
        url: ""
    })
    const [dropzoneOpen, setDropzoneOpen] = useState(false);
    const [stagedFile, setStagedFile] = useState(null)
    const [uploading, setUploading] = useState(false)
    const [loading, setLoading] = useState(true)

    const metafields = useAppMetafields({ namespace: "custom", key: "po_file"})
    const poFileId = metafields?.find(m => m.metafield.key === "po_file")?.metafield?.value
    const { id: orderId } = useOrder()
    const { ui } = useApi()


    useEffect(() => {
        getFile(poFileId)
    }, [])

    const openDropzone = () => {
        if (!dropzoneOpen) setDropzoneOpen(true);
    };

    const closeDropzone = () => {
        if (dropzoneOpen) setDropzoneOpen(false);
    };

    const getFile = async (fileId) => {
        if (!fileId) {
            setLoading(false)
            return null;
        }
        const file = await getFileById(fileId);
        setPoFile(file);
        setLoading(false)
        return
    };
    const saveFile = async () => {
        if(!stagedFile) {
            console.error("No staged file to save.");
            return;
        }
        setLoading(true)
        const savedFile = await saveFileToOrder(stagedFile.id, orderId)
        if(savedFile.error) {
            setError(savedFile.error)
            return { error: savedFile.error };
        }
        ui.forceDataRefresh("File saved to order!")
    }
    const reset = async () => {
        setStagedFile(null)
        setPoFile(null)
        setError(null)
        setUploading(false)
    }

    const remove = async () => {
        const removeFile = await saveFileToOrder(null, orderId)
        console.log("Remove file response: ", removeFile)
        if(removeFile.ok) ui.forceDataRefresh("File removed from order!")
    }

    const uploadFile = async (file) => {
        if (!file) {
            console.error("No file provided.");
            return;
        }
        try {
            if(stagedFile) setStagedFile(null)
            setUploading(true)
            const data = await uploadFileToStore(file, orderId);
            setStagedFile(data);
            setUploading(false)
            return data
        } catch (err) {
            console.error("Error uploading file:", err);
            setError(err);
            setUploading(false)
        }
    }


    return (
        <UploadContext.Provider value={{ 
            poFile, 
            setPoFile,
            getFile, 
            openDropzone, 
            closeDropzone, 
            dropzoneOpen, 
            stagedFile, 
            setStagedFile, 
            uploading, 
            setUploading,
            error, 
            setError,
            uploadFile,
            saveFile,
            loading,
            reset,
            remove
        }}>
            {children}
        </UploadContext.Provider>
    );
};

export { UploadContext, UploadProvider };