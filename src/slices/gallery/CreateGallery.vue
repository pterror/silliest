<script setup lang="ts">
import { computed, ref, shallowRef, toRaw, watch, watchEffect } from "vue";
import {
  newEmptyGallery,
  newEmptyGalleryItem,
  parseGalleryFromBase64,
  serializeGalleryToBase64,
} from "./format";
import { computedAsync } from "@vueuse/core";
import GalleryItemEditor from "./GalleryItemEditor.vue";
import TabGroup from "../../components/TabGroup.vue";
import TabTitle from "../../components/TabTitle.vue";
import { getMessageOrToString } from "../../lib/error";
import { failureText } from "../../lib/action";
import type { GalleryItem } from "./types";
import { removeWithUndo } from "../../lib/undoNotice";

const gallery = ref(newEmptyGallery());

/**
 * Keys item tabs. Ids stay out of the serialized gallery, so they're kept per
 * item object; editing an item mutates that object rather than replacing it.
 */
const itemIds = new WeakMap<GalleryItem, number>();
let nextItemId = 0;
const itemId = (item: GalleryItem) => {
  const raw = toRaw(item);
  let id = itemIds.get(raw);
  if (id === undefined) {
    id = nextItemId++;
    itemIds.set(raw, id);
  }
  return id;
};

/** Selected on load (the first item) and when added or restored; closing leaves the selection alone. */
const itemToSelect = shallowRef<GalleryItem>();

const addItem = () => {
  const item = newEmptyGalleryItem();
  gallery.value.items.push(item);
  itemToSelect.value = item;
};

const hasContent = (item: GalleryItem) =>
  Object.values(item).some(
    (value) =>
      value !== undefined &&
      value !== "" &&
      !(Array.isArray(value) && value.length === 0),
  );

const removeItem = (item: GalleryItem) => {
  const items = gallery.value.items;
  if (!hasContent(item)) {
    items.splice(items.indexOf(item), 1);
    return;
  }
  removeWithUndo(
    items,
    item,
    `Removed "${item.title || "(unnamed)"}"`,
    (restored) => {
      itemToSelect.value = toRaw(restored);
    },
  );
};

const initialHash = location.hash.slice(1);
const loadError = ref<string>();
/**
 * The URL hash mirrors the gallery, except while a link that failed to load
 * is still untouched: overwriting it would destroy the content it holds.
 */
const hashSyncEnabled = ref(initialHash === "");

if (initialHash !== "") {
  void parseGalleryFromBase64(initialHash).then(
    (newGallery) => {
      gallery.value = newGallery;
      itemToSelect.value = newGallery.items[0];
    },
    (error: unknown) => {
      loadError.value = getMessageOrToString(error);
    },
  );
}

watch(
  gallery,
  () => {
    hashSyncEnabled.value = true;
  },
  { deep: true },
);

const isUrlDirty = ref(false);

/** Why the current gallery couldn't be written to the link, which then keeps the last version that could. */
const serializeError = ref<string>();

const hash = computedAsync(
  async () => {
    const serialized = await serializeGalleryToBase64(gallery.value);
    serializeError.value = undefined;
    return serialized;
  },
  "",
  {
    onError: (error) => {
      serializeError.value = getMessageOrToString(error);
    },
  },
);

watchEffect(() => {
  // Make `hash` a dependency of this effect so it reruns when `gallery` changes.
  hash.value;
  isUrlDirty.value = true;
});

const url = computed(() =>
  new URL(`/gallery#${hash.value}`, location.href).toString()
);

function checkpoint() {
  if (isUrlDirty.value) {
    history.pushState(null, "", location.href);
    isUrlDirty.value = false;
  }
}

function goToGalleryPage() {
  location.href = url.value;
}

watchEffect(() => {
  if (hashSyncEnabled.value && location.hash !== `#${hash.value}`) {
    history.replaceState(null, "", `#${hash.value}`);
  }
});
</script>

<template>
  <div class="CreateGallery">
    <div class="navbar">
      <button
        @click="goToGalleryPage"
        class="has-tooltip"
        title="Press back in browser to return here!"
      >
        Go to Gallery
      </button>
      <button
        @click="checkpoint"
        class="has-tooltip"
        title="Press back/forward in browser to navigate between checkpoints"
      >
        Checkpoint
      </button>
    </div>
    <p v-if="loadError && !hashSyncEnabled" class="error-message" role="alert">
      Couldn't read the gallery in this link: {{ loadError }}. The link is
      left unchanged until you start editing, which begins a new gallery.
    </p>
    <p v-if="serializeError" class="error-message" role="alert">
      {{ failureText(serializeError) }}. The link and "Go to Gallery" still
      show the last version that could be saved.
    </p>
    <div class="content">
      <div class="metadata-editor boxed">
        <label>
          <span>Title</span>
          <input type="text" name="title" v-model="gallery.title" />
        </label>
        <label>
          <span>Subtitle</span>
          <input type="text" name="subtitle" v-model="gallery.subtitle" />
        </label>
        <label>
          <span>Description</span>
          <textarea
            name="description"
            v-model="<string | null>(gallery.description)"
          ></textarea>
        </label>
      </div>
      <div class="entries-container">
        <h3>Entries</h3>
        <TabGroup>
          <template v-for="(item, i) in gallery.items" :key="itemId(item)">
            <TabTitle
              :label="item.title || '(unnamed)'"
              :selected="toRaw(item) === itemToSelect"
              closable
              @close="removeItem(item)"
            >
              <span v-if="item.title">{{ item.title }}</span>
              <span v-else class="faded">(unnamed)</span>
            </TabTitle>
            <GalleryItemEditor
              :modelValue="item"
              @update:modelValue="gallery.items[i] = $event"
              class="tab-contents"
            />
          </template>
          <div class="add-item">
            <button
              class="transition-bg"
              @click="addItem"
            >
              Add new item
            </button>
          </div>
        </TabGroup>
      </div>
    </div>
  </div>
</template>

<style scoped>
.CreateGallery {
  display: flex;
  flex-flow: column nowrap;
  gap: 1em;
  flex: 1 0 auto;
}

.content {
  display: flex;
  flex-flow: column nowrap;
  gap: 2em;
}

.metadata-editor {
  display: grid;
  place-self: center;
  place-items: flex-start;
  grid-template-columns: repeat(2, auto);
  gap: 1em;

  label {
    display: contents;
  }
}

.add-item {
  padding: 0.25em 0.5em;
}

.entries-container {
  display: flex;
  flex-flow: column nowrap;
  gap: 1em;
}

textarea {
  width: min(calc(100vw - 4em), 64ch);
  height: 6lh;
}

@media screen and (max-width: 640px) {
  .metadata-editor {
    grid-template-columns: repeat(1, auto);
  }
}
</style>
