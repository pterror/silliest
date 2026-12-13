<script setup lang="ts">
import ActionButton from "./ActionButton.vue";
import { COPIED_LABEL, copyText } from "../lib/action";

const props = defineProps<{
  text: string;
}>();
</script>

<template>
  <ActionButton :action="() => copyText(props.text)" :done-label="COPIED_LABEL">
    <slot>Copy</slot>
  </ActionButton>
</template>
