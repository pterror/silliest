<script setup lang="ts">
import { computed } from "vue";
import type { NovelaiMetadata } from "./novelai";
import InfoTabShell from "./InfoTabShell.vue";

const props = defineProps<{
  fileName: string;
  metadata: NovelaiMetadata;
  imageUrl: string | undefined;
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

const parameters = computed(() => props.metadata.parameters);

const positivePrompt = computed(
  () =>
    parameters.value.v4_prompt?.caption?.base_caption ??
    parameters.value.prompt,
);

const negativePrompt = computed(
  () =>
    parameters.value.v4_negative_prompt?.caption?.base_caption ??
    parameters.value.uc,
);

/** Positive and negative character captions are paired by index. */
const characters = computed(() => {
  const positives = parameters.value.v4_prompt?.caption?.char_captions ?? [];
  const negatives =
    parameters.value.v4_negative_prompt?.caption?.char_captions ?? [];
  return positives.map((positive, i) => ({
    positive: positive.char_caption,
    negative: negatives[i]?.char_caption ?? "",
    center: positive.centers?.[0],
  }));
});

/**
 * Outer fields left out of the settings table: shown elsewhere in the tab
 * (Comment, Description, Source) or the same for every NovelAI image.
 */
const FIELDS_NOT_IN_SETTINGS = new Set([
  "Comment",
  "Description",
  "Source",
  "Software",
  "Title",
]);

const settings = computed(() => {
  const p = parameters.value;
  const rows: [string, unknown][] = [
    ["Model", props.metadata.fields.Source],
    ["Seed", p.seed],
    ["Steps", p.steps],
    ["Guidance", p.scale],
    ["Guidance rescale", p.cfg_rescale],
    ["Sampler", p.sampler],
    ["Noise schedule", p.noise_schedule],
    [
      "Size",
      p.width !== undefined && p.height !== undefined
        ? `${p.width}×${p.height}`
        : undefined,
    ],
    ...Object.entries(props.metadata.fields).filter(
      ([name]) => !FIELDS_NOT_IN_SETTINGS.has(name),
    ),
  ];
  return rows.filter(
    (row): row is [string, string | number | boolean] =>
      row[1] !== undefined && row[1] !== null,
  );
});

const rawJson = computed(() =>
  JSON.stringify(
    { ...props.metadata.fields, Comment: props.metadata.parameters },
    null,
    2,
  ),
);

const copy = (text: string) => {
  navigator.clipboard.writeText(text);
};
</script>

<template>
  <InfoTabShell
    :file-name="fileName"
    :image-url="imageUrl"
    :default-checked="defaultChecked"
    @close="emit('close')"
  >
    <h3>Metadata</h3>
    <div class="tab-container">
      <label class="tab-title">
        <input
          type="radio"
          class="invisible-radio"
          :name="`metadata-tab-${imageUrl}`"
          value="info"
          checked
        />
        Info
      </label>
      <div class="tab-contents">
        <h3>Positive Prompt</h3>
        <template v-if="positivePrompt">
          <div class="buttons">
            <button @click="copy(positivePrompt)">Copy</button>
          </div>
          <p class="text">{{ positivePrompt }}</p>
        </template>
        <span v-else>No positive prompt found.</span>
        <h3>Negative Prompt</h3>
        <template v-if="negativePrompt">
          <div class="buttons">
            <button @click="copy(negativePrompt)">Copy</button>
          </div>
          <p class="text">{{ negativePrompt }}</p>
        </template>
        <span v-else>No negative prompt found.</span>
        <template v-for="(character, i) in characters" :key="i">
          <h3>
            Character {{ i + 1 }}
            <small v-if="character.center">
              (x {{ character.center.x }}, y {{ character.center.y }})
            </small>
          </h3>
          <div class="buttons">
            <button @click="copy(character.positive)">Copy</button>
          </div>
          <p class="text">{{ character.positive }}</p>
          <template v-if="character.negative">
            <h4>Negative</h4>
            <div class="buttons">
              <button @click="copy(character.negative)">Copy</button>
            </div>
            <p class="text">{{ character.negative }}</p>
          </template>
        </template>
        <h3>Settings</h3>
        <table>
          <tr v-for="[name, value] in settings" :key="name">
            <th>{{ name }}</th>
            <td>{{ value }}</td>
          </tr>
        </table>
      </div>
      <label class="tab-title">
        <input
          type="radio"
          class="invisible-radio"
          :name="`metadata-tab-${imageUrl}`"
          value="raw"
        />
        Raw
      </label>
      <div class="tab-contents">
        <div class="buttons">
          <button @click="copy(rawJson)">Copy</button>
        </div>
        <pre>{{ rawJson }}</pre>
      </div>
    </div>
  </InfoTabShell>
</template>

<style scoped>
.text,
pre {
  white-space: pre-wrap;
  word-break: break-word;
}

th {
  text-align: start;
  padding-inline-end: 1em;
  font-weight: normal;
  opacity: 0.7;
}
</style>
