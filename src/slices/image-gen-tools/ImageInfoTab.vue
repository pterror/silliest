<script setup lang="ts">
import { computedAsync } from "@vueuse/core";
import { onMounted, onUnmounted, ref } from "vue";
import ComfyuiInfoTab from "./ComfyuiInfoTab.vue";
import InfoTabShell from "./InfoTabShell.vue";
import { extractMetadata, type ImageMetadata } from "./metadata";
import NovelaiInfoTab from "./NovelaiInfoTab.vue";
import SdWebuiInfoTab from "./SdWebuiInfoTab.vue";

const props = defineProps<{
  file: File;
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

const metadata = computedAsync(
  (): Promise<ImageMetadata> =>
    extractMetadata(props.file).catch((error: unknown) => {
      console.error(`Could not read metadata from '${props.file.name}'`, error);
      return { type: "none", value: `Could not read metadata: ${error}` };
    }),
);
</script>

<template>
  <SdWebuiInfoTab
    v-if="metadata?.type === 'sd-webui'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    @close="emit('close')"
  />
  <ComfyuiInfoTab
    v-else-if="metadata?.type === 'comfyui'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    @close="emit('close')"
  />
  <NovelaiInfoTab
    v-else-if="metadata?.type === 'novelai'"
    :file-name="file.name"
    :metadata="metadata.value"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
    @close="emit('close')"
  />
  <InfoTabShell
    v-else-if="metadata?.type === 'none'"
    :file-name="file.name"
    :default-checked="defaultChecked"
    :image-url="imageUrl"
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
