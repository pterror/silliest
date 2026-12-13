<script setup lang="ts">
import type { FileIntake } from "./fileIntake";

const props = defineProps<{
  intake: FileIntake;
  accept?: string;
  /** Shows the drop area that stands in for the tool's items while it has none. */
  empty: boolean;
}>();

const { entries, dragging, addFiles, dismiss } = props.intake;

const onFileChange = (event: Event) => {
  if (!(event.currentTarget instanceof HTMLInputElement)) return;
  const input = event.currentTarget;
  addFiles(Array.from(input.files ?? []));
  // Lets picking the same file again add it again.
  input.value = "";
};
</script>

<template>
  <div class="FileIntake">
    <div class="intake-controls">
      <label>
        Open files
        <input
          type="file"
          multiple
          :accept="props.accept"
          @change="onFileChange"
        />
      </label>
      <span class="intake-hint">
        or drop or paste files or URLs anywhere on the page
      </span>
    </div>
    <ul v-if="entries.length" class="intake-entries" aria-live="polite">
      <li
        v-for="entry in entries"
        :key="entry.id"
        :class="`intake-entry-${entry.status}`"
      >
        <span class="intake-entry-label">{{ entry.label }}</span>
        <span v-if="entry.status === 'pending'">Loading…</span>
        <template v-else>
          <span class="intake-entry-reason">Failed: {{ entry.reason }}</span>
          <button
            class="transition-bg"
            :aria-label="`Dismiss ${entry.label}`"
            title="Dismiss"
            @click="dismiss(entry.id)"
          >
            &times;
          </button>
        </template>
      </li>
    </ul>
    <slot />
    <div v-if="props.empty" class="drop-area" :class="{ dragging }">
      Drop files here, or paste files or URLs
    </div>
    <div v-if="dragging" class="drop-overlay" aria-hidden="true">
      Drop to add
    </div>
  </div>
</template>

<style scoped>
.FileIntake {
  display: flex;
  flex-flow: column;
  gap: 1em;
  flex: 1 0 0;
}

.intake-controls {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  align-items: center;
}

.intake-controls input[type="file"] {
  max-width: 40ch;
}

.intake-hint {
  opacity: 0.7;
}
</style>
