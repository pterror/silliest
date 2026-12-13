<script setup lang="ts">
import { ref, watch } from "vue";
import ChatTab from "./ChatTab.vue";
import TabGroup from "../../components/TabGroup.vue";
import FileIntake from "../../components/FileIntake.vue";
import { fetchFile, useFileIntake } from "../../components/fileIntake";
import { useComputedSearchParams } from "../../lib/composables/vueUse.ts";
import {
  parseSillyTavernChatlog,
  type SillyTavernChatlog,
} from "./sillytavern";

/** `id` keys the tab, since added files can share a name. */
type ChatFile = {
  id: number;
  name: string;
  messages: SillyTavernChatlog;
  url?: string;
};

const files = ref<ChatFile[]>([]);
let nextId = 0;
/** The newest file's tab is selected; closing tabs leaves the selection alone. */
const lastAddedId = ref<number>();

const readChat = async (file: File) => ({
  name: file.name,
  messages: parseSillyTavernChatlog(await file.text()),
});

const addChat = (chat: Omit<ChatFile, "id">) => {
  lastAddedId.value = nextId;
  files.value.push({ id: nextId++, ...chat });
};

const intake = useFileIntake({
  addFile: async (file) => addChat(await readChat(file)),
});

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
        fetchFile(url, controller.signal)
          .then(readChat)
          .then((chat) => {
            if (
              !controller.signal.aborted &&
              filesUrls.value.includes(url) &&
              !files.value.some((entry) => entry.url === url)
            ) {
              addChat({ ...chat, url });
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
        :file-name="entry.name"
        :messages="entry.messages"
        :default-checked="entry.id === lastAddedId"
        @close="files.splice(i, 1)"
      />
    </TabGroup>
  </FileIntake>
</template>
