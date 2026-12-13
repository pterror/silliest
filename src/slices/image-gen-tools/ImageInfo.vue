<script setup lang="ts">
import { ref } from "vue";
import ImageInfoTab from "./ImageInfoTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { useFileIntake } from "../../components/fileIntake";

/** `id` keys the tab, since dropped and pasted files can share a name. */
const files = ref<{ id: number; file: File }[]>([]);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

const intake = useFileIntake({
  addFile: (file) => {
    lastAddedId.value = nextId;
    files.value.push({ id: nextId++, file });
  },
});
</script>

<template>
  <FileIntake :intake="intake" accept="image/*" :empty="files.length === 0">
    <TabGroup>
      <ImageInfoTab
        v-for="(entry, i) in files"
        :key="entry.id"
        :file="entry.file"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
