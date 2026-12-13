<script setup lang="ts">
import { computedAsync, useEventListener } from "@vueuse/core";
import { parseGalleryFromBase64 } from "./format";
import type { Gallery } from "./types";
import { failureText } from "../../lib/action";
import { computed, ref, watchEffect } from "vue";
import GalleryItemPreview from "./GalleryItemPreview.vue";
import GalleryItemFull from "./GalleryItemFull.vue";
import { markdownToHtml } from "../../lib/markdown";
import { getMessageOrToString } from "../../lib/error";
import { pageTitle, TOOLS } from "../../lib/site";

/** The gallery travels in the URL hash, which can change without a reload. */
const encodedGallery = ref(location.hash.slice(1));
useEventListener(window, "hashchange", () => {
  encodedGallery.value = location.hash.slice(1);
  openIndex.value = undefined;
});

type GalleryState =
  | { readonly state: "empty" }
  | { readonly state: "loaded"; readonly gallery: Gallery }
  | { readonly state: "failed"; readonly reason: string };

/** Undefined while the gallery is being read. */
const galleryState = computedAsync<GalleryState | undefined>(
  async (): Promise<GalleryState> => {
    const encoded = encodedGallery.value;
    if (encoded === "") return { state: "empty" };
    try {
      return {
        state: "loaded",
        gallery: await parseGalleryFromBase64(encoded),
      };
    } catch (error) {
      return { state: "failed", reason: getMessageOrToString(error) };
    }
  },
);

const gallery = computed(() =>
  galleryState.value?.state === "loaded"
    ? galleryState.value.gallery
    : undefined,
);

watchEffect(() => {
  document.title = pageTitle(gallery.value?.title || "Gallery");
});

const showEditButton = computed(
  () => new URLSearchParams(location.search).get("edit") === "true",
);

const editUrl = computed(() => `/gallery/create#${encodedGallery.value}`);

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
    <a v-if="showEditButton" class="edit-button" :href="editUrl">
      <span aria-hidden="true">🖉</span> Edit
    </a>
    <div class="gallery-items">
      <GalleryItemPreview
        v-for="(item, i) in gallery.items"
        :key="i"
        :item="item"
        :fallback-label="`Item ${i + 1}`"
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
  <div v-else-if="galleryState?.state === 'failed'" class="Gallery error">
    <div>
      <p class="error-message" role="alert">
        {{ failureText(galleryState.reason) }}
      </p>
      <p>
        This link doesn't hold a gallery that can be shown. Check that it was
        copied in full.
      </p>
    </div>
  </div>
  <div v-else-if="galleryState?.state === 'empty'" class="Gallery empty">
    <div>
      <p>This page shows galleries shared as links.</p>
      <p>
        Make one with the
        <a :href="TOOLS.galleryCreator.href">{{ TOOLS.galleryCreator.name }}</a>
        to get a link.
      </p>
    </div>
  </div>
  <div v-else class="Gallery loading">
    <p>Loading…</p>
  </div>
</template>

<style scoped>
.Gallery {
  display: flex;
  flex-flow: column nowrap;
  flex: 1 0 auto;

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
}

.edit-button {
  position: fixed;
  color: inherit;
  text-decoration: none;
  top: 10px;
  right: 10px;
  padding: 5px 10px;
  background-color: var(--bg-secondary-opaque);
  border: 1px solid var(--border-control);
  border-radius: 5px;
}
</style>
