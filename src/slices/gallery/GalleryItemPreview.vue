<script setup lang="ts">
import { computed, useId } from "vue";
import type { GalleryItem } from "./types";
import { markdownToHtml } from "../../lib/markdown";

const props = defineProps<{
  item: GalleryItem;
  /** Names the item when it has no title or image description. */
  fallbackLabel: string;
}>();
const emit = defineEmits<{ open: [] }>();

const titleId = useId();

const thumbnailUrl = computed(
  () => props.item.thumbnailUrl || props.item.url,
);
</script>

<template>
  <div class="GalleryItemPreview">
    <!-- Covers the whole preview, under its media controls and links. -->
    <button
      type="button"
      class="gallery-item-preview-open"
      aria-haspopup="dialog"
      v-bind="
        item.title
          ? { 'aria-labelledby': titleId }
          : { 'aria-label': item.alt || fallbackLabel }
      "
      @click="emit('open')"
    >
      <img
        v-if="
          thumbnailUrl ||
          (item.url && (item.type === 'image' || item.type == null))
        "
        :src="thumbnailUrl || ''"
        class="media"
        :alt="item.alt ?? ''"
      />
    </button>
    <video
      v-if="!thumbnailUrl && item.url && item.type === 'video'"
      :src="item.url"
      class="media"
      controls
    ></video>
    <audio
      v-else-if="!thumbnailUrl && item.url && item.type === 'audio'"
      :src="item.url"
      class="media"
      controls
    ></audio>
    <div class="gallery-item-preview-info">
      <span
        v-if="item.title"
        :id="titleId"
        class="gallery-item-preview-title"
        v-html="markdownToHtml(item.title, { unsafe: true })"
      ></span>
      <a
        v-if="item.authorName || item.authorImage"
        v-bind="item.authorUrl ? { href: item.authorUrl } : {}"
        class="gallery-item-preview-author"
      >
        <img
          v-if="item.authorImage"
          class="gallery-item-preview-author-image"
          :src="item.authorImage"
          :alt="item.authorName ? '' : 'Author'"
        />
        <span v-if="item.authorName" class="gallery-item-preview-author-name">
          {{ item.authorName }}
        </span>
      </a>
    </div>
  </div>
</template>

<style scoped>
.GalleryItemPreview {
  position: relative;
  aspect-ratio: 1 / 1;
}

.gallery-item-preview-open {
  position: absolute;
  inset: 0;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.gallery-item-preview-open:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.media {
  position: absolute;
  aspect-ratio: 16 / 9;
  object-fit: contain;
  max-width: 100%;
  max-height: 100%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

/* Clicks on the info open the item, except on its links. */
.gallery-item-preview-info {
  position: absolute;
  display: flex;
  flex-flow: column nowrap;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.5);
  color: white;
  padding: 0.5em;
  pointer-events: none;
}

.gallery-item-preview-info :deep(a[href]) {
  pointer-events: auto;
}

.gallery-item-preview-title {
  text-align: center;
}

.gallery-item-preview-author {
  display: flex;
  margin: 0 auto;
  align-items: center;
  gap: 0.5em;
}

.gallery-item-preview-author-image {
  width: 2em;
  height: 2em;
  border-radius: 50%;
  object-fit: cover;
}
</style>
