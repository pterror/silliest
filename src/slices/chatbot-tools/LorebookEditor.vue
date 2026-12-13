<script setup lang="ts">
import { ref } from "vue";
import LorebookEditorTab from "./LorebookEditorTab.vue";
import { useEventListener } from "@vueuse/core";
import { extractUrls } from "../../lib/url";
import LorebookEditorMergeTab from "./LorebookEditorMergeTab.vue";
import type { AnyLorebook } from "./sillytavern";
import TabGroup from "../../components/TabGroup.vue";

/** `id` keys tabs and merge selection, since files can share a name. */
const lorebooks = ref<{ id: number; name: string; lorebook: AnyLorebook }[]>(
  [],
);
const loadErrors = ref<{ id: number; message: string }[]>([]);
let nextId = 0;
/** The newest lorebook's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

const reportError = (message: string) => {
  loadErrors.value.push({ id: nextId++, message });
};

const addFile = async (file: File) => {
  try {
    const parsed: unknown = JSON.parse(await file.text());
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("entries" in parsed) ||
      typeof parsed.entries !== "object" ||
      parsed.entries === null
    ) {
      throw new Error("not a lorebook (no `entries`)");
    }
    lastAddedId.value = nextId;
    lorebooks.value.push({
      id: nextId++,
      name: file.name,
      lorebook: parsed as AnyLorebook,
    });
  } catch (error) {
    reportError(
      `Could not open '${file.name}': ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

const addUrl = async (url: string) => {
  if (
    /https?:\/\/(?:chub\.ai|characterhub\.org)\/lorebooks\/[\w-]+\/[\w-]+/.test(
      url,
    )
  ) {
    // TODO: fetch Chub lorebooks through the Chub API.
    reportError(`Chub lorebook links aren't supported yet: ${url}`);
    return;
  }
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    const blob = await response.blob();
    await addFile(
      new File([blob], url.replace(/^.+[/]/, ""), { type: blob.type }),
    );
  } catch (error) {
    reportError(
      `Could not fetch ${url}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

const onFileInput = (event: Event) => {
  if (!(event.currentTarget instanceof HTMLInputElement)) return;
  for (const file of Array.from(event.currentTarget.files ?? [])) {
    addFile(file);
  }
};

const processDataTransfer = (dataTransfer: DataTransfer) => {
  for (const file of Array.from(dataTransfer.files)) {
    addFile(file);
  }
  const seenUrls = new Set<string>();
  for (const item of Array.from(dataTransfer.items)) {
    if (item.kind !== "string") continue;
    item.getAsString((s) => {
      for (const url of extractUrls(s)) {
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);
        addUrl(url);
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
  <div class="LorebookEditor">
    <div class="inputs">
      <input
        type="file"
        accept=".json,application/json"
        multiple
        aria-label="Open lorebook files"
        @input="onFileInput"
      />
      <div class="drop-target" @dragover.prevent @drop.prevent="onDrop">
        Drop files here (or paste files or URLs)
      </div>
    </div>
    <ul v-if="loadErrors.length" class="load-errors" role="alert">
      <li v-for="(error, i) in loadErrors" :key="error.id">
        {{ error.message }}
        <button
          aria-label="Dismiss"
          title="Dismiss"
          @click="loadErrors.splice(i, 1)"
        >
          &times;
        </button>
      </li>
    </ul>
    <TabGroup>
      <LorebookEditorMergeTab
        v-if="lorebooks.length > 1"
        :all-lorebooks="lorebooks"
        :default-checked="false"
      />
      <LorebookEditorTab
        v-for="(entry, i) in lorebooks"
        :key="entry.id"
        v-model="entry.lorebook"
        :name="entry.name"
        :default-checked="entry.id === lastAddedId"
        @close="lorebooks.splice(i, 1)"
      />
    </TabGroup>
    <div
      v-if="lorebooks.length === 0"
      class="drop-target"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      Drop files here (or paste files or URLs)
    </div>
  </div>
</template>

<style scoped>
.LorebookEditor {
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

.load-errors {
  margin: 0;
  padding: 0.5em 1em;
  list-style: none;
  border-radius: var(--radius-default);
  background-color: var(--bg-secondary);
  color: var(--fg-error);
}

.load-errors li {
  display: flex;
  gap: 0.5em;
  align-items: center;
  justify-content: space-between;
}
</style>
