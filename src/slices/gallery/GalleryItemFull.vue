<script setup lang="ts">
import { ref } from "vue";
import { markdownToHtml } from "../../lib/markdown";
import type { GalleryItem } from "./types";
import { mediaType } from "./format";
import { formatDateTime } from "../../lib/dateTime";
import ModalDialog from "../../components/ModalDialog.vue";

const props = defineProps<{
  item: GalleryItem;
  /** Where the item is in the gallery, e.g. "3 of 10". */
  position: string;
  hasPrevious: boolean;
  hasNext: boolean;
}>();
const emit = defineEmits<{ close: []; previous: []; next: [] }>();

const infoHidden = ref(false);

/** Elements that use the arrow keys themselves. */
const ARROW_KEY_CONSUMERS = "input, textarea, select, video, audio";

const onKeydown = (event: KeyboardEvent) => {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target instanceof Element &&
      event.target.closest(ARROW_KEY_CONSUMERS))
  ) {
    return;
  }
  if (event.key === "ArrowLeft" && props.hasPrevious) {
    event.preventDefault();
    emit("previous");
  } else if (event.key === "ArrowRight" && props.hasNext) {
    event.preventDefault();
    emit("next");
  }
};
</script>

<template>
  <ModalDialog
    class="GalleryItemFull"
    :label="`Gallery item, ${position}`"
    @close="emit('close')"
    @keydown="onKeydown"
  >
    <img
      v-if="item.url && mediaType(item) === 'image'"
      :src="item.url"
      class="media"
      :alt="item.alt ?? ''"
    />
    <video
      v-else-if="item.url && mediaType(item) === 'video'"
      :src="item.url"
      :poster="item.thumbnailUrl || undefined"
      class="media"
      controls
    ></video>
    <audio
      v-else-if="item.url && mediaType(item) === 'audio'"
      :src="item.url"
      class="media"
      controls
    ></audio>
    <div class="gallery-item-full-info" :class="{ hidden: infoHidden }">
      <a
        v-if="item.authorName || item.authorImage"
        v-bind="item.authorUrl ? { href: item.authorUrl } : {}"
        class="gallery-item-full-author"
      >
        <img
          v-if="item.authorImage"
          class="gallery-item-full-author-image"
          :src="item.authorImage"
          :alt="item.authorName ? '' : 'Author'"
        />
        <span v-if="item.authorName" class="gallery-item-full-author-name">{{
          item.authorName
        }}</span>
      </a>
      <h1
        v-if="item.title"
        class="item-title"
        v-html="markdownToHtml(item.title, { unsafe: true })"
      ></h1>
      <h2
        v-if="item.subtitle"
        class="item-subtitle"
        v-html="markdownToHtml(item.subtitle, { unsafe: true })"
      ></h2>
      <time v-if="item.date" class="item-date" :datetime="item.date">
        {{ formatDateTime(new Date(item.date)) }}
      </time>
      <ul v-if="item.tags?.length" class="item-tags" aria-label="Tags">
        <li v-for="(tag, i) in item.tags" :key="i">{{ tag }}</li>
      </ul>
      <span
        v-if="item.description"
        class="item-description show-newlines"
        v-html="markdownToHtml(item.description, { unsafe: true })"
      ></span>
    </div>
    <div class="gallery-item-full-toolbar">
      <button
        class="toggle-visibility-button"
        :aria-pressed="infoHidden"
        aria-label="Hide info"
        title="Hide info"
        @click="infoHidden = !infoHidden"
      >
        👁
      </button>
      <a v-if="item.url" :href="item.url" target="_blank" class="button">
        Open Original
      </a>
      <a v-if="item.link" :href="item.link" target="_blank" class="button">
        Open Link
      </a>
    </div>
    <template v-if="hasPrevious || hasNext">
      <button
        class="nav-button nav-previous"
        aria-label="Previous item"
        title="Previous (←)"
        :disabled="!hasPrevious"
        @click="emit('previous')"
      >
        ‹
      </button>
      <button
        class="nav-button nav-next"
        aria-label="Next item"
        title="Next (→)"
        :disabled="!hasNext"
        @click="emit('next')"
      >
        ›
      </button>
      <span class="position">{{ position }}</span>
    </template>
  </ModalDialog>
</template>

<style scoped>
.GalleryItemFull {
  width: 100vw;
  height: 100vh;
  background-color: var(--bg-secondary-opaque);

  > * {
    flex: 1 0 0;
  }
}

.media {
  position: absolute;
  object-fit: contain;
  max-width: 100%;
  max-height: 100%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.gallery-item-full-info {
  position: absolute;
  padding: 1em;
  padding-top: 3em;
  background-color: var(--bg-darken);
  backdrop-filter: var(--blur-small);
  width: 100%;
  display: flex;
  flex-flow: column nowrap;
}

.item-title,
.item-subtitle {
  text-align: center;
}

.item-date {
  text-align: center;
  color: var(--fg-secondary);
}

.item-tags {
  display: flex;
  flex-flow: row wrap;
  justify-content: center;
  gap: 0.25em;
  margin: 0.5em 0;
  padding: 0;
  list-style: none;

  li {
    padding: 0.1em 0.4em;
    border-radius: var(--radius-small);
    background-color: var(--bg-secondary);
  }
}

.item-description {
  margin: 0 auto;
  max-width: 70ch;
}

.gallery-item-full-toolbar {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  gap: 0.5em;
  align-items: center;

  > * {
    background-color: var(--bg-secondary-opaque);
  }
}

.toggle-visibility-button {
  display: grid;
  place-items: center;
  width: 1.5em;
  height: 1.5em;
  padding: 0;
  font-size: 1.5em;
  line-height: 1;
  border-radius: 50%;
}

.nav-button {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  z-index: 1;
  width: 1.5em;
  height: 1.5em;
  padding: 0;
  font-size: 2.5em;
  line-height: 1;
  border-radius: 50%;
  background-color: var(--bg-secondary-opaque);
}

.nav-button:disabled {
  opacity: 0.3;
}

.nav-previous {
  left: 10px;
}

.nav-next {
  right: 10px;
}

.position {
  position: absolute;
  bottom: 10px;
  left: 50%;
  translate: -50% 0;
  padding: 0.2em 0.6em;
  border-radius: var(--radius-default);
  background-color: var(--bg-secondary-opaque);
}

.gallery-item-full-author {
  display: flex;
  margin: 0 auto;
  align-items: center;
  gap: 0.5em;
}

.gallery-item-full-author-image {
  width: 2em;
  height: 2em;
  border-radius: 50%;
  object-fit: cover;
}
</style>
