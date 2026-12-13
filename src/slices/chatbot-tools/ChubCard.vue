<script setup lang="ts">
import {
  computed,
  inject,
  reactive,
  ref,
  useTemplateRef,
  watch,
  watchEffect,
} from "vue";
import {
  CHUB_TAGS_TO_HIDE,
  chubGetTavernCardAtCommit,
  type ChubCard,
  type ChubCardFullPath,
  type ChubCardId,
  type ChubCommit,
} from "./chub";
import { useQuery } from "@tanstack/vue-query";
import { chubQueryOptions } from "./chubQuery";
import { useBrowserLocation, useTimeAgo } from "@vueuse/core";
import { chubMarkdownToHtml } from "./chubMarkdown";
import { chubProviderKey } from "./chubProvider";
import { downloadFile } from "../../lib/download";
import { constructMacrosObject, parseExampleMessages } from "./characterCard";
import ChubCardPreview from "./ChubCardPreview.vue";
import { chubCardToTavernCardFile } from "./chubPngHelpers";
import { jsonParse } from "../../lib/json";
import { getChubFilters } from "./chubFilters";
import { formatDateTime } from "../../lib/dateTime";
import ChubCardComment from "./ChubCardComment.vue";
import { chubAddCardFullPathToUrl, chubAddTopicToUrl } from "./chubHelpers";
import { formatNumberWithMagnitude } from "../../lib/number";
import TabGroup from "../../components/TabGroup.vue";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import ActionButton from "../../components/ActionButton.vue";
import QueryState from "../../components/QueryState.vue";
import { isPlainClick } from "../../lib/html";
import { vEnlargeImages, type EnlargedImage } from "../../lib/enlargeImages";

const props = defineProps<{
  card: ChubCard<true>;
}>();
const emit = defineEmits<{
  close: [];
  openInFullscreen: [id: ChubCardId | ChubCardFullPath];
  searchByAuthor: [author: string];
  addTopic: [topic: string];
}>();

const COLLAPSIBLE_TAGLINE_HEIGHT_THRESHOLD = 200;

const configQuery = useQuery(chubQueryOptions("chubFetchEntireConfig", []));
const config = configQuery.data;
const { username, avatarUrl, blurNsfw, showCustomCss, showWorkshopLink } =
  inject(chubProviderKey)!;
const previewImage = ref<EnlargedImage>();
const chatPreview = ref(true);
const viewRawText = ref(false);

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

const makeTaglineCollapsible = ref(true);
const taglineDetails = useTemplateRef<HTMLDetailsElement>("taglineDetails");

watchEffect(() => {
  if (!taglineDetails.value) return;
  makeTaglineCollapsible.value =
    taglineDetails.value.scrollHeight > COLLAPSIBLE_TAGLINE_HEIGHT_THRESHOLD;
});

const { isNsfw, isShadowNsfw, isNsfl, isShadowNsfl } = getChubFilters(
  props.card,
);

const author = computed(() => props.card.fullPath.replace(/[/][\s\S]+/, ""));

const blurred = computed(
  () =>
    props.card.nsfw_image &&
    (config.value?.configs?.theme?.Default?.blur_nsfw ?? blurNsfw.value),
);

const shouldShowCustomCss = computed(
  () =>
    config.value?.configs?.theme?.Default?.show_custom_css ??
    showCustomCss.value,
);

const showPreview = (image: EnlargedImage) => {
  previewImage.value = image;
};

const macros = computed(() =>
  chatPreview.value
    ? constructMacrosObject({
        char: props.card.definition.name,
        user: username.value,
      })
    : undefined,
);

const exampleDialogs = computed(() =>
  parseExampleMessages(props.card.definition.example_dialogs),
);

const cardId = computed(() => props.card.id);

/** Hashes of the tabs opened so far; each lazy tab loads once first opened. */
const openedTabs = reactive(new Set<string>());
const openedTab = (tab: string) => computed(() => openedTabs.has(tab));

const commentsQuery = useQuery(
  chubQueryOptions("chubGetRatings", [cardId], {
    enabled: openedTab("chub-card-comments"),
  }),
);
const galleryQuery = useQuery(
  chubQueryOptions("chubListGalleryImages", [cardId], {
    enabled: openedTab("chub-card-gallery"),
  }),
);
const forksQuery = useQuery(
  chubQueryOptions("chubListForks", [cardId], {
    enabled: openedTab("chub-card-forks"),
  }),
);
const versionsQuery = useQuery(
  chubQueryOptions("chubListCommits", [cardId], {
    enabled: openedTab("chub-card-versions"),
  }),
);

const downloadVersionPng = async (version: ChubCommit) =>
  downloadFile(
    await chubCardToTavernCardFile(
      props.card,
      await chubGetTavernCardAtCommit(props.card.id, version.id),
    ),
  );

const downloadVersionJson = async (version: ChubCommit) => {
  const tavernCard = await chubGetTavernCardAtCommit(props.card.id, version.id);
  const stem = props.card.fullPath.replace(/.+[/]/, "");
  downloadFile(
    new File([JSON.stringify(tavernCard)], `main_${stem}_spec_v2.json`, {
      type: "application/json",
    }),
  );
};

const location = useBrowserLocation();

/**
 * The selected tab, kept in the URL hash so links can open a tab. Changing
 * tabs replaces the history entry, so Back leaves the card rather than
 * stepping through its tabs.
 */
const selectedTab = ref(location.value.hash?.replace(/^#/, "") ?? "");
watch(
  () => location.value.hash,
  (value) => {
    selectedTab.value = value?.replace(/^#/, "") ?? "";
  },
);
const hash = computed({
  get: () => selectedTab.value,
  set(value) {
    selectedTab.value = value;
    history.replaceState(history.state, "", `#${value}`);
  },
});

watchEffect(() => {
  openedTabs.add(hash.value);
});
</script>

<template>
  <div class="ChubCard">
    <div class="chub-card-image">
      <img
        v-enlarge-images="showPreview"
        :src="card.max_res_url"
        :class="{ blurred }"
        :alt="card.name"
      />
    </div>
    <div class="chub-card-content">
      <div class="top-right-buttons buttons">
        <a
          v-if="showWorkshopLink"
          class="chub-card-open-in-workshop-button button"
          :href="`https://tools.theworkshop.team/cardStats/${card.id}`"
          target="_blank"
        >
          <img
            src="https://tools.theworkshop.team/favicon.ico"
            alt=""
          />
          <span>Open on Workshop</span>
        </a>
        <a
          :href="`https://chub.ai/characters/${card.fullPath}`"
          class="chub-card-open-in-chub-button button"
          target="_blank"
        >
          Open on Chub
        </a>
        <ActionButton
          class="chub-card-download-button"
          :action="async () => downloadFile(await chubCardToTavernCardFile(card))"
        >
          Download
        </ActionButton>
        <button
          class="close-button"
          aria-label="Close"
          title="Close (Esc)"
          @click="emit('close')"
        >
          <svg viewBox="0 0 16 16" height="16" width="16" aria-hidden="true">
            <path
              d="M3 3l10 10M3 13l10-10"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              fill="none"
            />
          </svg>
        </button>
      </div>
      <h1>{{ card.name }}</h1>
      <h2
        v-if="card.definition.name !== card.name"
        class="chub-card-macro-char hued"
      >
        {{ card.definition.name }}
      </h2>
      <div class="chub-card-topics">
        <a
          v-if="isNsfw"
          class="chub-card-topic button"
          :href="chubAddTopicToUrl('NSFW')"
          @click="
            isPlainClick($event) &&
              (emit('addTopic', 'NSFW'), $event.preventDefault())
          "
          :title="isShadowNsfw ? 'Shadow NSFW' : 'NSFW'"
          :aria-label="isShadowNsfw ? 'Shadow NSFW' : 'NSFW'"
        >
          {{ isShadowNsfw ? "(🔥)" : "🔥" }}
        </a>
        <a
          v-if="isNsfl"
          class="chub-card-topic button"
          :href="chubAddTopicToUrl('NSFL')"
          @click="
            isPlainClick($event) &&
              (emit('addTopic', 'NSFL'), $event.preventDefault())
          "
          :title="isShadowNsfl ? 'Shadow NSFL' : 'NSFL'"
          :aria-label="isShadowNsfl ? 'Shadow NSFL' : 'NSFL'"
        >
          {{ isShadowNsfl ? "(💀)" : "💀" }}
        </a>
        <template v-for="topic in card.topics" :key="topic">
          <a
            v-if="!CHUB_TAGS_TO_HIDE.has(topic)"
            class="chub-card-topic button"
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
      <button @click="emit('searchByAuthor', author)">by {{ author }}</button>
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
      <div class="chub-card-metadata">
        <span>
          created {{ formatDateTime(card.createdAt) }} ({{
            useTimeAgo(card.createdAt)
          }})
        </span>
        <span>
          updated {{ formatDateTime(card.lastActivityAt) }} ({{
            useTimeAgo(card.lastActivityAt)
          }})
        </span>
      </div>
      <div class="chub-card-stats">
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
        <div :title="`${card.n_public_chats} public chats`">
          <span aria-hidden="true">🌐</span
          >{{ formatNumberWithMagnitude(card.n_public_chats) }}
          <span class="visually-hidden">public chats</span>
        </div>
      </div>
      <div v-if="tokenCounts" class="chub-card-token-counts">
        <span class="chub-card-token-count-heading">Tokens:</span>
        <div class="chub-card-token-counts-summary">
          <div>
            Permanent:
            {{
              tokenCounts.description +
              tokenCounts.personality +
              tokenCounts.scenario +
              tokenCounts.system_prompt +
              tokenCounts.post_history_instructions
            }}
          </div>
          <div>
            Temporary: {{ tokenCounts.first_mes + tokenCounts.mes_example }}
          </div>
        </div>
        <div class="chub-card-token-counts-details">
          <div v-if="tokenCounts.description">
            Description:
            {{ tokenCounts.description }}
          </div>
          <div v-if="tokenCounts.personality">
            Personality:
            {{ tokenCounts.personality }}
          </div>
          <div v-if="tokenCounts.scenario">
            Scenario:
            {{ tokenCounts.scenario }}
          </div>
          <div v-if="tokenCounts.system_prompt">
            System Prompt:
            {{ tokenCounts.system_prompt }}
          </div>
          <div v-if="tokenCounts.post_history_instructions">
            Post History Instructions:
            {{ tokenCounts.post_history_instructions }}
          </div>
          <div v-if="tokenCounts.first_mes">
            First Message:
            {{ tokenCounts.first_mes }}
          </div>
          <div v-if="tokenCounts.mes_example">
            Example Messages:
            {{ tokenCounts.mes_example }}
          </div>
        </div>
      </div>
      <div>
        <label>
          <input type="checkbox" v-model="chatPreview" />
          Preview chat names
        </label>
        <label>
          <input type="checkbox" v-model="viewRawText" />
          View raw text
        </label>
      </div>
      <img
        v-enlarge-images="showPreview"
        :src="card.max_res_url"
        class="chub-card-image-inline"
        :class="{ blurred }"
        :alt="card.name"
      />
      <template v-if="card.tagline">
        <details
          ref="taglineDetails"
          v-if="makeTaglineCollapsible"
          open
          class="chub-card-tagline-container"
        >
          <summary>Tagline</summary>
          <p
            class="chub-card-tagline"
            v-enlarge-images="showPreview"
            v-html="
              chubMarkdownToHtml(card.tagline, {
                unsafe: shouldShowCustomCss,
                macros,
                raw: viewRawText,
              })
            "
          ></p>
        </details>
        <p
          v-else
          class="chub-card-tagline"
          v-enlarge-images="showPreview"
          v-html="
            chubMarkdownToHtml(card.tagline, {
              unsafe: shouldShowCustomCss,
              macros,
              raw: viewRawText,
            })
          "
        ></p>
      </template>
      <TabGroup class="chub-card-info">
        <TabTitle
          label="Creator's Notes"
          :selected="
            !hash ||
            hash === 'chub-card-creators-notes' ||
            !hash.startsWith('chub-card-')
          "
          @change="hash = 'chub-card-creators-notes'"
        />
        <div
          class="chub-card-creators-notes tab-contents"
          v-enlarge-images="showPreview"
          v-html="
            chubMarkdownToHtml(card.description, {
              unsafe: shouldShowCustomCss,
              macros,
              raw: viewRawText,
              disableAutoplay: false,
            })
          "
        ></div>
        <TabTitle
          label="Description"
          :selected="hash === 'chub-card-description'"
          @change="hash = 'chub-card-description'"
        />
        <div
          class="chub-card-description tab-contents"
          v-enlarge-images="showPreview"
          v-html="
            chubMarkdownToHtml(card.definition.personality, {
              unsafe: shouldShowCustomCss,
              macros,
              raw: viewRawText,
            })
          "
        ></div>
        <template v-if="card.definition.tavern_personality">
          <TabTitle
            label="Personality"
            :selected="hash === 'chub-card-personality'"
            @change="hash = 'chub-card-personality'"
          />
          <div
            class="chub-card-personality tab-contents"
            v-enlarge-images="showPreview"
            v-html="
              chubMarkdownToHtml(card.definition.tavern_personality, {
                unsafe: shouldShowCustomCss,
                macros,
                raw: viewRawText,
              })
            "
          ></div>
        </template>
        <template v-if="card.definition.scenario">
          <TabTitle
            label="Scenario"
            :selected="hash === 'chub-card-scenario'"
            @change="hash = 'chub-card-scenario'"
          />
          <div
            class="chub-card-scenario tab-contents"
            v-enlarge-images="showPreview"
            v-html="
              chubMarkdownToHtml(card.definition.scenario, {
                unsafe: shouldShowCustomCss,
                macros,
                raw: viewRawText,
              })
            "
          ></div>
        </template>
        <TabTitle
          :label="`Greetings (${1 + card.definition.alternate_greetings.length})`"
          :selected="
            hash === 'chub-card-greetings' ||
            hash.startsWith('chub-card-greeting-')
          "
          @change="hash = 'chub-card-greetings'"
        />
        <div class="chub-card-greetings tab-contents">
          <TabGroup>
            <TabTitle
              label="1"
              :selected="
                !hash.startsWith('chub-card-greeting-') ||
                hash === 'chub-card-greeting-1' ||
                card.definition.alternate_greetings.length === 0
              "
              @change="hash = 'chub-card-greeting-1'"
            />
            <div
              class="tab-contents"
              v-enlarge-images="showPreview"
              v-html="
                chubMarkdownToHtml(card.definition.first_message, {
                  unsafe: shouldShowCustomCss,
                  macros,
                  raw: viewRawText,
                })
              "
            ></div>
            <template
              v-for="(msg, index) in card.definition.alternate_greetings"
            >
              <TabTitle
                :label="String(index + 2)"
                :selected="
                  hash === `chub-card-greeting-${index + 2}` ||
                  (index === card.definition.alternate_greetings.length - 1 &&
                    Number(hash.replace('chub-card-greeting-', '')) > index + 2)
                "
                @change="hash = `chub-card-greeting-${index + 2}`"
              />
              <div
                class="tab-contents"
                v-enlarge-images="showPreview"
                v-html="
                  chubMarkdownToHtml(msg, {
                    unsafe: shouldShowCustomCss,
                    macros,
                    raw: viewRawText,
                  })
                "
              ></div>
            </template>
            <div class="chub-card-tab-bar-spacer"></div>
          </TabGroup>
        </div>
        <template v-if="exampleDialogs.length">
          <TabTitle
            label="Example Messages"
            :selected="hash === 'chub-card-example-messages'"
            @change="hash = 'chub-card-example-messages'"
          />
          <div class="chub-card-conversations tab-contents">
            <div v-if="viewRawText" class="raw-text">
              {{ card.definition.example_dialogs }}
            </div>
            <template v-else v-for="(conversation, i) in exampleDialogs" :key="i">
              <hr v-if="i > 0" />
              <div class="chub-card-conversation">
                <div
                  v-for="(message, j) in conversation"
                  :key="j"
                  class="chub-card-message"
                  :class="[`chub-card-role-${message.role}`]"
                >
                  <div
                    v-if="message.role === 'char'"
                    class="chub-card-message-author"
                  >
                    <img
                      :src="card.avatar_url"
                      alt=""
                      class="chub-card-message-avatar"
                    />
                    <span>{{ card.definition.name }}</span>
                    <span v-if="message.error" class="chub-card-message-error">
                      {{ '(Error: Message does not start with "\{\{char\}\}:")' }}
                    </span>
                  </div>
                  <div v-else class="chub-card-message-author">
                    <img
                      :src="avatarUrl"
                      alt=""
                      class="chub-card-message-avatar"
                    />
                    <span>{{ username }}</span>
                  </div>
                  <div
                    class="chub-card-message-content"
                    v-enlarge-images="showPreview"
                    v-html="
                      chubMarkdownToHtml(message.content, {
                        unsafe: shouldShowCustomCss,
                        macros,
                        raw: viewRawText,
                      })
                    "
                  ></div>
                </div>
              </div>
            </template>
          </div>
        </template>
        <template v-if="card.definition.system_prompt">
          <TabTitle
            label="System Prompt"
            :selected="hash === 'chub-card-system-prompt'"
            @change="hash = 'chub-card-system-prompt'"
          />
          <div
            class="chub-card-system-prompt tab-contents"
            v-enlarge-images="showPreview"
            v-html="
              chubMarkdownToHtml(card.definition.system_prompt, {
                unsafe: shouldShowCustomCss,
                macros,
                raw: viewRawText,
              })
            "
          ></div>
        </template>
        <template v-if="card.definition.post_history_instructions">
          <TabTitle
            label="Post History Instructions"
            :selected="hash === 'chub-card-post-history-instructions'"
            @change="hash = 'chub-card-post-history-instructions'"
          />
          <div
            class="chub-card-system-prompt tab-contents"
            v-enlarge-images="showPreview"
            v-html="
              chubMarkdownToHtml(card.definition.post_history_instructions, {
                unsafe: shouldShowCustomCss,
                macros,
                raw: viewRawText,
              })
            "
          ></div>
        </template>
        <TabTitle
          label="Comments"
          :selected="hash === 'chub-card-comments'"
          @change="hash = 'chub-card-comments'"
        />
        <QueryState
          v-slot="{ data: comments }"
          class="tab-contents"
          :query="commentsQuery"
        >
          <div
            v-if="!comments?.ratings.length"
            class="chub-card-no-comments chub-card-no-results"
          >
            No comments yet.
          </div>
          <div v-else class="chub-card-comments">
            <template v-for="commentId in comments.parents" :key="commentId">
              <ChubCardComment
                v-if="comments.ratings_map[commentId]"
                :comment="comments.ratings_map[commentId]"
                :ratings_map="comments.ratings_map"
              />
            </template>
          </div>
        </QueryState>
        <TabTitle
          label="Gallery"
          :selected="hash === 'chub-card-gallery'"
          @change="hash = 'chub-card-gallery'"
        />
        <QueryState
          v-slot="{ data: gallery }"
          class="tab-contents"
          :query="galleryQuery"
        >
          <div
            v-if="!gallery?.length"
            class="chub-card-no-gallery chub-card-no-results"
          >
            No images found.
          </div>
          <div v-else class="chub-card-gallery">
            <img
              v-for="(image, i) in gallery"
              :key="image.uuid"
              v-enlarge-images="showPreview"
              :src="image.preview ?? image.primary_image_path"
              :data-full-src="image.primary_image_path"
              :class="{ blurred }"
              :alt="
                image.description ||
                `${card.name}: gallery image ${i + 1} of ${gallery.length}`
              "
            />
          </div>
        </QueryState>
        <template v-if="card.forksCount > 0">
          <TabTitle
            :label="`Forks (${card.forksCount})`"
            :selected="hash === 'chub-card-forks'"
            @change="hash = 'chub-card-forks'"
          />
          <QueryState
            v-slot="{ data: forks }"
            class="tab-contents"
            :query="forksQuery"
          >
            <div
              v-if="!forks?.length"
              class="chub-card-no-forks chub-card-no-results"
            >
              No public forks.
            </div>
            <div v-else class="chub-card-forks">
              <ChubCardPreview
                v-for="fork in forks"
                :key="fork.id"
                :card="fork"
                @openInFullscreen="emit('openInFullscreen', fork.fullPath)"
                @searchByAuthor="
                  emit('searchByAuthor', fork.fullPath.replace(/[/][\s\S]+/, ''))
                "
                @addTopic="(topic) => emit('addTopic', topic)"
              />
            </div>
          </QueryState>
        </template>
        <TabTitle
          label="Versions"
          :selected="hash === 'chub-card-versions'"
          @change="hash = 'chub-card-versions'"
        />
        <QueryState
          v-slot="{ data: versions }"
          class="tab-contents"
          :query="versionsQuery"
        >
          <div
            v-if="!versions?.length"
            class="chub-card-no-versions chub-card-no-results"
          >
            No versions found.
          </div>
          <div v-else class="chub-card-versions">
            <div
              v-for="version in versions"
              :key="version.id"
              class="chub-card-version"
            >
              <div>{{ version.short_id }}</div>
              <div>{{ new Date(version.created_at).toLocaleString() }}</div>
              <ActionButton :action="() => downloadVersionPng(version)">
                PNG
              </ActionButton>
              <ActionButton :action="() => downloadVersionJson(version)">
                JSON
              </ActionButton>
            </div>
          </div>
        </QueryState>
        <div class="chub-card-tab-bar-spacer"></div>
      </TabGroup>
    </div>
  </div>
  <ImagePreview
    v-if="previewImage"
    :src="previewImage.src"
    :alt="previewImage.alt"
    @close="previewImage = undefined"
  />
</template>

<style scoped>
.ChubCard {
  position: relative;
  height: 100%;
  display: flex;
  flex-flow: row nowrap;
  overflow: auto;
}

.ChubCard > * {
  flex: 1 0 0;
}

.ChubCard :deep(img:not(.chub-card-message-avatar, dialog img)) {
  border-radius: var(--radius-default);
}

.chub-card-tab-bar-spacer {
  flex: 1 0 100%;
  padding: 0;
}

.chub-card-info :deep(hr) {
  width: calc(100% - 2em);
  margin: 0 1em;
  justify-content: space-around;
}

.chub-card-content {
  display: flex;
  flex-flow: column nowrap;
  padding: 1em;
  gap: 1em;
  align-items: center;
  height: fit-content;
  /* max-width: 100ch; */
  padding-bottom: 1em;
}

.chub-card-content > * {
  overflow-wrap: break-word;
}

.top-right-buttons {
  position: absolute;
  top: 0.5em;
  right: 0.5em;
  border: none;
  border-radius: 4px;
  display: flex;
  flex-flow: row nowrap;
}

.close-button {
  cursor: pointer;
  border-radius: 50%;
  padding: 0;
  padding-top: 3px;
  height: calc(1lh + 0.5em);
  width: calc(1lh + 0.5em);
}

.chub-card-open-in-chub-button,
.chub-card-open-in-workshop-button {
  display: flex;
  align-items: center;
  padding: 0.2em 0.5em;
}

.chub-card-open-in-workshop-button img {
  height: 1em;
  width: 1em;
  margin-right: 0.5em;
}

.chub-card-image {
  position: sticky;
  top: 0;
  display: grid;
  align-self: center;
  place-items: center;
  height: 100%;
  max-width: 40%;
}

.chub-card-image > img {
  /* not an ideal solution as it assumes the image is the only thing on its side of the screen.
   * not sure why `max-height: 100%` does not work. */
  max-height: 100vh;
  object-fit: contain;
}

.chub-card-image-inline {
  display: none;
  align-self: center;
  max-height: 50vh;
}

@media screen and (max-width: 1000px) {
  .chub-card-image {
    display: none;
  }

  .chub-card-image-inline {
    display: block;
  }
}

.chub-card-tagline,
.chub-card-description,
.chub-card-greetings,
.chub-card-conversations,
.chub-card-personality,
.chub-card-scenario,
.chub-card-system-prompt,
.chub-card-post-history-instructions {
  max-width: 100ch;
  overflow-wrap: break-word;
  margin: 0 auto;
}

:is(
    .chub-card-tagline,
    .chub-card-description,
    .chub-card-greetings,
    .chub-card-conversations,
    .chub-card-personality,
    .chub-card-scenario,
    .chub-card-system-prompt,
    .chub-card-post-history-instructions
  )
  :deep(p) {
  margin: 0;
}

.tab-contents > :deep(img) {
  align-self: center;
}

.chub-card-tagline-container {
  width: 100%;
}

:deep(code) {
  white-space: pre-wrap;
}

:deep(img) {
  max-width: 100%;
}

.chub-card-greetings > div > .tab-title {
  min-width: 1.5em;
  text-align: center;
}

.chub-card-topics {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
}

.chub-card-topic {
  cursor: pointer;
  background-color: var(--bg-secondary);
  padding: 0.2em 0.5em;
  border-radius: 4px;
}

.chub-card-conversations > hr {
  width: calc(100% - 2em);
  margin: 0.5em 1em;
}

.chub-card-conversation {
  display: flex;
  flex-flow: column nowrap;
  gap: 0.5em;
}

.chub-card-message-author {
  display: flex;
  align-items: center;
  gap: 0.75em;
}

.chub-card-message-avatar {
  width: 2em;
  height: 2em;
  border-radius: 50%;
  object-fit: contain;
}

.chub-card-role-char {
  background-color: var(--bg-secondary);
  border-radius: var(--radius-default);
  padding: 1em;
  margin-right: 2em;
}

.chub-card-role-user {
  background-color: var(--bg-tertiary);
  border-radius: var(--radius-default);
  padding: 1em;
  margin-left: 2em;
}

.chub-card-message-error {
  color: var(--fg-error);
}

.chub-card-no-results {
  place-items: center;
  font-size: 1.25em;
  text-align: center;
}

.chub-card-forks.chub-card-forks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1em;
}

.chub-card-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1em;
}

.chub-card-versions {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 0 1em;
}

.chub-card-version {
  display: contents;
}

.chub-card-token-counts {
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  font-size: 0.9em;
  color: var(--fg-secondary);
}

.chub-card-token-counts-summary,
.chub-card-token-counts-details {
  display: flex;
  flex-flow: row wrap;
  gap: 1em;
  justify-content: center;
}

.chub-card-stats {
  font-size: 0.9em;
  color: var(--fg-secondary);
  display: flex;
  flex-flow: row wrap;
  gap: 0.25em 1em;
  justify-content: center;
}

.chub-card-token-counts {
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  font-size: 0.9em;
  color: var(--fg-secondary);
}

.chub-card-token-counts-details {
  display: flex;
  flex-flow: row wrap;
  gap: 1em;
  justify-content: center;
}

.chub-card-metadata {
  display: flex;
  flex-flow: column nowrap;
  gap: 0.25em;
  align-items: center;
  font-size: 0.9em;
  color: var(--fg-secondary);
}

.chub-card-comments {
  display: flex;
  flex-flow: column-reverse nowrap;
  gap: 1em;
  padding: 0 1em;
}

:deep(.raw-text) {
  white-space: pre-wrap;
}

:deep(.chub-card-macro) {
  --hue: 180;
}

:deep(.chub-card-macro-char) {
  --hue: 330;
}

:deep(.chub-card-macro-user) {
  --hue: 240;
}
</style>
