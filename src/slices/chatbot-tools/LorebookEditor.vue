<script setup lang="ts">
import { computed, ref } from "vue";
import LorebookEditorTab from "./LorebookEditorTab.vue";
import LorebookEditorMergeTab from "./LorebookEditorMergeTab.vue";
import type { AnyLorebook } from "./sillytavern";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";
import { removeWithUndo } from "../../lib/undoNotice";
import { useUnsavedChangesWarning } from "../../lib/unsavedChanges";

interface LorebookEntry {
  /** Keys tabs and merge selection, since files can share a name. */
  readonly id: number;
  readonly name: string;
  lorebook: AnyLorebook;
  /** The lorebook as JSON when it was loaded or last exported. */
  savedJson: string;
}

const lorebooks = ref<LorebookEntry[]>([]);
let nextId = 0;
/** Selected when it is added or restored; closing tabs leaves the selection alone. */
const idToSelect = ref<number>();

const hasUnsavedEdits = (entry: LorebookEntry) =>
  JSON.stringify(entry.lorebook) !== entry.savedJson;

useUnsavedChangesWarning(computed(() => lorebooks.value.some(hasUnsavedEdits)));

const close = (entry: LorebookEntry) => {
  if (!hasUnsavedEdits(entry)) {
    lorebooks.value.splice(lorebooks.value.indexOf(entry), 1);
    return;
  }
  removeWithUndo(
    lorebooks.value,
    entry,
    `Closed "${entry.name}" with unsaved edits`,
    () => {
      idToSelect.value = entry.id;
    },
  );
};

const intake = useFileIntake({
  addFile: async (file) => {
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
    idToSelect.value = nextId;
    lorebooks.value.push({
      id: nextId++,
      name: file.name,
      lorebook: parsed as AnyLorebook,
      savedJson: JSON.stringify(parsed),
    });
  },
  resolveUrl: async (url) => {
    if (
      /https?:\/\/(?:chub\.ai|characterhub\.org)\/lorebooks\/[\w-]+\/[\w-]+/.test(
        url,
      )
    ) {
      // TODO: fetch Chub lorebooks through the Chub API.
      throw new Error("Chub lorebook links aren't supported yet");
    }
    return fetchFile(url);
  },
});
</script>

<template>
  <FileIntake
    :intake="intake"
    accept=".json,application/json"
    :empty="lorebooks.length === 0"
  >
    <TabGroup>
      <LorebookEditorMergeTab
        v-if="lorebooks.length > 1"
        :all-lorebooks="lorebooks"
        :default-checked="false"
      />
      <LorebookEditorTab
        v-for="entry in lorebooks"
        :key="entry.id"
        v-model="entry.lorebook"
        :name="entry.name"
        :default-checked="entry.id === idToSelect"
        @exported="entry.savedJson = JSON.stringify(entry.lorebook)"
        @close="close(entry)"
      />
    </TabGroup>
  </FileIntake>
</template>
