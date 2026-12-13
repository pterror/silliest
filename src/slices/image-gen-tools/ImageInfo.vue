<script setup lang="ts">
import { ref } from "vue";
import ImageInfoTab from "./ImageInfoTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { useFileIntake } from "../../components/fileIntake";
import { extractMetadata, type ImageMetadataReport } from "./metadata";

/** `id` keys the tab, since dropped and pasted files can share a name. */
const files = ref<{ id: number; file: File; report: ImageMetadataReport }[]>(
  [],
);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

const intake = useFileIntake({
  addFile: async (file) => {
    const report = await extractMetadata(file);
    lastAddedId.value = nextId;
    files.value.push({ id: nextId++, file, report });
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
        :metadata="entry.report.metadata"
        :problems="entry.report.problems"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
