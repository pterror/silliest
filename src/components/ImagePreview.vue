<script setup lang="ts">
import ModalDialog from "./ModalDialog.vue";

/** A full-size view of one image over the page; mount it with `v-if`. */
defineProps<{
  src: string;
  /** The image's text alternative; empty or omitted when it has none. */
  alt?: string;
}>();
const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <ModalDialog
    class="ImagePreview transition-bg"
    label="Image preview"
    @close="emit('close')"
  >
    <img class="image-preview-image" :src="src" :alt="alt ?? ''" />
  </ModalDialog>
</template>

<style scoped>
.ImagePreview {
  width: 100vw;
  height: 100vh;
  background: var(--bg-darken);
  place-items: center;
  cursor: pointer;
}

.ImagePreview[open] {
  display: grid;
}

.ImagePreview::backdrop {
  background: none;
}

.ImagePreview:hover:not(:has(.image-preview-image:hover)) {
  background: var(--bg-darken-darker);
}

.image-preview-image {
  max-height: 95vh;
  max-width: 95vw;
  border-radius: var(--radius-default);
  cursor: auto;
}
</style>
