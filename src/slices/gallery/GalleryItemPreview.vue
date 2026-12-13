<script setup lang="ts">
import { computed, useId } from "vue";
import type { GalleryItem } from "./types";
import { previewMedia } from "./format";
import { markdownToHtml } from "../../lib/markdown";
import { formatDateTime } from "../../lib/dateTime";

const props = defineProps<{
  item: GalleryItem;
  /** Names the item when it has no title or image description. */
  fallbackLabel: string;
}>();
const emit = defineEmits<{ open: [] }>();

const titleId = useId();

const media = computed(() => previewMedia(props.item));
</script>

<template>
  <div class="GalleryItemPreview">
    <!-- Covers the whole preview, under its interactive content, which stacks above it. -->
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
        v-if="media.still"
        :src="media.still"
        class="media"
        :alt="item.alt ?? ''"
      />
    </button>
    <video
      v-if="media.player?.type === 'video'"
      :src="media.player.src"
      :poster="media.player.poster"
      class="media"
      controls
      preload="metadata"
    ></video>
    <audio
      v-else-if="media.player?.type === 'audio'"
      :src="media.player.src"
      class="audio"
      controls
      preload="metadata"
    ></audio>
    <div class="gallery-item-preview-info">
      <span
        v-if="item.title"
        :id="titleId"
        class="gallery-item-preview-title"
        v-html="markdownToHtml(item.title, { unsafe: true })"
      ></span>
      <time
        v-if="item.date"
        class="gallery-item-preview-date"
        :datetime="item.date"
      >
        {{ formatDateTime(new Date(item.date)) }}
      </time>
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
        <span v-if="item.authorName">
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

.audio {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 90%;
  transform: translate(-50%, -50%);
}

/*
 * Clicks on the info open the item, except on its interactive content (HTML's
 * interactive content category), which only does its own thing.
 */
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

.gallery-item-preview-info
  :deep(
    :is(
      a[href],
      audio[controls],
      video[controls],
      button,
      details,
      embed,
      iframe,
      img[usemap],
      input:not([type="hidden"]),
      label,
      select,
      textarea
    )
  ) {
  pointer-events: auto;
}

.gallery-item-preview-title {
  text-align: center;
}

.gallery-item-preview-date {
  text-align: center;
  font-size: 0.85em;
  opacity: 0.8;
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
