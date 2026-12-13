<script setup lang="ts">
import {
  computed,
  provide,
  ref,
  toRaw,
  useId,
  watch,
  watchEffect,
} from "vue";
import {
  chubGetCard,
  CHUB_SORT_TYPES,
  CHUB_CARD_QUERY_TYPES,
  CHUB_SORT_NAMES,
  CHUB_SORT_NAME_TO_TYPE,
  chubGetCardsByQuery,
  type ChubCardFullPath,
  type ChubCardId,
  type ChubCardQuery,
  type ChubEncodedCursor,
} from "./chub";
import { useLocalStorage } from "@vueuse/core";
import ChubCardPreview from "./ChubCardPreview.vue";
import { narrowingIncludes, unwrapPossibleSingleton } from "../../lib/array";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/vue-query";
import { chubQueryOptions } from "./chubQuery";
import ChubCard from "./ChubCard.vue";
import ChubPageControls from "./ChubPageControls.vue";
import ModalDialog from "../../components/ModalDialog.vue";
import QueryState from "../../components/QueryState.vue";
import CopyButton from "../../components/CopyButton.vue";
import { chubProviderKey } from "./chubProvider";
import { pageTitle, TOOLS } from "../../lib/site";
import {
  computedSearchParameter,
  useComputedSearchParams,
} from "../../lib/composables/vueUse";

// TODO: local-only list of topics to hide (e.g. spammy topics like SillyTavern and TAVERN and V2 Alternate greetings)

const username = useLocalStorage("chub-placeholder-username", "User");
const apiKey = useLocalStorage("chub-api-key", "", { writeDefaults: false });
const avatarUrl = useLocalStorage(
  "chub-placeholder-avatar",
  "https://sillie.st/3c.png",
);
const blurNsfw = useLocalStorage("chub-blur-nsfw", true);
const showCustomCss = useLocalStorage("chub-show-custom-css", true);
const showWorkshopLink = useLocalStorage("chub-show-workshop-link", false, {
  writeDefaults: false,
});

const queryClient = useQueryClient();

watch(apiKey, () => {
  queryClient.invalidateQueries();
});

provide(chubProviderKey, {
  username,
  avatarUrl,
  blurNsfw,
  showCustomCss,
  showWorkshopLink,
});

const moreControlsId = useId();
const apiKeyControlsId = useId();

const DEFAULT_MIN_TOKENS = 200;
const DEFAULT_MAX_TOKENS = 100_000;

/** The number a changed number input holds, or `fallback` if it is empty or invalid. */
const changedNumber = (event: Event, fallback: number) => {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const {
  searchParams,
  params: {
    page,
    cursor,
    search,
    author,
    name_like: nameLike,
    query_type: queryType,
    sort,
    asc,
    max_days_ago: maxDaysAgo,
    min_tokens: minTokens,
    max_tokens: maxTokens,
    exclude_mine: excludeMine,
    include_forks: includeForks,
    require_custom_prompt: requireCustomPrompt,
    require_example_dialogues: requireExampleDialogues,
    require_images: requireImages,
    require_expressions: requireExpressions,
    require_lore: requireLore,
    require_lore_embedded: requireLoreEmbedded,
    require_lore_linked: requireLoreLinked,
    require_alternate_greetings: requireAlternateGreetings,
    nsfw_only: nsfwOnly,
    nsfw,
    nsfl,
    "topic[]": topics,
    "exclude_topic[]": excludedTopics,
  },
} = useComputedSearchParams(
  {
    page: {
      type: "number",
      defaultValue: 1,
      sanitize: (value) => {
        const page = Number(unwrapPossibleSingleton(value));
        return Number.isInteger(page) && page >= 1 ? page : 1;
      },
    },
    cursor: { type: "string", hideWhenDefault: false },
    search: { type: "string" },
    author: { type: "string" },
    name_like: { type: "string" },
    query_type: {
      type: "string",
      defaultValue: "search",
      sanitize: (value) =>
        narrowingIncludes(CHUB_CARD_QUERY_TYPES, value) ? value : "search",
    },
    sort: {
      type: "string",
      defaultValue: "created_at",
      sanitize: (value) =>
        narrowingIncludes(CHUB_SORT_TYPES, value) ? value : "created_at",
    },
    asc: { type: "boolean" },
    max_days_ago: { type: "number" },
    min_tokens: { type: "number", defaultValue: DEFAULT_MIN_TOKENS },
    max_tokens: { type: "number", defaultValue: DEFAULT_MAX_TOKENS },
    exclude_mine: { type: "boolean", defaultValue: true },
    include_forks: { type: "boolean", defaultValue: true },
    require_custom_prompt: { type: "boolean" },
    require_example_dialogues: { type: "boolean" },
    require_images: { type: "boolean" },
    require_expressions: { type: "boolean" },
    require_lore: { type: "boolean" },
    require_lore_embedded: { type: "boolean" },
    require_lore_linked: { type: "boolean" },
    require_alternate_greetings: { type: "boolean" },
    nsfw_only: { type: "boolean" },
    nsfw: { type: "boolean", hideWhenDefault: false },
    nsfl: { type: "boolean", hideWhenDefault: false },
    "topic[]": { type: "string[]" },
    "exclude_topic[]": { type: "string[]" },
  },
  undefined,
  { writeMode: "push" },
  {
    onSet: (param) => {
      if (param !== "page" && param !== "cursor") {
        if ("cursor" in searchParams) {
          cursor.value = "";
        } else {
          page.value = 1;
        }
      }
    },
  },
);

watchEffect(() => {
  if (!("workshop" in searchParams)) return;
  showWorkshopLink.value = searchParams.workshop === "true";
  delete searchParams.workshop;
});

const fullscreenCardId = computedSearchParameter({
  searchParams,
  name: "card_id",
  defaultValue: undefined,
  sanitize: (value) => {
    const possibleCardId = unwrapPossibleSingleton(value);
    return possibleCardId != null
      ? /^\d+$/.test(possibleCardId)
        ? (Number(possibleCardId) as ChubCardId)
        : (possibleCardId as ChubCardFullPath)
      : undefined;
  },
});

const isTimeline = computed({
  get() {
    return queryType.value === "timeline";
  },
  set(value) {
    queryType.value = value ? "timeline" : "search";
  },
});

const allowedParams = [
  "page",
  "cursor",
  "search",
  "username",
  "topics",
  "first",
  "namespace",
  "chub",
  "venus",
  "only_mine",
  "my_favorites",
  "min_tokens",
  "max_tokens",
  "min_tags",
  "min_ai_rating",
  "language",
  "asc",
  "recommended_verified",
  "require_custom_prompt",
  "require_example_dialogues",
  "require_images",
  "require_expressions",
  "require_lore",
  "require_lore_embedded",
  "require_lore_linked",
  "require_alternate_greetings",
  "inclusive_or",
  "excludetopics",
  "include_forks",
  "exclude_mine",
  "name_like",
  "nsfw",
  "nsfl",
  "nsfw_only",
  "max_days_ago",
  "min_users_chatted",
  "max_messages",
  "special_mode",
];
const params = computed(() => {
  const params: Record<string, unknown> = {};
  for (const key of Object.keys(searchParams)) {
    if (!allowedParams.includes(key)) continue;
    params[key] = searchParams[key];
  }
  return params;
});

const query = computed<ChubCardQuery>(() => {
  switch (queryType.value) {
    case "timeline":
      return {
        type: "timeline",
        params: { page: page.value, cursor: cursor.value },
      };
    case "search":
    default: {
      if (queryType.value !== "search") {
        console.warn(
          `Unexpected query type: ${queryType.value}. Defaulting to 'search'.`,
        );
      }
      const { cursor, page: _rawPage, ...rest } = params.value;
      return {
        type: "search",
        params: {
          sort: sort.value ?? "created_at",
          ...(topics.value.length > 0 && { topics: topics.value.join(",") }),
          ...(excludedTopics.value.length > 0 && {
            excludetopics: excludedTopics.value.join(","),
          }),
          ...(author.value && { username: author.value }),
          ...(includeForks.value && { include_forks: true }),
          ...(cursor ? { cursor: cursor as ChubEncodedCursor } : undefined),
          ...rest,
          ...(page.value > 1 && { page: page.value }),
        },
      };
    }
  }
});


const fullscreenCardQuery = useQuery({
  queryKey: ["chubGetCard", fullscreenCardId] as const,
  queryFn: ({ queryKey: [, id] }) =>
    id != null ? chubGetCard(id, { full: true }) : null,
});

const title = computed(() => {
  const cardName = fullscreenCardQuery.data.value?.name;
  if (fullscreenCardId.value != null && cardName) {
    return pageTitle(cardName, TOOLS.chubSearch.name);
  }
  if (query.value.type === "search") {
    const authorString = author.value ? ` by ${author.value}` : "";
    const topicsString = topics.value.length
      ? ` on ${topics.value.join(", ")}`
      : "";
    const searchString = search.value ? `"${search.value}" ` : "";
    return pageTitle(
      `${searchString}cards${authorString}${topicsString}`,
      TOOLS.chubSearch.name,
    );
  }
  return pageTitle("timeline", TOOLS.chubSearch.name);
});

watchEffect(() => {
  document.title = title.value;
});

const cardsQuery = useQuery(
  chubQueryOptions("chubGetCardsByQuery", [query], {
    placeholderData: keepPreviousData,
  }),
);

/** Continuous pages are reached through cursors (see `ChubPageControls`). */
const isContinuous = computed(() => "cursor" in searchParams);

const isFirstPage = computed(() =>
  isContinuous.value ? !cursor.value : page.value <= 1,
);

const hasNextPage = computed(() => {
  const data = cardsQuery.data.value;
  if (!data || data.nodes.length === 0) return false;
  return isContinuous.value ? Boolean(data.cursor) : true;
});

const goToFirstPage = () => {
  if (isContinuous.value) cursor.value = "";
  else page.value = 1;
};

const goToNextPage = () => {
  const nextCursor = cardsQuery.data.value?.cursor;
  if (!isContinuous.value) page.value += 1;
  else if (nextCursor) cursor.value = nextCursor;
};

/** Continuous mode starts where the current numbered page does. */
const toggleContinuous = async () => {
  if (isContinuous.value) {
    delete searchParams.cursor;
    return;
  }
  const startCursor = page.value > 1 ? await cursorForPage(page.value) : "";
  page.value = 1;
  cursor.value = startCursor;
};

/** The cursor at which numbered page `target` of the current query starts. */
const cursorForPage = async (target: number): Promise<string> => {
  const current = query.value;
  const previousPage: ChubCardQuery =
    current.type === "search"
      ? (() => {
          const { cursor: _cursor, ...params } = current.params;
          return { type: "search", params: { ...params, page: target - 1 } };
        })()
      : { type: "timeline", params: { page: target - 1 } };
  const results = await chubGetCardsByQuery(previousPage);
  if (!results.cursor || results.nodes.length === 0) {
    throw new Error(`there is no page ${target}`);
  }
  return results.cursor;
};

const goToPage = async (target: number) => {
  if (!isContinuous.value) {
    page.value = target;
    return;
  }
  cursor.value = target === 1 ? "" : await cursorForPage(target);
};

// For shadow nsfw detection
const withoutNsfwQuery = computed((): ChubCardQuery => {
  if (!nsfw.value && !nsfl.value) return query.value;
  if (query.value.type !== "search") return query.value;
  const firstCard = cardsQuery.data.value?.nodes[0];
  if (!firstCard) return query.value;
  const { page, ...params } = query.value.params;
  const needsCursor = page && page > 1;
  if (needsCursor && !("cursor" in params)) return query.value;
  return {
    type: "search",
    params: { ...params, nsfw: false, nsfl: nsfl.value },
  };
});

// For shadow nsfl detection
const withoutNsflQuery = computed((): ChubCardQuery => {
  if (!nsfl.value) return query.value;
  if (query.value.type !== "search") return query.value;
  const firstCard = cardsQuery.data.value?.nodes[0];
  if (!firstCard) return query.value;
  const { page, ...params } = query.value.params;
  const needsCursor = page && page > 1;
  if (needsCursor && !("cursor" in params)) return query.value;
  return {
    type: "search",
    params: { ...params, nsfw: nsfw.value, nsfl: false },
  };
});

const cardsQueryWithoutNsfw = useQuery(
  chubQueryOptions("chubGetCardsByQuery", [withoutNsfwQuery], {
    enabled: computed(
      () => toRaw(withoutNsfwQuery.value) !== toRaw(query.value),
    ),
  }),
);

const cardsQueryWithoutNsfl = useQuery(
  chubQueryOptions("chubGetCardsByQuery", [withoutNsflQuery], {
    enabled: computed(
      () =>
        withoutNsflQuery.value != null &&
        toRaw(withoutNsflQuery.value) !== toRaw(query.value),
    ),
  }),
);

const newTopic = ref("");

const addNewTopic = () => {
  const topic = newTopic.value.trim();
  if (topic === "") return;
  addTopic(newTopic.value);
  newTopic.value = "";
};

const addTopic = (topic: string) => {
  if (topics.value.includes(topic)) return;
  topics.value.push(topic);
  topics.value = [...topics.value];
};

const removeTopic = (topic: string) => {
  if (!topics.value.includes(topic)) return;
  const index = topics.value.indexOf(topic);
  if (index === -1) return;
  topics.value.splice(index, 1);
  topics.value = [...topics.value];
};

const newExcludedTopic = ref("");

const addNewExcludedTopic = () => {
  const topic = newExcludedTopic.value.trim();
  if (topic === "") return;
  addExcludedTopic(newExcludedTopic.value);
  newExcludedTopic.value = "";
};

const addExcludedTopic = (topic: string) => {
  if (excludedTopics.value.includes(topic)) return;
  excludedTopics.value.push(topic);
  excludedTopics.value = [...excludedTopics.value];
};

const removeExcludedTopic = (topic: string) => {
  if (!excludedTopics.value.includes(topic)) return;
  const index = excludedTopics.value.indexOf(topic);
  if (index === -1) return;
  excludedTopics.value.splice(index, 1);
  excludedTopics.value = [...excludedTopics.value];
};

const CHUB_KEY_SNIPPET = `navigator.clipboard.writeText(localStorage.getItem('URQL_TOKEN'))`;
</script>

<template>
  <div class="Chub">
    <div class="chub-content">
      <label class="chub-search">
        Search
        <input
          type="text"
          placeholder="Search cards..."
          class="chub-search-input"
          :value="search"
          @change="
            // @ts-expect-error event targets are not well typed in vue
            search = $event.target.value.trim()
          "
        />
      </label>
      <ChubPageControls
        :continuous="isContinuous"
        :page="page"
        :is-first-page="isFirstPage"
        :has-next-page="hasNextPage"
        :go-to-page="goToPage"
        @first="goToFirstPage"
        @previous="page -= 1"
        @next="goToNextPage"
        :toggle-mode="toggleContinuous"
      />
      <div class="chub-more-controls-container">
        <button
          class="chub-show-more-controls"
          :popovertarget="moreControlsId"
        >
          <span aria-hidden="true">⚙</span> More controls
        </button>
        <div :id="moreControlsId" class="chub-more-controls" popover>
          <div class="chub-controls">
            <label>
              Username (for chat placeholders)
              <input
                v-model="username"
                type="text"
                placeholder="Username"
                class="chub-username-input"
              />
            </label>
            <label>
              Avatar (for chat placeholders)
              <input
                v-model="avatarUrl"
                type="text"
                placeholder="Avatar URL"
                class="chub-avatar-input"
              />
            </label>
          </div>
          <div class="chub-controls">
            <label>
              Author
              <input
                type="text"
                placeholder="Author username"
                class="chub-author-input"
                :value="author"
                @change="
                  // @ts-expect-error event targets are not well typed in vue
                  author = $event.target.value.trim()
                "
              />
            </label>
            <label>
              Name
              <input
                type="text"
                placeholder="Character name"
                class="chub-name-input"
                :value="nameLike"
                @change="
                  // @ts-expect-error event targets are not well typed in vue
                  nameLike = $event.target.value.trim()
                "
              />
            </label>
            <label>
              Max days ago
              <input
                :value="maxDaysAgo || undefined"
                @change="maxDaysAgo = changedNumber($event, 0)"
                type="number"
                min="0"
                placeholder="Maximum days ago"
                class="chub-max-days-ago-input"
              />
            </label>
            <label>
              Min tokens
              <input
                :value="minTokens"
                @change="minTokens = changedNumber($event, DEFAULT_MIN_TOKENS)"
                type="number"
                min="0"
                placeholder="Minimum tokens"
                class="chub-min-tokens-input"
              />
            </label>
            <label>
              Max tokens
              <input
                :value="maxTokens"
                @change="maxTokens = changedNumber($event, DEFAULT_MAX_TOKENS)"
                type="number"
                min="0"
                placeholder="Maximum tokens"
                class="chub-max-tokens-input"
              />
            </label>
          </div>
          <div class="chub-checkboxes">
            <label>
              <input type="checkbox" v-model="excludeMine" />
              <span>Exclude my cards</span>
            </label>
            <label>
              <input type="checkbox" v-model="includeForks" />
              <span>Include forks</span>
            </label>
            <label v-if="'nsfw' in searchParams || 'nsfl' in searchParams">
              <input type="checkbox" v-model="nsfw" />
              <span>Show NSFW</span>
            </label>
            <label v-if="'nsfl' in searchParams">
              <input type="checkbox" v-model="nsfl" />
              <span>Show NSFL</span>
            </label>
            <label v-if="'nsfw' in searchParams || 'nsfl' in searchParams">
              <input type="checkbox" v-model="nsfwOnly" />
              <span>NSFW only</span>
            </label>
            <label v-if="'nsfw' in searchParams || 'nsfl' in searchParams">
              <input type="checkbox" v-model="blurNsfw" />
              <span>Blur NSFW</span>
            </label>
            <label>
              <input type="checkbox" v-model="showCustomCss" />
              <span>Show custom CSS</span>
            </label>
          </div>
          <div class="chub-require-checkboxes">
            <label>
              <input type="checkbox" v-model="requireCustomPrompt" />
              Require custom prompt
            </label>
            <label>
              <input type="checkbox" v-model="requireExampleDialogues" />
              Require example dialogues
            </label>
            <label>
              <input type="checkbox" v-model="requireImages" />
              Require images
            </label>
            <label>
              <input type="checkbox" v-model="requireExpressions" />
              Require expressions
            </label>
            <label>
              <input type="checkbox" v-model="requireLore" />
              Require lore
            </label>
            <label>
              <input type="checkbox" v-model="requireLoreEmbedded" />
              Require embedded lorebook
            </label>
            <label>
              <input type="checkbox" v-model="requireLoreLinked" />
              Require linked lorebook(s)
            </label>
            <label>
              <input type="checkbox" v-model="requireAlternateGreetings" />
              Require alternate greetings
            </label>
          </div>
        </div>
        <button
          class="chub-show-api-key-controls"
          :popovertarget="apiKeyControlsId"
        >
          <span aria-hidden="true">🔑️</span> API key
        </button>
        <div :id="apiKeyControlsId" class="chub-api-key-controls" popover>
          API Key (⚠️ this is stored in local storage and sent to the API on
          every request)
          <p>This is required to view NSFL content.</p>
          <p>Risks:</p>
          <ul>
            <li>
              ⚠️ Your API key could be exposed if someone gains access to your
              local storage.
            </li>
            <li>
              ⚠️ If you share your API key with someone else or post it online,
              they could use it to access your Chub account, data, and LLM
              subscription. This could lead to an account ban due to multiple
              people using the same key, or loss of data.
            </li>
            <li>
              ⚠️ This site could potentially be compromised, letting attackers
              change the code to steal your API key when you enter it or use the
              site with it stored (although the same applies to chub.ai itself).
            </li>
          </ul>
          To get your API key:
          <ol>
            <li>
              Go to <a href="https://chub.ai/">chub.ai</a> and log in to your
              account.
            </li>
            <li>
              Open the developer console in your browser (usually F12 or
              Ctrl+Shift+I or right-click -> Inspect) and go to the Console tab.
            </li>
            <li>
              Paste the following code and press Enter:
              <pre>
                  <code>{{ CHUB_KEY_SNIPPET }}</code>
                </pre
              >
              <CopyButton :text="CHUB_KEY_SNIPPET" />
              This will copy the code to your clipboard. Then paste it at
              <a href="https://chub.ai/">chub.ai</a> to get your API key, which
              is a long string of letters and numbers.
            </li>
          </ol>
          <input
            v-model="apiKey"
            type="text"
            placeholder="API Key"
            aria-label="Chub API key"
            class="chub-api-key-input"
          />
        </div>
      </div>
      <div class="chub-sort-by">
        <label>
          <input type="checkbox" v-model="asc" />
          Sort ascending
        </label>
        <label>
          <input
            class="invisible-radio"
            type="radio"
            name="chub-sort-type"
            value="timeline"
            :checked="isTimeline"
            @change="isTimeline = true"
          />
          Timeline
        </label>
        <label v-for="sortName in CHUB_SORT_NAMES.slice(1)" :key="sortName">
          <input
            class="invisible-radio"
            type="radio"
            name="chub-sort-type"
            :value="CHUB_SORT_NAME_TO_TYPE[sortName]"
            :checked="sort === CHUB_SORT_NAME_TO_TYPE[sortName]"
            @change="
              ((isTimeline = false), (sort = CHUB_SORT_NAME_TO_TYPE[sortName]))
            "
          />
          {{ sortName }}
        </label>
      </div>
      <div class="chub-topics">
        <span>Tags</span>
        <div v-for="topic in topics" class="chub-topic">
          <span>
            {{ topic }}
          </span>
          <button
            :aria-label="`Remove tag ${topic}`"
            title="Remove"
            @click="removeTopic(topic)"
          >
            &times;
          </button>
        </div>
        <div class="chub-add-topic">
          <input
            v-model="newTopic"
            @keyup.enter="addNewTopic"
            placeholder="Add tag"
            aria-label="Tag to add"
            :size="1"
            class="chub-topic-input"
          />
          <button aria-label="Add tag" title="Add tag" @click="addNewTopic">
            +
          </button>
        </div>
      </div>
      <div class="chub-excluded-topics">
        <span>Tags to exclude</span>
        <div v-for="topic in excludedTopics" class="chub-topic">
          <span>
            {{ topic }}
          </span>
          <button
            :aria-label="`Stop excluding tag ${topic}`"
            title="Remove"
            @click="removeExcludedTopic(topic)"
          >
            &times;
          </button>
        </div>
        <div class="chub-add-excluded-topic">
          <input
            v-model="newExcludedTopic"
            @keyup.enter="addNewExcludedTopic"
            placeholder="Add tag"
            aria-label="Tag to exclude"
            :size="1"
            class="chub-topic-input"
          />
          <button
            aria-label="Exclude tag"
            title="Exclude tag"
            @click="addNewExcludedTopic"
          >
            +
          </button>
        </div>
      </div>
      <QueryState
        v-slot="{ data: cards }"
        :query="cardsQuery"
      >
        <div v-if="cards.nodes.length === 0" class="chub-no-results">
          <span>No cards found! Try using different search filters.</span>
        </div>
        <div v-else class="chub-cards">
          <ChubCardPreview
            v-for="card in cards.nodes"
            :key="card.id"
            :card="card"
            :isHiddenInNsfw="
              cardsQueryWithoutNsfw.data.value?.nodes.every(
                (c) => c.id !== card.id,
              ) ?? false
            "
            :isHiddenInNsfl="
              cardsQueryWithoutNsfl.data.value?.nodes.every(
                (c) => c.id !== card.id,
              ) ?? false
            "
            @openInFullscreen="fullscreenCardId = $event"
            @addTopic="addTopic"
            @searchByAuthor="author = $event"
          />
        </div>
      </QueryState>
    </div>
    <ChubPageControls
      :continuous="isContinuous"
      :page="page"
      :is-first-page="isFirstPage"
      :has-next-page="hasNextPage"
      :go-to-page="goToPage"
      @first="goToFirstPage"
      @previous="page -= 1"
      @next="goToNextPage"
      :toggle-mode="toggleContinuous"
    />
  </div>
  <ModalDialog
    v-if="fullscreenCardId != null"
    class="chub-card-dialog"
    :label="fullscreenCardQuery.data.value?.name ?? 'Card'"
    :close-button="!fullscreenCardQuery.data.value"
    @close="fullscreenCardId = undefined"
  >
    <QueryState
      v-slot="{ data: card }"
      class="chub-card-dialog-state"
      :query="fullscreenCardQuery"
    >
      <ChubCard
        v-if="card"
        :key="card.id"
        :card="card"
        @close="fullscreenCardId = undefined"
        @openInFullscreen="fullscreenCardId = $event"
        @searchByAuthor="((fullscreenCardId = undefined), (author = $event))"
        @addTopic="(addTopic($event), (fullscreenCardId = undefined))"
      />
    </QueryState>
  </ModalDialog>
</template>

<style scoped>
.Chub {
  display: flex;
  flex-flow: column nowrap;
  flex: 1 0 auto;
}

.chub-card-dialog {
  width: 100vw;
  height: 100vh;
  background-color: var(--bg-primary);
}

/* Covers the dialog's box so that clicks on it don't close the dialog. */
.chub-card-dialog-state {
  height: 100%;
  display: flex;
  flex-flow: column;
  justify-content: center;
}

.chub-card-dialog-state > :deep(.query-state-data) {
  height: 100%;
}

.chub-content {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  overflow: auto;
}

.chub-no-results {
  display: grid;
  place-items: center;
  font-size: 1.25em;
  text-align: center;
  flex: 1 0 auto;
}

.chub-controls {
  display: flex;
  gap: 0.5em;
  flex-flow: row wrap;
}

:is(.chub-topics, .chub-excluded-topics) > span {
  font-weight: bold;
}

:is(.chub-topics, .chub-excluded-topics) {
  display: flex;
  flex-flow: row wrap;
  align-items: center;
  gap: 0.5em;
}

:is(.chub-add-topic, .chub-add-excluded-topic) {
  display: flex;
  align-items: center;
  gap: 0.25em;
}

.chub-author {
  display: flex;
  flex-direction: row nowrap;
  gap: 0.5em;

  > input {
    width: 16ch;
  }
}

.chub-topic {
  display: flex;
  align-items: center;
  gap: 0.5em;
  background-color: var(--bg-secondary);
  padding: 0.2em 0.5em;
  border-radius: 4px;
}

.chub-topic-input {
  width: 16ch;
}

.chub-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1em;
}

.chub-checkboxes,
.chub-require-checkboxes {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;

  > label {
    display: flex;
    align-items: center;
    gap: 0.25em;
  }
}

.chub-sort-by {
  display: flex;
  flex-flow: row wrap;
  gap: 0.25em;
}

.chub-sort-by label {
  cursor: pointer;
  padding: 0.25em;
  border-radius: 4px;
}

.chub-sort-by label:has(> :checked) {
  font-weight: bold;
  background: var(--bg-tertiary);
}

.chub-search {
  width: 100%;
  display: flex;
  gap: 0.5em;

  > .chub-search-input {
    flex: 1 0 auto;
  }
}

.chub-show-more-controls,
.chub-show-api-key-controls {
  align-self: flex-start;
}

.chub-more-controls,
.chub-api-key-controls {
  flex-flow: column;
  padding: 1em;
  background: var(--bg-secondary-opaque);
  border-radius: 0.5em;
}

.chub-more-controls:popover-open,
.chub-api-key-controls:popover-open {
  display: flex;
}
</style>
