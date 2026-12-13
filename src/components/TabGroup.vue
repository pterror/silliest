<script setup lang="ts">
import { provide, useId } from "vue";
import { tabGroupKey } from "./tabGroup";

provide(tabGroupKey, { name: `tab-group-${useId()}` });
</script>

<template>
  <div class="tab-container">
    <slot />
  </div>
</template>
