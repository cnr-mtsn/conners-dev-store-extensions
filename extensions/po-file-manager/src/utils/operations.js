import { GET_CUSTOMER_QUERY, GET_ORDER_QUERY, SET_METAFIELD_MUTATION } from "./queries.js"


const API_URL = process.env.NODE_ENV == "development" ? "https://01d4-97-186-167-212.ngrok-free.app" : "https://sunnen-po-file-upload-d5bdafb5eqg4g5d5.eastus-01.azurewebsites.net"
// const API_URL = "https://sunnen-po-file-upload-d5bdafb5eqg4g5d5.eastus-01.azurewebsites.net"

export const sendRequest = async (path, body) => {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "accept": "application/json",
      },
      body: JSON.stringify(body)
    })
    if(response.status !== 200) throw new Error("Failed to send request")
    const data = await response.json()
    return data
  } catch (err) {
    console.error("Error sending request: ", err);
    return { error: err.message || "An error occurred" }
  }
}
export const getFileById = async (fileId) => {
  try {
    const data = await sendRequest('/getFile', { fileId})
    if(data.file.image) return {
      previewUrl: data.file.preview.image.url,
      url: data.file.image.url,
      id: data.file.id,
      type: data.file.mimeType,
      name: data.file.alt

    }
    if(data.file.mimeType === "application/pdf") return { 
      previewUrl: data.file.preview.image.url, 
      url: data.file.url,
      id: data.file.id, 
      type: data.file.mimeType,
      name: data.file.alt
    }
    return data;
  } catch (err) {
    console.error("Error fetching file: ", err);
  }
}

export const uploadFileToStore = async (file, orderId) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = async () => {
      const base64String = reader.result.split(',')[1];

      try {
        const upload = await sendRequest('/upload', {
          file: {
            name: file.name,
            type: file.type,
            content: base64String,
          },
          order: {
            id: orderId
          }
        })
        if(!upload || upload.error) {
          console.log("Upload error: ", upload.error)
          reject(new Error(upload.error || "Failed to upload file"));
        }
        resolve(upload);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };
  });
};

export const saveFileToOrder = async (fileId, orderId) => {
  try {
    const response = await fetch(`${API_URL}/saveMetafield`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "accept": "application/json",
      },
      body: JSON.stringify({
        fileId,
        orderId
      })
    })
    if(response.status !== 200) throw new Error("Failed to save file to order")
    const data = await response.json()
    // console.log("saveFileToOrder data: ", data)
    return data
  } catch (err) {
    console.error("Error saving file to order: ", err);
    return { error: err }
  }
}
