<script setup lang="ts">
import { ref, Teleport } from "vue";
import TabTitle from "../../components/TabTitle.vue";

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
  <Teleport v-if="fullscreenPreviewVisible && imageUrl" to="body">
    <div
      class="fullscreen-preview transition-bg"
      @click="fullscreenPreviewVisible = false"
    >
      <img :src="imageUrl" @click.stop />
    </div>
  </Teleport>
</template>

<style scoped>
.image {
  height: 256px;
  margin: 0 auto;
  cursor: pointer;
  border-radius: 0.25em;
}

.fullscreen-preview:hover:not(:has(> *:hover)) {
  cursor: pointer;
  background: var(--bg-darken-darker);
}
</style>
