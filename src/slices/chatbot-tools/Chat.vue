<script setup lang="ts">
import { ref, watch } from "vue";
import ChatTab from "./ChatTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";
import { useComputedSearchParams } from "../../lib/composables/vueUse.ts";

/** `id` keys the tab, since added files can share a name. */
type ChatFile = { id: number; file: File; url?: string };

const files = ref<ChatFile[]>([]);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();
const addFile = (file: File, url?: string) => {
  lastAddedId.value = nextId;
  files.value.push(
    url === undefined ? { id: nextId++, file } : { id: nextId++, file, url },
  );
};

const intake = useFileIntake({ addFile: (file) => addFile(file) });

const {
  params: { "file[]": filesUrls },
} = useComputedSearchParams({
  "file[]": { type: "string[]" },
});

watch(
  filesUrls,
  (urls, _oldUrls, onCleanup) => {
    const activeUrls = new Set(urls);
    const controller = new AbortController();
    onCleanup(() => controller.abort());

    files.value = files.value.filter(
      ({ url }) => url === undefined || activeUrls.has(url),
    );

    for (const url of activeUrls) {
      if (files.value.some((entry) => entry.url === url)) continue;
      intake.track(
        url,
        fetchFile(url, controller.signal).then((file) => {
          if (
            !controller.signal.aborted &&
            filesUrls.value.includes(url) &&
            !files.value.some((entry) => entry.url === url)
          ) {
            addFile(file, url);
          }
        }),
        controller.signal,
      );
    }
  },
  { immediate: true },
);
</script>

<template>
  <FileIntake :intake="intake" accept=".jsonl" :empty="files.length === 0">
    <TabGroup>
      <ChatTab
        v-for="(entry, i) in files"
        :key="entry.id"
        :file="entry.file"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
