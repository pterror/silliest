<script setup lang="ts">
import { ref } from "vue";
import DesloppifyTab from "./DesloppifyTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";
import { chubGetCardByFullPath, type ChubCardFullPath } from "./chub";
import { chubCardToTavernCardFile } from "./chubPngHelpers";
import { readTavernCardPng } from "./characterCardPng";
import type { DecodedPng } from "fast-png";
import type { TavernCard } from "./types";

/** `id` keys the tab, since added files can share a name. */
const files = ref<
  { id: number; file: File; png: DecodedPng; card: TavernCard }[]
>([]);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

const intake = useFileIntake({
  addFile: async (file) => {
    const { png, card } = await readTavernCardPng(file);
    lastAddedId.value = nextId;
    files.value.push({ id: nextId++, file, png, card });
  },
  resolveUrl: async (url) => {
    const chubOrCharhubMatch = url.match(
      /https?:\/\/(?:chub\.ai|characterhub\.org)\/characters\/([\w-]+)\/([\w-]+)/,
    );
    if (!chubOrCharhubMatch) return fetchFile(url);
    const [, userName, charName] = chubOrCharhubMatch;
    const chubCard = await chubGetCardByFullPath(
      `${userName}/${charName}` as ChubCardFullPath,
      { full: true },
    );
    return chubCardToTavernCardFile(chubCard);
  },
});
</script>

<template>
  <FileIntake
    :intake="intake"
    accept=".png,image/png"
    :empty="files.length === 0"
  >
    <TabGroup>
      <DesloppifyTab
        v-for="(entry, i) in files"
        :key="entry.id"
        :file="entry.file"
        :png="entry.png"
        :card="entry.card"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
