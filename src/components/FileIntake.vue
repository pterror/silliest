<script setup lang="ts">
import { INTAKE_TEXT, type FileIntake } from "./fileIntake";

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
  <div class="file-intake">
    <div class="intake-controls">
      <label>
        {{ INTAKE_TEXT.open }}
        <input
          type="file"
          multiple
          :accept="props.accept"
          @change="onFileChange"
        />
      </label>
      <span class="intake-hint">{{ INTAKE_TEXT.hint }}</span>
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
      {{ INTAKE_TEXT.dropArea }}
    </div>
    <div v-if="dragging" class="drop-overlay" aria-hidden="true">
      Drop to add
    </div>
  </div>
</template>
