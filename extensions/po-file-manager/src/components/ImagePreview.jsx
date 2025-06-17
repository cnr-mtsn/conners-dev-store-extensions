import {
  BlockStack,
  Image,
  Modal,
  Pressable,
  View,
  ResourceItem
} from "@shopify/ui-extensions-react/customer-account";


export default function ImagePreview({ url }) {
    return (
      <Pressable 
      border="none"
        overlay={
          <Modal title="Preview" padding="large" size="large">
            <ResourceItem>
              <Image source={url} fit="contain" />
            </ResourceItem>
          </Modal>
        }>
        <View>
          <Image source={url} />
        </View>
      </Pressable>
    );
}