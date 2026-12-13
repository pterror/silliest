<script setup lang="ts">
import { ref } from "vue";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import { vEnlargeImages } from "../../lib/enlargeImages";

defineProps<{
  fileName: string;
  imageUrl: string | undefined;
  /** Why parts of the image's metadata were skipped. */
  problems: readonly string[];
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
    <ul v-if="problems.length" class="problems error-message">
      <li v-for="(problem, i) in problems" :key="i">{{ problem }}</li>
    </ul>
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

.problems {
  margin: 0;
}
</style>
