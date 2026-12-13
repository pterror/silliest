<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import ComfyuiInfoTab from "./ComfyuiInfoTab.vue";
import InfoTabShell from "./InfoTabShell.vue";
import type { ImageMetadata } from "./metadata";
import NovelaiInfoTab from "./NovelaiInfoTab.vue";
import SdWebuiInfoTab from "./SdWebuiInfoTab.vue";

const props = defineProps<{
  file: File;
  metadata: ImageMetadata;
  problems: readonly string[];
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const imageUrl = ref<string | undefined>(undefined);

onMounted(() => {
  imageUrl.value = URL.createObjectURL(props.file);
});

onUnmounted(() => {
  if (!imageUrl.value) return;
  URL.revokeObjectURL(imageUrl.value);
});
</script>

<template>
  <SdWebuiInfoTab
    v-if="metadata.type === 'sd-webui'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    :problems="problems"
    @close="emit('close')"
  />
  <ComfyuiInfoTab
    v-else-if="metadata.type === 'comfyui'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    :problems="problems"
    @close="emit('close')"
  />
  <NovelaiInfoTab
    v-else-if="metadata.type === 'novelai'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    :problems="problems"
    @close="emit('close')"
  />
  <InfoTabShell
    v-else
    :file-name="file.name"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    :problems="problems"
    @close="emit('close')"
  >
    <p class="message">{{ metadata.value }}</p>
  </InfoTabShell>
</template>

<style scoped>
.message {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
