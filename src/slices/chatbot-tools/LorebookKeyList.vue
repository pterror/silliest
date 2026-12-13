<script setup lang="ts">
import { computed, ref } from "vue";

const props = defineProps<{ label: string; placeholder: string }>();
const keys = defineModel<readonly string[]>({ required: true });

const draft = ref("");
const trimmedDraft = computed(() => draft.value.trim());
const canAdd = computed(
  () => trimmedDraft.value !== "" && !keys.value.includes(trimmedDraft.value),
);

const add = () => {
  if (!canAdd.value) return;
  keys.value = [...keys.value, trimmedDraft.value];
  draft.value = "";
};

const update = (index: number, value: string) => {
  keys.value = keys.value.map((key, i) => (i === index ? value : key));
};

const remove = (index: number) => {
  keys.value = keys.value.filter((_, i) => i !== index);
};
</script>

<template>
  <fieldset class="LorebookKeyList">
    <legend>{{ props.label }}</legend>
    <div v-for="(key, i) in keys" :key="i" class="key">
      <input
        :value="key"
        :aria-label="`${props.label} ${i + 1}`"
        @input="update(i, ($event.target as HTMLInputElement).value)"
      />
      <button
        type="button"
        :aria-label="`Remove ${key}`"
        title="Remove"
        @click="remove(i)"
      >
        &times;
      </button>
    </div>
    <form class="key" @submit.prevent="add">
      <input
        v-model="draft"
        :placeholder="props.placeholder"
        :aria-label="props.placeholder"
      />
      <button :disabled="!canAdd">Add</button>
    </form>
  </fieldset>
</template>

<style scoped>
.LorebookKeyList {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  border: none;
  padding: 0;
  margin: 0;
}

legend {
  padding: 0 0 0.25em;
}

.key {
  display: flex;
  gap: 0.25em;
}
</style>
