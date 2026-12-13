<script setup lang="ts">
import { ref } from "vue";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";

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
      class="image transition-bg darken-on-hover"
      :src="imageUrl"
      @click="fullscreenPreviewVisible = true"
    />
    <slot />
  </div>
  <ImagePreview
    v-if="fullscreenPreviewVisible && imageUrl"
    :src="imageUrl"
    @close="fullscreenPreviewVisible = false"
  />
</template>

<style scoped>
.image {
  height: 256px;
  margin: 0 auto;
  cursor: pointer;
  border-radius: 0.25em;
}
</style>
