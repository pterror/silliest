<script setup lang="ts">
import CopyButton from "../../components/CopyButton.vue";
import InfoTabShell from "./InfoTabShell.vue";

defineProps<{
  fileName: string;
  metadata: string;
  imageUrl: string | undefined;
  problems: readonly string[];
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <InfoTabShell
    :file-name="fileName"
    :image-url="imageUrl"
    :problems="problems"
    :default-checked="defaultChecked"
    @close="emit('close')"
  >
    <h3>Metadata</h3>
    <div class="button-row">
      <CopyButton :text="metadata">Copy Metadata</CopyButton>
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
