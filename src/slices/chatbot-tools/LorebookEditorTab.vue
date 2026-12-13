<script setup lang="ts">
import { computed } from "vue";
import { downloadBlob } from "../../lib/download";
import { unsafeMutable } from "../../lib/object";
import LorebookKeyList from "./LorebookKeyList.vue";
import {
  toCharacterBook,
  type AnyLorebook,
  type SillyTavernLorebookEntry,
} from "./sillytavern";
import type { CharacterBookEntry } from "./types";

const props = defineProps<{ name: string; defaultChecked: boolean }>();
const emit = defineEmits<{
  close: [];
}>();

const lorebook = defineModel<AnyLorebook>({ required: true });

type Entry = CharacterBookEntry | SillyTavernLorebookEntry;

const entries = computed((): readonly Entry[] => {
  const entries = lorebook.value.entries;
  return Array.isArray(entries) ? entries : Object.values(entries);
});

const isSillyTavernEntry = (entry: Entry): entry is SillyTavernLorebookEntry =>
  "uid" in entry;

const getKeys = (entry: Entry, kind: "primary" | "secondary") =>
  (isSillyTavernEntry(entry)
    ? kind === "primary"
      ? entry.key
      : entry.keysecondary
    : kind === "primary"
      ? entry.keys
      : entry.secondary_keys) ?? [];

const setKeys = (
  entry: Entry,
  kind: "primary" | "secondary",
  keys: readonly string[],
) => {
  const mutable = unsafeMutable(entry) as Record<string, unknown>;
  const field = isSillyTavernEntry(entry)
    ? kind === "primary"
      ? "key"
      : "keysecondary"
    : kind === "primary"
      ? "keys"
      : "secondary_keys";
  mutable[field] = keys;
};

const baseName = computed(() => props.name.replace(/\.json$/i, ""));

const exportAsCcv2 = () => {
  downloadBlob(
    new Blob([JSON.stringify(toCharacterBook(lorebook.value))], {
      type: "application/json",
    }),
    `${baseName.value}_ccv2.json`,
  );
};

const exportAsSillyTavern = () => {
  downloadBlob(
    new Blob([JSON.stringify(lorebook.value)], { type: "application/json" }),
    `${baseName.value}_sillytavern.json`,
  );
};
</script>

<template>
  <label class="LorebookEditorTabTitle tab-title">
    <input
      type="radio"
      name="desloppify-tab"
      class="invisible-radio"
      :checked="defaultChecked"
    />
    {{ name }}
    <button
      class="transition-bg"
      :aria-label="`Close ${name}`"
      @click="emit('close')"
    >
      &times;
    </button>
  </label>
  <div class="LorebookEditorTabContents tab-contents">
    <div class="lorebook-editor-tab-buttons">
      <button @click="exportAsCcv2">Export (Character Card v2)</button>
      <button @click="exportAsSillyTavern">Export (SillyTavern)</button>
    </div>
    <p v-if="entries.length === 0">This lorebook has no entries.</p>
    <fieldset
      v-for="(entry, i) in entries"
      :key="isSillyTavernEntry(entry) ? entry.uid : (entry.id ?? i)"
      class="entry"
    >
      <div class="entry-row">
        <label>
          Name
          <input v-if="isSillyTavernEntry(entry)" v-model="entry.comment" />
          <input v-else v-model="entry.name" />
        </label>
        <label>
          ID
          <input
            v-if="isSillyTavernEntry(entry)"
            v-model.number="entry.uid"
            type="number"
          />
          <input v-else v-model.number="entry.id" type="number" />
        </label>
      </div>
      <LorebookKeyList
        label="Keys"
        placeholder="Add key"
        :model-value="getKeys(entry, 'primary')"
        @update:model-value="setKeys(entry, 'primary', $event)"
      />
      <LorebookKeyList
        label="Secondary keys"
        placeholder="Add secondary key"
        :model-value="getKeys(entry, 'secondary')"
        @update:model-value="setKeys(entry, 'secondary', $event)"
      />
      <label class="content">
        Content
        <textarea v-model="entry.content" rows="6" />
      </label>
    </fieldset>
  </div>
</template>

<style scoped>
.LorebookEditorTabContents {
  align-items: stretch;
}

.lorebook-editor-tab-buttons {
  display: flex;
  gap: 0.5em;
  justify-content: center;
}

.entry {
  display: flex;
  flex-flow: column;
  gap: 0.75em;
  border: 1px solid var(--bg-tertiary);
  border-radius: var(--radius-default);
  padding: 1em;
}

.entry-row {
  display: flex;
  flex-flow: row wrap;
  gap: 1em;
}

.entry label {
  display: flex;
  flex-flow: column;
  gap: 0.25em;
}

.content textarea {
  width: 100%;
  resize: vertical;
}
</style>
