<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type {
  SillyTavernChatlog,
  SillyTavernChatlogEntry,
} from "./sillytavern";
import { chubMarkdownToHtml } from "./chubMarkdown";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import { clickedImageSource } from "../../lib/html";

const props = defineProps<{
  fileName: string;
  messages: SillyTavernChatlog;
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const swipeMessageIndex = ref<number>();
const swipeIndex = ref<number>();
const previewImage = ref<string>();

const title = computed(
  () =>
    props.messages.find((entry) => !entry.is_user && !entry.is_system)?.name ??
    props.fileName.replace(/[.]jsonl$/, ""),
);

const markdownCache = new Map<string, string>();

watch(
  () => props.messages,
  () => {
    swipeIndex.value = undefined;
    swipeMessageIndex.value = undefined;
    markdownCache.clear();
  },
);

const cachedMarkdownToHtml = (markdown: string) => {
  const cached = markdownCache.get(markdown);
  if (cached) return cached;
  const html = chubMarkdownToHtml(markdown, { unsafe: true });
  markdownCache.set(markdown, html);
  return html;
};

const swipeLeft = (entry: SillyTavernChatlogEntry, i: number) => {
  const newSwipeIndex = Math.max(
    ((swipeMessageIndex.value === i ? swipeIndex.value : entry.swipe_id) ?? 0) -
      1,
    0,
  );
  if (newSwipeIndex === entry.swipe_id) {
    swipeIndex.value = undefined;
    swipeMessageIndex.value = undefined;
    return;
  }
  swipeIndex.value = newSwipeIndex;
  swipeMessageIndex.value = i;
};

const swipeRight = (entry: SillyTavernChatlogEntry, i: number) => {
  const newSwipeIndex = Math.min(
    ((swipeMessageIndex.value === i ? swipeIndex.value : entry.swipe_id) ?? 0) +
      1,
    (entry.swipes?.length ?? 1) - 1,
  );
  if (newSwipeIndex === entry.swipe_id) {
    swipeIndex.value = undefined;
    swipeMessageIndex.value = undefined;
    return;
  }
  swipeIndex.value = newSwipeIndex;
  swipeMessageIndex.value = i;
};

/** Messages after the one showing another swipe, which continued from its original swipe. */
const hiddenLaterMessages = computed(() =>
  swipeMessageIndex.value === undefined
    ? 0
    : props.messages
        .slice(swipeMessageIndex.value + 1)
        .filter((entry) => entry.mes || entry.swipes).length,
);

const showOriginalSwipe = () => {
  swipeIndex.value = undefined;
  swipeMessageIndex.value = undefined;
};

const previewClickedImage = (event: MouseEvent) => {
  const source = clickedImageSource(event);
  if (source) previewImage.value = source;
};
</script>

<template>
  <TabTitle
    :label="title"
    :selected="defaultChecked"
    closable
    @close="emit('close')"
  />
  <div class="ChatTabContents tab-contents">
    <div class="chat-tab-messages">
      <template
        v-for="(entry, i) in messages.slice(
          0,
          (swipeMessageIndex ?? messages.length) + 1,
        )"
        :key="i"
      >
        <div v-if="entry.mes || entry.swipes" class="chat-tab-message">
          <div class="chat-tab-message-author">
            <div class="chat-tab-message-author-name">{{ entry.name }}</div>
            <div
              class="chat-tab-message-author-role"
              :class="`chat-tab-message-author-role-${
                entry.is_user
                  ? 'user'
                  : entry.is_system
                  ? 'system'
                  : 'character'
              }`"
            >
              {{
                entry.is_user
                  ? "User"
                  : entry.is_system
                  ? "System"
                  : "Character"
              }}
            </div>
            <div class="chat-tab-message-message-id">#{{ i }}</div>
            <div class="chat-tab-message-send-date">
              {{ entry.send_date }}
            </div>
          </div>
          <div
            class="chat-tab-message-contents"
            @click="previewClickedImage"
            v-html="
              cachedMarkdownToHtml(
                i === swipeMessageIndex
                  ? entry.swipes?.[swipeIndex ?? 0] ?? entry.mes
                  : entry.mes,
              )
            "
          ></div>
          <div
            v-if="(entry.swipes?.length ?? 1) > 1"
            class="chat-tab-message-swipe-info"
          >
            <button
              class="chat-tab-message-swipe-left"
              aria-label="Previous swipe"
              @click="swipeLeft(entry, i)"
            >
              &lt;
            </button>
            <div class="chat-tab-message-swipe-counts">
              <span class="chat-tab-message-swipe-counts-current">{{
                ((i === swipeMessageIndex ? swipeIndex : entry.swipe_id) ?? 0) +
                1
              }}</span
              >/<span class="chat-tab-message-swipe-counts-total">{{
                entry.swipes?.length ?? 1
              }}</span>
            </div>
            <button
              class="chat-tab-message-swipe-right"
              aria-label="Next swipe"
              @click="swipeRight(entry, i)"
            >
              &gt;
            </button>
          </div>
        </div>
      </template>
      <p v-if="hiddenLaterMessages > 0" class="chat-tab-hidden-notice">
        {{ hiddenLaterMessages }} later
        {{ hiddenLaterMessages === 1 ? "message is" : "messages are" }} hidden
        because the chat continued from message #{{ swipeMessageIndex }}'s
        original swipe.
        <button @click="showOriginalSwipe">Show original swipe</button>
      </p>
    </div>
  </div>
  <ImagePreview
    v-if="previewImage"
    :src="previewImage"
    @close="previewImage = undefined"
  />
</template>

<style scoped>
.ChatTabContents {
  align-items: center;
}

.chat-tab-messages {
  display: flex;
  flex-flow: column nowrap;
  gap: 0.5em;
  max-width: 70ch;
}

.chat-tab-hidden-notice {
  margin: 0;
  padding: 1em;
  border: 1px dashed var(--bg-tertiary);
  border-radius: var(--radius-small);
  text-align: center;
}

.chat-tab-message {
  padding: 1em;
  border-radius: var(--radius-small);
  background-color: var(--bg-secondary);
}

.chat-tab-message-author {
  display: flex;
  align-items: center;
  gap: 0.5em;
}

.chat-tab-message-author-role {
  font-size: 0.8em;
  font-weight: normal;
  opacity: 0.8;
  background-color: var(--bg-secondary);
  border-radius: var(--radius-small);
  padding: 0.1em 0.4em;
}

.chat-tab-message-message-id {
  font-size: 0.75em;
  opacity: 0.6;
}

.chat-tab-message-send-date {
  margin-left: auto;
  font-size: 0.75em;
  opacity: 0.6;
}

.chat-tab-message-swipe-info {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5em;
  font-size: 0.8em;
  opacity: 0.7;
}

.chat-tab-message-author-role-user {
  color: oklch(90% 40% 240);
}

.chat-tab-message-author-role-system {
  color: oklch(90% 40% 180);
}

.chat-tab-message-author-role-character {
  color: oklch(90% 40% 330);
}

.chat-tab-message-contents :deep(img) {
  max-width: 100%;
  cursor: pointer;
  border-radius: var(--radius-default);
}

.chat-tab-message-contents :deep(img:hover) {
  filter: brightness(0.8);
  transition-property: filter;
  transition-duration: 150ms;
}
</style>
