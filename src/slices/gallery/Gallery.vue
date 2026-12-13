<script setup lang="ts">
import { computedAsync } from "@vueuse/core";
import { parseGalleryFromBase64 } from "./format";
import { computed, ref, watchEffect } from "vue";
import GalleryItemPreview from "./GalleryItemPreview.vue";
import GalleryItemFull from "./GalleryItemFull.vue";
import { markdownToHtml } from "../../lib/markdown";
import { getMessageOrToString } from "../../lib/error";

const error = ref<string>();

const encodedGallery = location.hash.slice(1);

const gallery = computedAsync(() =>
  encodedGallery === ""
    ? Promise.resolve(null)
    : parseGalleryFromBase64(encodedGallery).catch((galleryLoadError) => {
        error.value = getMessageOrToString(galleryLoadError);
        return null;
      }),
);

watchEffect(() => {
  document.title = gallery.value?.title ?? "gallery";
});

const showEditButton = computed(
  () => new URLSearchParams(location.search).get("edit") === "true"
);

const editUrl = `/gallery/create#${encodedGallery}`;

/** The item shown in the full view, if it is open. */
const openIndex = ref<number>();
const openItem = computed(() =>
  openIndex.value === undefined
    ? undefined
    : gallery.value?.items[openIndex.value],
);
</script>

<template>
  <div v-if="gallery" class="Gallery">
    <div class="gallery-info">
      <h1
        v-if="gallery.title"
        class="gallery-title"
        v-html="markdownToHtml(gallery.title, { unsafe: true })"
      ></h1>
      <h2
        v-if="gallery.subtitle"
        class="gallery-subtitle"
        v-html="markdownToHtml(gallery.subtitle, { unsafe: true })"
      ></h2>
      <span
        v-if="gallery.description"
        class="gallery-description"
        v-html="markdownToHtml(gallery.description, { unsafe: true })"
      ></span>
    </div>
    <a v-if="showEditButton" class="edit-button" :href="editUrl">🖉 Edit</a>
    <div class="gallery-items">
      <GalleryItemPreview
        v-for="(item, i) in gallery.items"
        :key="i"
        :item="item"
        @open="openIndex = i"
      />
    </div>
    <GalleryItemFull
      v-if="openItem && openIndex !== undefined"
      :item="openItem"
      :position="`${openIndex + 1} of ${gallery.items.length}`"
      :has-previous="openIndex > 0"
      :has-next="openIndex < gallery.items.length - 1"
      @previous="openIndex -= 1"
      @next="openIndex += 1"
      @close="openIndex = undefined"
    />
  </div>
  <div v-else-if="error" class="Gallery error">
    <div>
      <p>Error loading gallery:</p>
      <p>{{ error }}</p>
    </div>
  </div>
  <div v-else-if="encodedGallery === ''" class="Gallery empty">
    <div>
      <p>This page shows galleries shared as links.</p>
      <p><a href="/gallery/create">Create a gallery</a> to get a link.</p>
    </div>
  </div>
  <div v-else class="Gallery loading">
    <p>Loading gallery...</p>
  </div>
</template>

<style scoped>
.Gallery {
  display: flex;
  flex-flow: column nowrap;
  width: 100%;
  height: 100%;

  &.loading,
  &.empty,
  &.error {
    display: grid;
    place-items: center;
    text-align: center;
  }
}

.gallery-info {
  align-self: center;
  max-width: 70ch;
}

.gallery-title,
.gallery-subtitle {
  text-align: center;
}

.gallery-items {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1em;
  padding: 1em;
}

.edit-button {
  position: fixed;
  color: inherit;
  text-decoration: none;
  top: 10px;
  right: 10px;
  padding: 5px 10px;
  background-color: var(--bg-secondary);
  border: none;
  border-radius: 5px;
  cursor: pointer;
}
</style>
