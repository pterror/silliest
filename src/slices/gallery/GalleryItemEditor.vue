<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";
import {
  isoToLocalInput,
  localInputToIso,
  newEmptyGalleryItem,
  previewMedia,
  tagsFromText,
  tagsToText,
} from "./format";
import type { GalleryItem } from "./types";

const props = defineProps<{ modelValue: GalleryItem }>();
const emit = defineEmits<{ "update:modelValue": [value: GalleryItem] }>();

const item = ref(newEmptyGalleryItem());

const media = computed(() => previewMedia(item.value));

const inputValue = (event: Event) => (event.target as HTMLInputElement).value;

const onTagsChange = (event: Event) => {
  const tags = tagsFromText(inputValue(event));
  item.value.tags = tags.length ? tags : undefined;
};

const onDateChange = (event: Event) => {
  item.value.date = localInputToIso(inputValue(event));
};

watchEffect(() => {
  item.value = props.modelValue;
});

watchEffect(() => {
  emit("update:modelValue", item.value);
});
</script>

<template>
  <div class="GalleryItemEditor">
    <div class="metadata-editor boxed">
      <label>
        <span>Title</span>
        <input type="text" name="title" v-model="item.title" />
      </label>
      <label>
        <span>Subtitle</span>
        <input type="text" name="subtitle" v-model="item.subtitle" />
      </label>
      <label>
        <span>Type</span>
        <select name="type" v-model="item.type">
          <option :value="undefined">Image</option>
          <option value="video">Video</option>
          <option value="audio">Audio</option>
        </select>
      </label>
      <label>
        <span>URL</span>
        <input type="url" name="url" v-model="item.url" />
      </label>
      <label>
        <span>Thumbnail URL</span>
        <input type="url" name="thumbnail-url" v-model="item.thumbnailUrl" />
      </label>
      <label>
        <span>Image description (alt text)</span>
        <input type="text" name="alt" v-model="item.alt" />
      </label>
      <label>
        <span>Author name</span>
        <input type="text" name="author-name" v-model="item.authorName" />
      </label>
      <label>
        <span>Author image URL</span>
        <input type="url" name="author-image" v-model="item.authorImage" />
      </label>
      <label>
        <span>Author URL</span>
        <input type="url" name="author-url" v-model="item.authorUrl" />
      </label>
      <label>
        <span>Link</span>
        <input type="url" name="link" v-model="item.link" />
      </label>
      <label>
        <span>Tags (comma-separated)</span>
        <input
          type="text"
          name="tags"
          :value="tagsToText(item.tags)"
          @change="onTagsChange"
        />
      </label>
      <label>
        <span>Date</span>
        <input
          type="datetime-local"
          name="date"
          step="1"
          :value="isoToLocalInput(item.date)"
          @change="onDateChange"
        />
      </label>
      <label>
        <span>Description</span>
        <textarea
          name="description"
          v-model="<string | null>(item.description)"
        ></textarea>
      </label>
    </div>
    <img
      v-if="item.authorImage"
      :src="item.authorImage"
      class="author-avatar"
      alt="Author image preview"
    />
    <img
      v-if="media.still"
      :src="media.still"
      class="media"
      :alt="item.alt || 'Image preview'"
    />
    <video
      v-if="media.player?.type === 'video'"
      :src="media.player.src"
      :poster="media.player.poster"
      class="media"
      controls
      preload="metadata"
    ></video>
    <audio
      v-else-if="media.player?.type === 'audio'"
      :src="media.player.src"
      class="media"
      controls
      preload="metadata"
    ></audio>
  </div>
</template>

<style scoped>
.metadata-editor {
  display: grid;
  place-self: center;
  place-items: flex-start;
  grid-template-columns: repeat(2, auto);
  gap: 1em;

  label {
    display: contents;
  }
}

.author-avatar {
  width: 4em;
  height: 4em;
  border-radius: 50%;
  object-fit: cover;
  place-self: center;
}

.media {
  place-self: center;
  max-width: 100%;
}

textarea {
  width: min(calc(100vw - 4em), 64ch);
  height: 6lh;
}

@media screen and (max-width: 640px) {
  .metadata-editor {
    grid-template-columns: repeat(1, auto);
  }
}
</style>
