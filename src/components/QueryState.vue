<script setup lang="ts" generic="T">
import { computed, type Ref } from "vue";
import { getMessageOrToString } from "../lib/error";
import { failureText } from "../lib/action";

/** The parts of a `@tanstack/vue-query` query result this component reads. */
interface QueryLike<T> {
  readonly data: Readonly<Ref<T | undefined>>;
  readonly error: Readonly<Ref<unknown>>;
  readonly isFetching: Readonly<Ref<boolean>>;
  readonly refetch: () => unknown;
}

const props = defineProps<{
  query: QueryLike<T>;
}>();

defineSlots<{
  default(props: { data: T }): unknown;
}>();

const fetching = computed(() => props.query.isFetching.value);
const error = computed(() => props.query.error.value);
const hasData = computed(() => props.query.data.value !== undefined);
</script>

<template>
  <div class="QueryState">
    <p v-if="error" class="query-state-message" role="alert">
      <span class="error-message">
        {{ failureText(getMessageOrToString(error)) }}
      </span>
      <button
        type="button"
        :disabled="fetching"
        :aria-busy="fetching || undefined"
        @click="props.query.refetch()"
      >
        Retry
      </button>
    </p>
    <p v-else-if="!hasData && fetching" class="query-state-message">
      Loading…
    </p>
    <div
      v-if="hasData"
      class="query-state-data"
      :class="{ 'query-state-updating': fetching }"
      :aria-busy="fetching || undefined"
    >
      <div v-if="fetching" class="query-state-updating-marker">
        <span>Updating…</span>
      </div>
      <slot :data="props.query.data.value as T" />
    </div>
  </div>
</template>

<style scoped>
.query-state-message {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  align-items: center;
  justify-content: center;
  margin: 0;
  font-size: 1.25em;
}

.query-state-data {
  position: relative;
  display: flex;
  flex-flow: column;
  gap: 0.5em;
}

.query-state-updating > :not(.query-state-updating-marker) {
  opacity: 0.6;
  transition: opacity 150ms;
}

.query-state-updating-marker {
  position: sticky;
  top: 0.5em;
  z-index: 1;
  align-self: center;
  height: 0;
  overflow: visible;
}

.query-state-updating-marker > span {
  display: inline-block;
  padding: 0.2em 0.6em;
  border-radius: var(--radius-default);
  background-color: var(--bg-secondary-opaque);
}
</style>
