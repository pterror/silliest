<script setup lang="ts">
import { computed, ref } from "vue";
import DesloppifyTab from "./DesloppifyTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";
import { chubGetCardByFullPath, type ChubCardFullPath } from "./chub";
import { chubCardToTavernCardFile } from "./chubPngHelpers";
import { readTavernCardPng } from "./characterCardPng";
import {
  initialEdits,
  workSnapshot,
  type DesloppifyEdits,
} from "./desloppifyEdits";
import { removeWithUndo } from "../../lib/undoNotice";
import { useUnsavedChangesWarning } from "../../lib/unsavedChanges";
import type { DecodedPng } from "fast-png";
import type { TavernCard } from "./types";

interface CardEntry {
  /** Keys the tab, since added files can share a name. */
  readonly id: number;
  readonly file: File;
  readonly png: DecodedPng;
  readonly card: TavernCard;
  readonly edits: DesloppifyEdits;
  /** {@link workSnapshot} as of loading or the last download. */
  savedWork: string;
}

const files = ref<CardEntry[]>([]);
let nextId = 0;
/** Selected when it is added or restored; closing tabs leaves the selection alone. */
const idToSelect = ref<number>();

const hasUnsavedWork = (entry: CardEntry) =>
  workSnapshot(entry.edits) !== entry.savedWork;

useUnsavedChangesWarning(computed(() => files.value.some(hasUnsavedWork)));

const close = (entry: CardEntry) => {
  if (!hasUnsavedWork(entry)) {
    files.value.splice(files.value.indexOf(entry), 1);
    return;
  }
  removeWithUndo(
    files.value,
    entry,
    `Closed "${entry.file.name}" with unsaved edits`,
    () => {
      idToSelect.value = entry.id;
    },
  );
};

const intake = useFileIntake({
  addFile: async (file) => {
    const { png, card } = await readTavernCardPng(file);
    const edits = initialEdits(card);
    idToSelect.value = nextId;
    files.value.push({
      id: nextId++,
      file,
      png,
      card,
      edits,
      savedWork: workSnapshot(edits),
    });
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
        v-for="entry in files"
        :key="entry.id"
        :file="entry.file"
        :png="entry.png"
        :card="entry.card"
        :edits="entry.edits"
        :default-checked="entry.id === idToSelect"
        @downloaded="entry.savedWork = workSnapshot(entry.edits)"
        @close="close(entry)"
      />
    </TabGroup>
  </FileIntake>
</template>
