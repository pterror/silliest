<script setup lang="ts">
import { ref } from "vue";
import LorebookEditorTab from "./LorebookEditorTab.vue";
import LorebookEditorMergeTab from "./LorebookEditorMergeTab.vue";
import type { AnyLorebook } from "./sillytavern";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";

/** `id` keys tabs and merge selection, since files can share a name. */
const lorebooks = ref<{ id: number; name: string; lorebook: AnyLorebook }[]>(
  [],
);
let nextId = 0;
/** The newest lorebook's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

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
    lastAddedId.value = nextId;
    lorebooks.value.push({
      id: nextId++,
      name: file.name,
      lorebook: parsed as AnyLorebook,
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
        v-for="(entry, i) in lorebooks"
        :key="entry.id"
        v-model="entry.lorebook"
        :name="entry.name"
        :default-checked="entry.id === lastAddedId"
        @close="lorebooks.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
