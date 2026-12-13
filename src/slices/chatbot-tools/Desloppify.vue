<script setup lang="ts">
import { ref } from "vue";
import DesloppifyTab from "./DesloppifyTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import { useEventListener } from "@vueuse/core";
import { extractUrls } from "../../lib/url";
import { chubGetCardByFullPath, type ChubCardFullPath } from "./chub";
import { chubCardToTavernCardFile } from "./chubPngHelpers";

/** `id` keys the tab, since added files can share a name. */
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
        const chubOrCharhubMatch = url.match(
          /https?:\/\/(?:chub\.ai|characterhub\.org)\/characters\/([\w-]+)\/([\w-]+)/,
        );
        if (chubOrCharhubMatch) {
          const [, userName, charName] = chubOrCharhubMatch;
          chubGetCardByFullPath(`${userName}/${charName}` as ChubCardFullPath, {
            full: true,
          }).then(async (chubCard) => {
            const card = await chubCardToTavernCardFile(chubCard);
            addFiles([card]);
          });
        } else {
          fetch(url).then(async (response) => {
            const blob = await response.blob();
            const f = new File([blob], url.replace(/^.+[/]/, ""), {
              type: blob.type,
            });
            addFiles([f]);
          });
        }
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
  <div class="Desloppify">
    <div class="inputs">
      <input type="file" multiple @input="onFileInput" />
      <div class="drop-target" @dragover.prevent @drop.prevent="onDrop">
        Drop files here (or paste images or URLs)
      </div>
    </div>
    <TabGroup>
      <DesloppifyTab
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
.Desloppify {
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
