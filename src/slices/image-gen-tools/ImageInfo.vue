<script setup lang="ts">
import { ref } from "vue";
import { useEventListener } from "@vueuse/core";
import { extractUrls } from "../../lib/url";
import ImageInfoTab from "./ImageInfoTab.vue";
import TabGroup from "../../components/TabGroup.vue";

/** `id` keys the tab, since dropped and pasted files can share a name. */
const files = ref<{ id: number; file: File }[]>([]);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();
const addFiles = (newFiles: ArrayLike<File>) => {
  for (const file of Array.from(newFiles)) {
    lastAddedId.value = nextId;
    files.value.push({ id: nextId++, file });
  }
};

const onFileInput = (event: Event) => {
  if (!(event.currentTarget instanceof HTMLInputElement)) return;
  if (!event.currentTarget.files) return;
  addFiles(event.currentTarget.files);
};

const processDataTransfer = (dataTransfer: DataTransfer) => {
  addFiles(dataTransfer.files);
  const seenUrls = new Set<string>();
  for (const item of Array.from(dataTransfer.items)) {
    if (item.kind !== "string") continue;
    item.getAsString((s) => {
      for (const url of extractUrls(s)) {
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);
        fetch(url)
          .then(async (response) => {
            if (!response.ok) {
              throw new Error(`HTTP ${response.status} ${response.statusText}`);
            }
            const blob = await response.blob();
            addFiles([
              new File([blob], url.replace(/^.+[/]/, ""), { type: blob.type }),
            ]);
          })
          .catch((error: unknown) => {
            console.error(`Could not fetch '${url}'`, error);
          });
      }
    });
  }
};

const onDrop = (event: DragEvent) => {
  if (!event.dataTransfer) return;
  processDataTransfer(event.dataTransfer);
};

const onPaste = (event: ClipboardEvent) => {
  if (!event.clipboardData) return;
  processDataTransfer(event.clipboardData);
};

useEventListener(window, "paste", onPaste);
</script>

<template>
  <div class="ImageInfo">
    <div class="inputs">
      <input type="file" multiple @input="onFileInput" />
      <div class="drop-target" @dragover.prevent @drop.prevent="onDrop">
        Drop files here (or paste images or URLs)
      </div>
    </div>
    <TabGroup>
      <ImageInfoTab
        v-for="(entry, i) in files"
        :key="entry.id"
        :file="entry.file"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
    <div
      v-if="files.length === 0"
      class="drop-target"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      Drop files here (or paste images or URLs)
    </div>
  </div>
</template>

<style scoped>
.ImageInfo {
  display: flex;
  flex-flow: column;
  gap: 1em;
  flex: 1 0 0;
}

input[type="file"] {
  max-width: 40ch;
}

.inputs {
  display: flex;
  gap: 1em;
  min-height: 5em;
  align-items: center;
}

.inputs > .drop-target {
  align-self: stretch;
}

.drop-target {
  display: grid;
  place-items: center;
  flex: 1 0 auto;
  background-color: var(--bg-secondary);
  border-radius: var(--radius-default);
  transition-property: background-color;
  transition-duration: 150ms;

  &:hover {
    background-color: var(--bg-tertiary);
  }
}
</style>
