<script setup lang="ts">
import { computed, ref } from "vue";
import {
  mergeSillyTavernLorebooks,
  toCharacterBook,
  toSillyTavernLorebook,
  type AnyLorebook,
} from "./sillytavern";
import { mergeCharacterBooks } from "./characterCard";
import { downloadBlob } from "../../lib/download";

const props = defineProps<{
  allLorebooks: readonly {
    readonly id: number;
    readonly name: string;
    readonly lorebook: AnyLorebook;
  }[];
  defaultChecked: boolean;
}>();

const selectedIds = ref(new Set<number>());

/** Selection follows the open lorebooks, so closed ones drop out. */
const selected = computed(() =>
  props.allLorebooks
    .filter((entry) => selectedIds.value.has(entry.id))
    .map((entry) => entry.lorebook),
);

const setSelected = (id: number, isSelected: boolean) => {
  if (isSelected) selectedIds.value.add(id);
  else selectedIds.value.delete(id);
};

const exportMergedAsCcv2 = () => {
  const merged = mergeCharacterBooks(selected.value.map(toCharacterBook));
  downloadBlob(
    new Blob([JSON.stringify(merged)], { type: "application/json" }),
    "merged_lorebook_ccv2.json",
  );
};

const exportMergedAsSillyTavern = () => {
  const merged = mergeSillyTavernLorebooks(
    selected.value.map(toSillyTavernLorebook),
  );
  downloadBlob(
    new Blob([JSON.stringify(merged)], { type: "application/json" }),
    "merged_lorebook_sillytavern.json",
  );
};
</script>

<template>
  <label class="LorebookEditorMergeTabTitle tab-title">
    <input
      type="radio"
      name="desloppify-tab"
      class="invisible-radio"
      :checked="defaultChecked"
    />
    Merge Lorebooks
  </label>
  <div class="LorebookEditorMergeTabContents tab-contents">
    <fieldset class="lorebook-editor-merge-tab-checkboxes">
      <legend>Select the lorebooks to merge:</legend>
      <label v-for="entry in allLorebooks" :key="entry.id">
        <input
          type="checkbox"
          :checked="selectedIds.has(entry.id)"
          @change="
            setSelected(entry.id, ($event.target as HTMLInputElement).checked)
          "
        />
        {{ entry.name }}
      </label>
    </fieldset>
    <div class="lorebook-editor-merge-tab-buttons">
      <button :disabled="selected.length < 2" @click="exportMergedAsCcv2">
        Export (Character Card v2)
      </button>
      <button
        :disabled="selected.length < 2"
        @click="exportMergedAsSillyTavern"
      >
        Export (SillyTavern)
      </button>
    </div>
    <p v-if="selected.length < 2">Select at least two lorebooks to merge.</p>
  </div>
</template>

<style scoped>
.LorebookEditorMergeTabContents {
  align-items: center;
}

.lorebook-editor-merge-tab-checkboxes {
  display: flex;
  flex-flow: column;
  background: var(--bg-secondary);
  border: none;
  border-radius: var(--radius-default);
  padding: 1em;
}

.lorebook-editor-merge-tab-buttons {
  display: flex;
  gap: 0.5em;
}
</style>
