<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { tabGroupKey } from "./tabGroup";

const props = defineProps<{
  /** Shown as the title and used to name the close button. */
  label: string;
  /**
   * Selects this tab when it mounts with this true or when this becomes
   * true. Becoming false does nothing: the user's own selection stands.
   */
  selected?: boolean;
  closable?: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const group = inject(tabGroupKey);
if (!group) throw new Error("TabTitle must be used inside a TabGroup");

const radio = ref<HTMLInputElement>();

const selectIfRequested = () => {
  if (props.selected && radio.value) radio.value.checked = true;
};
onMounted(selectIfRequested);
watch(() => props.selected, selectIfRequested);

/** A closing selected tab hands the selection to its next, else previous, sibling. */
onBeforeUnmount(() => {
  const self = radio.value;
  if (!self?.checked) return;
  const siblings = Array.from(
    document.getElementsByName(group.name),
  ).filter((el): el is HTMLInputElement => el instanceof HTMLInputElement);
  const index = siblings.indexOf(self);
  const neighbor = siblings[index + 1] ?? siblings[index - 1];
  if (neighbor) neighbor.checked = true;
});
</script>

<template>
  <div class="tab-title">
    <label class="tab-title-label">
      <input
        ref="radio"
        type="radio"
        class="invisible-radio"
        :name="group.name"
      />
      <slot>{{ props.label }}</slot>
    </label>
    <button
      v-if="props.closable"
      class="tab-close transition-bg"
      :aria-label="`Close ${props.label}`"
      title="Close"
      @click="emit('close')"
    >
      &times;
    </button>
  </div>
</template>
