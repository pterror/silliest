<script setup lang="ts">
import { onScopeDispose, ref } from "vue";
import {
  createActionRunner,
  failureText,
  type ActionStatus,
} from "../lib/action";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** Runs on click; a rejection shows its message next to the button. */
  action: () => unknown;
  /** Replaces the label briefly after the action succeeds. */
  doneLabel?: string;
}>();

const status = ref<ActionStatus>({ state: "idle" });
const runner = createActionRunner(
  (value) => {
    status.value = value;
  },
  { confirm: props.doneLabel !== undefined },
);
onScopeDispose(runner.dispose);
</script>

<template>
  <span class="ActionButton">
    <button
      v-bind="$attrs"
      type="button"
      :disabled="status.state === 'pending'"
      :aria-busy="status.state === 'pending' || undefined"
      @click="runner.run(props.action)"
    >
      <template v-if="status.state === 'done'">{{ props.doneLabel }}</template>
      <slot v-else />
    </button>
    <span v-if="status.state === 'failed'" class="error-message" role="alert">
      {{ failureText(status.reason) }}
    </span>
  </span>
</template>

<style scoped>
.ActionButton {
  display: inline-flex;
  flex-flow: row wrap;
  align-items: center;
  gap: 0.5em;
}
</style>
