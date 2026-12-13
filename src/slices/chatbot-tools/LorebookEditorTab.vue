<script setup lang="ts">
import { computed, reactive, toRaw } from "vue";
import { downloadBlob } from "../../lib/download";
import { unsafeMutable } from "../../lib/object";
import LorebookKeyList from "./LorebookKeyList.vue";
import TabTitle from "../../components/TabTitle.vue";
import {
  toCharacterBook,
  type AnyLorebook,
  type SillyTavernLorebookEntry,
} from "./sillytavern";
import type { CharacterBookEntry } from "./types";

const props = defineProps<{ name: string; defaultChecked: boolean }>();
const emit = defineEmits<{
  close: [];
  /** The lorebook as it is now was downloaded. */
  exported: [];
}>();

const lorebook = defineModel<AnyLorebook>({ required: true });

type Entry = CharacterBookEntry | SillyTavernLorebookEntry;

const entries = computed((): readonly Entry[] => {
  const entries = lorebook.value.entries;
  return Array.isArray(entries) ? entries : Object.values(entries);
});

const isSillyTavernEntry = (entry: Entry): entry is SillyTavernLorebookEntry =>
  "uid" in entry;

/**
 * Keys entries by object rather than by ID, since the user can edit IDs and
 * an entry must not remount (losing focus and expansion) while they do.
 */
const entryKeys = new WeakMap<Entry, number>();
let nextEntryKey = 0;
const entryKey = (entry: Entry) => {
  const raw = toRaw(entry);
  let key = entryKeys.get(raw);
  if (key === undefined) {
    key = nextEntryKey++;
    entryKeys.set(raw, key);
  }
  return key;
};

const entryName = (entry: Entry) =>
  isSillyTavernEntry(entry) ? entry.comment : entry.name;

const isDisabled = (entry: Entry) =>
  isSillyTavernEntry(entry) ? entry.disable === true : !entry.enabled;

/** Keys of the expanded entries; all start collapsed. */
const expanded = reactive(new Set<number>());

const setExpanded = (key: number, open: boolean) => {
  if (open) expanded.add(key);
  else expanded.delete(key);
};

const expandAll = (open: boolean) => {
  for (const entry of entries.value) setExpanded(entryKey(entry), open);
};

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
  emit("exported");
};

const exportAsSillyTavern = () => {
  downloadBlob(
    new Blob([JSON.stringify(lorebook.value)], { type: "application/json" }),
    `${baseName.value}_sillytavern.json`,
  );
  emit("exported");
};
</script>

<template>
  <TabTitle
    :label="name"
    :selected="defaultChecked"
    closable
    @close="emit('close')"
  />
  <div class="LorebookEditorTabContents tab-contents">
    <div class="lorebook-editor-tab-buttons">
      <button @click="exportAsCcv2">Export (Character Card v2)</button>
      <button @click="exportAsSillyTavern">Export (SillyTavern)</button>
    </div>
    <p v-if="entries.length === 0">This lorebook has no entries.</p>
    <div v-else class="lorebook-editor-tab-expand-buttons">
      <span>
        {{ entries.length }} {{ entries.length === 1 ? "entry" : "entries" }}
      </span>
      <button @click="expandAll(true)">Expand all</button>
      <button @click="expandAll(false)">Collapse all</button>
    </div>
    <details
      v-for="entry in entries"
      :key="entryKey(entry)"
      class="entry"
      :open="expanded.has(entryKey(entry))"
      @toggle="
        setExpanded(
          entryKey(entry),
          ($event.target as HTMLDetailsElement).open,
        )
      "
    >
      <summary class="entry-summary">
        <span class="entry-name" :class="{ faded: !entryName(entry) }">
          {{ entryName(entry) || "(unnamed)" }}
        </span>
        <span v-if="isDisabled(entry)" class="entry-badge">disabled</span>
        <span v-if="entry.constant" class="entry-badge">always on</span>
        <span class="entry-keys">
          <span
            v-for="(key, i) in getKeys(entry, 'primary')"
            :key="i"
            class="entry-key"
          >
            {{ key }}
          </span>
          <span v-if="getKeys(entry, 'primary').length === 0" class="faded">
            no keys
          </span>
        </span>
      </summary>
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
    </details>
  </div>
</template>

<style scoped>
.LorebookEditorTabContents {
  align-items: stretch;
  gap: 0.5em;
}

.lorebook-editor-tab-buttons {
  display: flex;
  gap: 0.5em;
  justify-content: center;
}

.lorebook-editor-tab-expand-buttons {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  align-items: center;
}

.entry {
  border: 1px solid var(--bg-tertiary);
  border-radius: var(--radius-default);
  padding: 0.5em 1em;
}

.entry[open] {
  display: flex;
  flex-flow: column;
  gap: 0.75em;
  padding-bottom: 1em;
}

.entry-summary {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  align-items: center;
}

.entry-summary::before {
  content: "▸";
}

.entry[open] > .entry-summary::before {
  content: "▾";
}

.entry-name {
  font-weight: bold;
}

.entry-badge {
  font-size: 0.8em;
  padding: 0.1em 0.4em;
  border-radius: var(--radius-small);
  background-color: var(--bg-tertiary);
}

.entry-keys {
  display: flex;
  flex-flow: row wrap;
  gap: 0.25em;
  font-size: 0.9em;
}

.entry-key {
  padding: 0.1em 0.4em;
  border-radius: var(--radius-small);
  background-color: var(--bg-secondary);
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
