<script setup lang="ts">
import { encode, type DecodedPng } from "fast-png";
import { diffWordsWithSpace } from "diff";
import type { TavernCard } from "./types";
import {
  computed,
  onMounted,
  onUnmounted,
  ref,
  toRaw,
  useId,
  useTemplateRef,
} from "vue";
import {
  ALL_LINE_PROCESSORS,
  LINE_PROCESSOR_INFO,
  desloppify,
} from "./desloppify";
import {
  cardDescription,
  cardName,
  type DesloppifyEdits,
} from "./desloppifyEdits";
import { unsafeEntries } from "../../lib/object";
import { showUndoNotice } from "../../lib/undoNotice";
import TabTitle from "../../components/TabTitle.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import { vEnlargeImages } from "../../lib/enlargeImages";

const props = defineProps<{
  readonly file: File;
  readonly png: DecodedPng;
  readonly card: TavernCard;
  /** Owned by the parent and edited in place, so it survives this tab. */
  readonly edits: DesloppifyEdits;
  readonly defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
  downloaded: [];
}>();

const title = computed(() =>
  props.file.name.replace(
    /^main_?|(?:-[0-9a-f]+)?_?(?:desloppified)?_?(?:spec_v2)?[.]png$/gi,
    "",
  ),
);

const newTag = ref("");
const processorListId = useId();
const fullscreenPreviewVisible = ref(false);

const trimmedNewTag = computed(() => newTag.value.trim());
const duplicateTag = computed(() =>
  props.edits.tags.find(
    (tag) =>
      tag.localeCompare(trimmedNewTag.value, undefined, {
        sensitivity: "base",
      }) === 0,
  ),
);
const cannotSubmitTag = computed(
  () => !trimmedNewTag.value || duplicateTag.value !== undefined,
);
const addTag = () => {
  if (cannotSubmitTag.value) return;
  props.edits.tags.push(trimmedNewTag.value);
  newTag.value = "";
};

const imageUrl = ref<string | undefined>(undefined);

onMounted(() => {
  imageUrl.value = URL.createObjectURL(props.file);
});

onUnmounted(() => {
  if (!imageUrl.value) return;
  URL.revokeObjectURL(imageUrl.value);
});

const chubUrl = computed(() => {
  if (!("data" in props.card)) return;
  const path =
    props.card.data.extensions.chub?.full_path ??
    props.card.data.extensions.chub?.id;
  if (path == null) return;
  return `https://chub.ai/characters/${path}`;
});

const currentDescription = computed(() => cardDescription(props.card));

const newDescription = computed(() =>
  desloppify(currentDescription.value, {
    name: cardName(props.card),
    lineProcessors: unsafeEntries(props.edits.lineProcessors).flatMap(
      ([k, v]) => (v ? [k] : []),
    ),
  }),
);

const outputDescription = computed(
  () => props.edits.editedDescription ?? newDescription.value,
);

const editsOutdated = computed(
  () =>
    props.edits.editedDescription !== undefined &&
    props.edits.editedDescription !== newDescription.value,
);

const discardEdits = () => {
  const discarded = props.edits.editedDescription;
  if (discarded === undefined) return;
  props.edits.editedDescription = undefined;
  showUndoNotice({
    message: "Discarded your edits to the processed description",
    undo: () => {
      props.edits.editedDescription = discarded;
    },
  });
};

const changes = computed(() =>
  diffWordsWithSpace(currentDescription.value, outputDescription.value),
);

const editor = useTemplateRef<HTMLTextAreaElement>("editor");
const editorBackdrop = useTemplateRef<HTMLDivElement>("editorBackdrop");

/** Keeps the highlights behind the textarea lined up with its text. */
const syncBackdropScroll = () => {
  if (!editor.value || !editorBackdrop.value) return;
  editorBackdrop.value.scrollTop = editor.value.scrollTop;
  editorBackdrop.value.scrollLeft = editor.value.scrollLeft;
};

const onEditorInput = (event: Event) => {
  props.edits.editedDescription = (event.target as HTMLTextAreaElement).value;
  syncBackdropScroll();
};

const openInNewTab = (url: string) => {
  window.open(url, "_blank");
};

const download = () => {
  const newPngValue = structuredClone(toRaw(props.png));
  const newMetadata = structuredClone(toRaw(props.card));
  const description = outputDescription.value;
  const { name, tags } = props.edits;
  if ("data" in newMetadata) {
    newMetadata.data.tags = [...tags];
    newMetadata.data.name = name;
  } else {
    newMetadata.name = name;
  }
  if (description !== undefined) {
    if ("data" in newMetadata) {
      newMetadata.data.description = description;
    } else {
      newMetadata.description = description;
    }
  }
  if ("data" in newMetadata) {
    const characterBook = newMetadata.data.character_book;
    if (characterBook) {
      for (const entry of characterBook.entries) {
        // SillyTavern <-> chub.ai interoperability
        if ("comment" in entry && !("name" in entry)) {
          entry.name = entry.comment;
        } else if ("name" in entry && !("comment" in entry)) {
          entry.comment = entry.name;
        }
      }
    }
  }
  newPngValue.text["chara"] = btoa(
    String.fromCharCode(
      ...new TextEncoder().encode(JSON.stringify(newMetadata)),
    ),
  );
  const newBuffer = encode(newPngValue) as Uint8Array<ArrayBuffer>;
  const url = URL.createObjectURL(new Blob([newBuffer]));
  const link = document.createElement("a");
  link.href = url;
  link.download = props.file.name.replace(
    /_?(?:desloppified)?(_?spec_v2)?(?: ?[(][\d\s]*[)])?[.]png/,
    "_desloppified$&",
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  emit("downloaded");
};
</script>

<template>
  <TabTitle
    :label="title"
    :selected="defaultChecked"
    closable
    @close="emit('close')"
  />
  <div class="tab-contents">
    <img
      v-if="imageUrl"
      v-enlarge-images="() => (fullscreenPreviewVisible = true)"
      class="image"
      :src="imageUrl"
      :alt="title"
    />
    <input
      v-model="edits.name"
      class="name-input"
      type="text"
      placeholder="Name"
      aria-label="Name"
    />
    <div class="buttons">
      <button @click.stop="download">Download Fixed Card</button>
      <button v-if="chubUrl != null" @click.stop="openInNewTab(chubUrl)">
        Open in Chub
      </button>
    </div>
    <div>
      <button :popovertarget="processorListId">
        <span aria-hidden="true">⚙</span> Processors
      </button>
      <div :id="processorListId" class="processors" popover>
        <label
          v-for="processor in ALL_LINE_PROCESSORS"
          :key="processor"
          class="processor"
        >
          <input
            v-model="edits.lineProcessors[processor]"
            type="checkbox"
          />
          <span>
            <span class="processor-label">
              {{ LINE_PROCESSOR_INFO[processor].label }}
            </span>
            <span class="processor-description">
              {{ LINE_PROCESSOR_INFO[processor].description }}
            </span>
          </span>
        </label>
      </div>
    </div>
    <div>
      <span>Tags</span>
      <div class="buttons tags-buttons">
        <div v-for="(tag, i) in edits.tags" :key="i">
          {{ tag }}
          <button
            :aria-label="`Remove tag ${tag}`"
            title="Remove"
            @click="edits.tags.splice(i, 1)"
          >
            &times;
          </button>
        </div>
        <form @submit.prevent="addTag">
          <input
            v-model="newTag"
            class="new-tag-input"
            type="text"
            size="1"
            placeholder="Add new tag..."
            aria-label="New tag"
          />
          <button type="submit" :disabled="cannotSubmitTag">+</button>
        </form>
        <span v-if="duplicateTag !== undefined" class="error-message">
          "{{ duplicateTag }}" is already a tag.
        </span>
      </div>
    </div>
    <div class="diff-view">
      <div class="diff-column">
        <span class="diff-heading">
          Current
          <span class="diff-legend diff-removed">removed text</span>
        </span>
        <div class="diff-text boxed">
          <template v-for="(change, i) in changes" :key="i">
            <del v-if="change.removed" class="diff-removed">{{
              change.value
            }}</del>
            <template v-else-if="!change.added">{{ change.value }}</template>
          </template>
        </div>
      </div>
      <div class="diff-column">
        <span class="diff-heading">
          Processed
          <span class="diff-legend diff-added">added text</span>
          (edits are saved on download)
          <button
            v-if="edits.editedDescription !== undefined"
            :title="
              editsOutdated
                ? 'Your edits replace the processed text. Discard them to see the current processor output.'
                : 'Discard your edits'
            "
            @click="discardEdits"
          >
            Discard edits
          </button>
        </span>
        <div class="editor">
          <div
            ref="editorBackdrop"
            class="editor-backdrop diff-text boxed"
            aria-hidden="true"
          >
            <template v-for="(change, i) in changes" :key="i">
              <mark v-if="change.added" class="diff-added">{{
                change.value
              }}</mark>
              <template v-else-if="!change.removed">{{
                change.value
              }}</template>
            </template>
            <br />
          </div>
          <textarea
            ref="editor"
            class="editor-input diff-text boxed"
            aria-label="Processed description"
            :value="outputDescription"
            @input="onEditorInput"
            @scroll="syncBackdropScroll"
          />
        </div>
      </div>
    </div>
  </div>
  <ImagePreview
    v-if="fullscreenPreviewVisible && imageUrl"
    :src="imageUrl"
    :alt="title"
    @close="fullscreenPreviewVisible = false"
  />
</template>

<style scoped>
.name-input {
  font-size: 1.25em;
  align-self: center;
}

.diff-view {
  --bg-diff-added: light-dark(#7fd99a99, #2e8b4a99);
  --bg-diff-removed: light-dark(#f2959599, #a8383899);
  display: grid;
  gap: 1em;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 30em), 1fr));
}

.diff-column {
  display: flex;
  flex-flow: column;
  gap: 0.5em;
}

.diff-heading {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5em;
  align-items: center;
}

.diff-legend {
  padding: 0 0.25em;
  border-radius: var(--radius-small);
  font-size: 0.9em;
}

.diff-text {
  box-sizing: border-box;
  margin: 0;
  font: inherit;
  line-height: 1.4;
  white-space: pre-wrap;
  overflow-wrap: break-word;
}

.diff-added {
  color: inherit;
  background-color: var(--bg-diff-added);
}

.diff-removed {
  background-color: var(--bg-diff-removed);
}

.editor {
  position: relative;
  flex: 1 0 auto;
  display: flex;
}

/* The backdrop and the textarea lay out the same text identically; both reserve scrollbar space so they wrap alike. */
.editor-backdrop,
.editor-input {
  scrollbar-gutter: stable;
}

.editor-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-color: transparent;
  color: transparent;
  pointer-events: none;
}

.editor-backdrop .diff-added {
  color: transparent;
}

.editor-input {
  position: relative;
  width: 100%;
  min-height: 20em;
  color: inherit;
  background: transparent;
  resize: vertical;
}

.processors {
  flex-flow: column;
  gap: 0.5em;
  max-width: min(40em, calc(100vw - 2em));
  max-height: 70vh;
  overflow: auto;
  padding: 1em;
  background: var(--bg-secondary-opaque);
  border-radius: 0.5em;
}

.processors:popover-open {
  display: flex;
}

.processor {
  display: flex;
  gap: 0.5em;
  align-items: baseline;
}

.processor-label {
  display: block;
}

.processor-description {
  display: block;
  font-size: 0.85em;
  color: var(--fg-secondary);
}

.tags-buttons > :not(.error-message) {
  background-color: var(--bg-secondary);
  padding: 0.25em;
  border-radius: 0.25em;
  display: flex;
  gap: 0.25em;
}

.image {
  height: 256px;
  margin: 0 auto;
  border-radius: 0.25em;
}

.new-tag-input {
  width: 12em;
}
</style>
