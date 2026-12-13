<script setup lang="ts">
import { onScopeDispose, ref } from "vue";
import {
  createActionRunner,
  failureText,
  type ActionStatus,
} from "../../lib/action";

const props = defineProps<{
  /**
   * Each page continues from where the previous one ended instead of being
   * numbered, so the current page number is unknown.
   */
  continuous: boolean;
  page: number;
  isFirstPage: boolean;
  hasNextPage: boolean;
  /** Receives a whole number from 1. May take a while, and fail, in continuous mode. */
  goToPage: (page: number) => unknown;
  /** May take a while, and fail, when it has to find where the current page starts. */
  toggleMode: () => unknown;
}>();
const emit = defineEmits<{
  first: [];
  previous: [];
  next: [];
}>();

const status = ref<ActionStatus>({ state: "idle" });
const runner = createActionRunner((value) => {
  status.value = value;
});
onScopeDispose(runner.dispose);

let lastAction: () => unknown = () => {};
const run = (action: () => unknown) => {
  lastAction = action;
  void runner.run(action);
};

const onPageChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const typed = input.valueAsNumber;
  if (Number.isFinite(typed)) {
    const page = Math.max(1, Math.floor(typed));
    run(() => props.goToPage(page));
  }
  input.value = props.continuous ? "" : String(props.page);
};
</script>

<template>
  <div class="ChubPageControls buttons">
    <button
      aria-label="First page"
      title="First page"
      :disabled="isFirstPage"
      @click="emit('first')"
    >
      «
    </button>
    <button
      v-if="!continuous"
      aria-label="Previous page"
      title="Previous page"
      :disabled="isFirstPage"
      @click="emit('previous')"
    >
      &lsaquo;
    </button>
    <label>
      {{ continuous ? "Jump to page" : "Page" }}
      <input
        class="page-input"
        type="number"
        min="1"
        step="1"
        :value="continuous ? undefined : page"
        :disabled="status.state === 'pending'"
        @change="onPageChange"
      />
    </label>
    <button
      aria-label="Next page"
      title="Next page"
      :disabled="!hasNextPage"
      @click="emit('next')"
    >
      &rsaquo;
    </button>
    <button
      :title="
        continuous
          ? 'Show numbered pages you can step back and forth through.'
          : 'Load each page from where the last one ended. This lets hidden NSFW/NSFL tags be detected past the first page, but pages are not numbered.'
      "
      @click="run(props.toggleMode)"
    >
      {{ continuous ? "Use numbered pages" : "Use continuous pages" }}
    </button>
    <span v-if="status.state === 'pending'">Finding the page…</span>
    <span v-if="status.state === 'failed'" class="error-message" role="alert">
      {{ failureText(status.reason) }}
      <button @click="run(lastAction)">Retry</button>
    </span>
  </div>
</template>

<style scoped>
.page-input {
  width: 6ch;
}
</style>
