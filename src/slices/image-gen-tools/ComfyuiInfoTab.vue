<script setup lang="ts">
import { computed, provide, useId } from "vue";
import {
  extractIpAdapterName,
  extractModelName,
  extractPromptContent,
  comfyuiAnchorPrefixKey,
  type ComfyuiMetadata,
} from "./comfyui";
import ComfyuiPromptNode from "./ComfyuiPromptNode.vue";
import ComfyuiWorkflowNode from "./ComfyuiWorkflowNode.vue";
import ComfyuiGraph from "./ComfyuiGraph.vue";
import { hashString } from "../../lib/hash";
import InfoTabShell from "./InfoTabShell.vue";
import TabGroup from "../../components/TabGroup.vue";
import TabTitle from "../../components/TabTitle.vue";

const props = defineProps<{
  fileName: string;
  metadata: ComfyuiMetadata;
  imageUrl: string | undefined;
  defaultChecked: boolean;
}>();
const emit = defineEmits<{
  close: [];
}>();

provide(comfyuiAnchorPrefixKey, `comfyui-${useId()}`);

const model = computed(() =>
  extractModelName(
    props.metadata.nodes,
    props.metadata.links,
    props.metadata.prompt,
  ),
);

const ipadapter = computed(() =>
  extractIpAdapterName(
    props.metadata.nodes,
    props.metadata.links,
    props.metadata.prompt,
  ),
);

const positivePrompt = computed(() =>
  extractPromptContent(props.metadata.nodes, props.metadata.links, "positive"),
);

const negativePrompt = computed(() =>
  extractPromptContent(props.metadata.nodes, props.metadata.links, "negative"),
);

const copy = (text: string) => {
  navigator.clipboard.writeText(text);
};

const typeColors = computed(() => {
  const allTypes = new Set([
    "text",
    "number",
    "lora",
    ...(props.metadata.workflow?.nodes.flatMap((n) => [
      ...n.inputs.map((i) => i.type),
      ...n.outputs.map((o) => o.type),
    ]) ?? []),
  ]);
  let styles = "";
  for (const type of allTypes) {
    const typeName = String(type).toLowerCase();
    const hue = hashString(typeName) % 360;
    styles += `
.comfyui-workflow-node-type-${typeName} {
  color: oklch(70% 30% ${hue}deg);
}
`;
  }
  return styles;
});
</script>

<template>
  <InfoTabShell
    :file-name="fileName"
    :image-url="imageUrl"
    :default-checked="defaultChecked"
    @close="emit('close')"
  >
    <h3>Metadata</h3>
    <TabGroup>
      <TabTitle label="Info" selected />
      <div class="comfyui-info-prompts tab-contents">
        <h3>Model</h3>
        <div v-if="model" class="buttons">
          <button @click="copy(model)">Copy</button>
        </div>
        <span v-if="model">{{ model }}</span>
        <span v-else>No model found.</span>
        <template v-if="ipadapter">
          <h3>IP-Adapter</h3>
          <div class="buttons">
            <button @click="copy(ipadapter)">Copy</button>
          </div>
          <span>{{ ipadapter }}</span>
        </template>
        <h3>Positive Prompt</h3>
        <div v-if="positivePrompt" class="buttons">
          <button @click="copy(positivePrompt)">Copy</button>
        </div>
        <span v-if="positivePrompt">{{ positivePrompt }}</span>
        <span v-else>No positive prompt found.</span>
        <h3>Negative Prompt</h3>
        <div v-if="negativePrompt" class="buttons">
          <button @click="copy(negativePrompt)">Copy</button>
        </div>
        <span v-if="negativePrompt">{{ negativePrompt }}</span>
        <span v-else>No negative prompt found.</span>
      </div>
      <template v-if="metadata.workflow">
        <TabTitle label="Graph" />
        <div class="comfyui-info-graph tab-contents">
          <ComfyuiGraph :workflow="metadata.workflow" />
        </div>
      </template>
      <TabTitle label="Prompt (nodes)" />
      <div class="comfyui-info-prompt-nodes tab-contents">
        <ComfyuiPromptNode
          v-for="(node, id) in metadata.prompt"
          :id="id"
          :node="node"
          :all-nodes="metadata.prompt"
        />
      </div>
      <template v-if="metadata.workflow">
        <TabTitle label="Workflow (nodes)" />
        <div class="comfyui-info-workflow-nodes tab-contents">
          <ComfyuiWorkflowNode
            v-for="node in metadata.workflow.nodes"
            :key="node.id"
            :node="node"
            :prompt="metadata.prompt"
            :workflow="metadata.workflow"
            :nodes="metadata.nodes"
            :links="metadata.links"
          />
        </div>
      </template>
      <TabTitle label="Prompt (raw)" />
      <div class="comfyui-info-prompt-raw tab-contents">
        <div class="buttons">
          <button @click="copy(metadata.promptJson)">Copy</button>
        </div>
        <pre>{{ metadata.promptJson }}</pre>
      </div>
      <template v-if="metadata.workflowJson">
        <TabTitle label="Workflow (raw)" />
        <div class="comfyui-info-workflow-raw tab-contents">
          <div class="buttons">
            <button @click="copy(metadata.workflowJson)">Copy</button>
          </div>
          <pre>{{ metadata.workflowJson }}</pre>
        </div>
      </template>
    </TabGroup>
  </InfoTabShell>
  <component is="style" v-html="typeColors"></component>
</template>

<style scoped>
pre {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
