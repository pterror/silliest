<script setup lang="ts">
import {
  CHUB_TAGS_TO_HIDE,
  CHUB_TAGS_WITH_ICONS,
  chubGetCardByFullPath,
  type ChubCard,
  type ChubCardFullPath,
} from "./chub";
import { computed, inject, ref } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { chubQueryOptions } from "./chubQuery";
import { chubProviderKey } from "./chubProvider";
import { useTimeAgo } from "@vueuse/core";
import { chubMarkdownToHtml } from "./chubMarkdown";
import { downloadFile } from "../../lib/download";
import { chubCardToTavernCardFile } from "./chubPngHelpers";
import { jsonParse } from "../../lib/json";
import {
  chubAddAuthorToUrl,
  chubAddCardFullPathToUrl,
  chubAddTopicToUrl,
} from "./chubHelpers";
import { formatNumberWithMagnitude } from "../../lib/number";
import { isPlainClick } from "../../lib/html";
import { vEnlargeImages, type EnlargedImage } from "../../lib/enlargeImages";
import ImagePreview from "../../components/ImagePreview.vue";
import ActionButton from "../../components/ActionButton.vue";

const props = defineProps<{
  card: ChubCard;
  isHiddenInNsfw?: boolean;
  isHiddenInNsfl?: boolean;
}>();
const emit = defineEmits<{
  openInFullscreen: [fullPath: ChubCardFullPath];
  searchByAuthor: [name: string];
  addTopic: [topic: string];
}>();

const configQuery = useQuery(chubQueryOptions("chubFetchEntireConfig", []));
const config = configQuery.data;
const { blurNsfw } = inject(chubProviderKey)!;
const author = computed(() => props.card.fullPath.replace(/[/][\s\S]+/, ""));

const isExplicitNsfw = computed(() => props.card.topics.includes("NSFW"));
const isExplicitNsfl = computed(() => props.card.topics.includes("NSFL"));
const isNsfw = computed(
  () => isExplicitNsfw.value || (props.isHiddenInNsfw ?? false),
);
const isNsfl = computed(
  () => isExplicitNsfl.value || (props.isHiddenInNsfl ?? false),
);
const isShadowNsfw = computed(() => isNsfw.value && !isExplicitNsfw.value);
const isShadowNsfl = computed(() => isNsfl.value && !isExplicitNsfl.value);

const tokenCounts = computed(() => {
  const tokenCountsRaw = props.card.labels?.find(
    (l) => l.title === "TOKEN_COUNTS",
  )?.description;
  if (!tokenCountsRaw) return null;
  const tokenCounts = jsonParse(tokenCountsRaw);
  return tokenCounts;
});

const parent = computed(() => {
  const parentRaw = props.card.labels?.find(
    (l) => l.title === "Forked",
  )?.description;
  if (!parentRaw) return null;
  return parentRaw;
});

const previewImage = ref<EnlargedImage>();
const showPreview = (image: EnlargedImage) => {
  previewImage.value = image;
};

const downloadCard = async () =>
  downloadFile(
    await chubCardToTavernCardFile(
      await chubGetCardByFullPath(props.card.fullPath, { full: true }),
    ),
  );

const blurred = computed(
  () =>
    props.card.nsfw_image &&
    (config.value?.configs?.theme?.Default?.blur_nsfw ?? blurNsfw.value),
);
</script>

<template>
  <div class="ChubCardPreview">
    <div class="chub-card-preview-image-container">
      <a
        :href="chubAddCardFullPathToUrl(card.fullPath)"
        @click="
          isPlainClick($event) &&
          (emit('openInFullscreen', card.fullPath), $event.preventDefault())
        "
      >
        <img
          :src="card.avatar_url"
          class="chub-card-preview-image transition-filter"
          :class="{ 'blurred-medium': blurred }"
          :alt="card.name"
        />
      </a>
    </div>
    <div class="chub-card-preview-title">
      <h2 :title="card.name">{{ card.name }}</h2>
    </div>
    <div class="chub-card-preview-stats">
      <div :title="`${card.nMessages} messages`">
        <span aria-hidden="true">💬</span
        >{{ formatNumberWithMagnitude(card.nMessages) }}
        <span class="visually-hidden">messages</span>
      </div>
      <div :title="`${card.starCount} downloads`">
        <span aria-hidden="true">⬇️</span
        >{{ formatNumberWithMagnitude(card.starCount) }}
        <span class="visually-hidden">downloads</span>
      </div>
      <div :title="`${card.nChats} chats`">
        <span aria-hidden="true">📄</span
        >{{ formatNumberWithMagnitude(card.nChats) }}
        <span class="visually-hidden">chats</span>
      </div>
      <div :title="`${card.n_favorites} favorites`">
        <span aria-hidden="true">⭐</span
        >{{ formatNumberWithMagnitude(card.n_favorites) }}
        <span class="visually-hidden">favorites</span>
      </div>
    </div>
    <!-- For optimization purposes, only the total token count is now returned from the backend -->
    <div v-if="tokenCounts" class="chub-card-preview-token-counts-details">
      Tokens: {{ tokenCounts.total }}
    </div>
    <div class="chub-card-preview-metadata-container">
      <div class="buttons">
        <a
          :href="`https://chub.ai/characters/${card.fullPath}`"
          class="chub-card-preview-open-in-chub"
          target="_blank"
        >
          Chub
        </a>
        <ActionButton
          class="chub-card-preview-download-button"
          :aria-label="`Download ${card.name}`"
          title="Download"
          :action="downloadCard"
        >
          ⤓
        </ActionButton>
      </div>
      <div>
        by
        <a
          :href="chubAddAuthorToUrl(author)"
          class="button"
          @click="
            isPlainClick($event) &&
            (emit('searchByAuthor', author), $event.preventDefault())
          "
        >
          {{ author }}
        </a>
      </div>
      <div v-if="parent">
        Forked from
        <a
          :href="chubAddCardFullPathToUrl(parent)"
          class="button"
          @click="
            isPlainClick($event) &&
            (emit('openInFullscreen', parent), $event.preventDefault())
          "
        >
          {{ parent.replace(/[/][\s\S]+/, "") }}
        </a>
      </div>
      <div class="chub-card-preview-metadata">
        <span>created {{ useTimeAgo(card.createdAt) }}</span>
        <span>updated {{ useTimeAgo(card.lastActivityAt) }}</span>
      </div>
    </div>
    <div
      v-enlarge-images="showPreview"
      class="chub-card-preview-tagline"
      v-html="chubMarkdownToHtml(card.tagline, { unsafe: false })"
    ></div>
    <div class="chub-card-preview-topics">
      <a
        v-if="isNsfw"
        class="chub-card-preview-topic button"
        :href="chubAddTopicToUrl('NSFW')"
        @click="
          isPlainClick($event) && (emit('addTopic', 'NSFW'), $event.preventDefault())
        "
        :title="isShadowNsfw ? 'Shadow NSFW' : 'NSFW'"
        :aria-label="isShadowNsfw ? 'Shadow NSFW' : 'NSFW'"
      >
        {{ isShadowNsfw ? "(🔥)" : "🔥" }}
      </a>
      <a
        v-if="isNsfl"
        class="chub-card-preview-topic button"
        :href="chubAddTopicToUrl('NSFL')"
        @click="
          isPlainClick($event) && (emit('addTopic', 'NSFL'), $event.preventDefault())
        "
        :title="isShadowNsfl ? 'Shadow NSFL' : 'NSFL'"
        :aria-label="isShadowNsfl ? 'Shadow NSFL' : 'NSFL'"
      >
        {{ isShadowNsfl ? "(💀)" : "💀" }}
      </a>
      <template v-for="{ tag, icon } in CHUB_TAGS_WITH_ICONS" :key="tag">
        <a
          v-if="
            card.topics.some(
              (topic) => topic.toLowerCase() === tag.toLowerCase(),
            )
          "
          class="chub-card-preview-topic button"
          :href="chubAddTopicToUrl(tag)"
          @click="
            isPlainClick($event) && (emit('addTopic', tag), $event.preventDefault())
          "
          :title="tag"
          :aria-label="tag"
        >
          {{ icon }}
        </a>
      </template>
      <template v-for="topic in card.topics" :key="topic">
        <a
          v-if="!CHUB_TAGS_TO_HIDE.has(topic)"
          class="chub-card-preview-topic button"
          :href="chubAddTopicToUrl(topic)"
          @click="
            isPlainClick($event) &&
            (emit('addTopic', topic), $event.preventDefault())
          "
        >
          {{ topic }}
        </a>
      </template>
    </div>
    <ImagePreview
      v-if="previewImage"
      :src="previewImage.src"
      :alt="previewImage.alt"
      @close="previewImage = undefined"
    />
  </div>
</template>

<style scoped>
.ChubCardPreview {
  display: flex;
  gap: 0.3em;
  flex-flow: column nowrap;
  align-items: center;
}

.chub-card-preview-title {
  display: grid;
  place-items: center;
  font-size: 110%;
  height: 3lh;
}

h2 {
  margin: 0;
  font-size: 100%;
  text-align: center;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.chub-card-preview-image-container {
  width: 200px;
  height: 200px;
  overflow: hidden;
  border-radius: var(--radius-default);
}

.chub-card-preview-image {
  height: 200px;
  width: 200px;
}

a:is(:hover, :focus-visible) > .chub-card-preview-image {
  filter: blur(0) brightness(0.8);
}

.chub-card-preview-tagline {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  -webkit-line-clamp: 10;
  line-clamp: 10;
  place-items: center;
  max-width: 100%;
  overflow-wrap: break-word;
  text-align: center;
  height: 5lh;
  overflow: auto;
  text-overflow: ellipsis;
}

.chub-card-preview-tagline :deep(p) {
  margin: 0;
}

.chub-card-preview-topics {
  display: flex;
  flex-flow: row wrap;
  justify-content: center;
  max-height: 5.3lh;
  overflow: auto;
  gap: 0.25em;
  font-size: 85%;
}

.chub-card-preview-topic {
  cursor: pointer;
  background-color: var(--bg-secondary);
  padding: 0.1em 0.3em;
  border-radius: 4px;
}

.chub-card-preview-metadata-container {
  display: flex;
  flex-flow: column nowrap;
  place-items: center;
  gap: 0.3em;
}

.chub-card-preview-stats {
  display: flex;
  flex-flow: row wrap;
  gap: 0.25em;
  justify-content: center;
  font-size: 0.8em;
  color: var(--fg-secondary);
}

.chub-card-preview-metadata {
  display: flex;
  flex-flow: column nowrap;
  gap: 0.25em;
  align-items: center;
  font-size: 0.8em;
  color: var(--fg-secondary);
}

.chub-card-preview-token-counts-details {
  display: flex;
  flex-flow: row wrap;
  gap: 1em;
  justify-content: center;
  font-size: 0.8em;
  color: var(--fg-secondary);
}

.chub-card-preview-open-in-workshop img {
  height: 1lh;
  width: 1lh;
  margin-right: 0.5em;
}

.chub-card-preview-open-in-workshop span {
  vertical-align: top;
}

:deep(img) {
  max-width: 100%;
}
</style>
