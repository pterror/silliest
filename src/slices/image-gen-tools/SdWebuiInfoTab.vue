<script setup lang="ts">
import InfoTabShell from "./InfoTabShell.vue";

defineProps<{
  fileName: string;
  metadata: string;
  imageUrl: string | undefined;
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const copy = (text: string) => {
  navigator.clipboard.writeText(text);
};
</script>

<template>
  <InfoTabShell
    :file-name="fileName"
    :image-url="imageUrl"
    :default-checked="defaultChecked"
    @close="emit('close')"
  >
    <h3>Metadata</h3>
    <div class="button-row">
      <button @click="copy(metadata)">Copy Metadata</button>
    </div>
    <p class="metadata">{{ metadata }}</p>
  </InfoTabShell>
</template>

<style scoped>
.metadata {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
