<script setup lang="ts">
import { ref } from "vue";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import { vEnlargeImages } from "../../lib/enlargeImages";

defineProps<{
  fileName: string;
  imageUrl: string | undefined;
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const fullscreenPreviewVisible = ref(false);
</script>

<template>
  <TabTitle
    :label="fileName"
    :selected="defaultChecked"
    closable
    @close="emit('close')"
  />
  <div class="InfoTabContents tab-contents">
    <img
      v-if="imageUrl"
      v-enlarge-images="() => (fullscreenPreviewVisible = true)"
      class="image"
      :src="imageUrl"
      :alt="fileName"
    />
    <slot />
  </div>
  <ImagePreview
    v-if="fullscreenPreviewVisible && imageUrl"
    :src="imageUrl"
    :alt="fileName"
    @close="fullscreenPreviewVisible = false"
  />
</template>

<style scoped>
.image {
  height: 256px;
  margin: 0 auto;
  border-radius: 0.25em;
}
</style>
