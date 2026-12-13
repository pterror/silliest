<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { hashString } from "../../lib/hash";
import type {
  ComfyuiWorkflow,
  ComfyuiWorkflowNodeData,
  ComfyuiWorkflowNodeId,
} from "./comfyui";

const props = defineProps<{ workflow: ComfyuiWorkflow }>();

/** Litegraph's layout constants, in graph units. */
const TITLE_HEIGHT = 30;
const SLOT_HEIGHT = 20;
const SLOT_OFFSET = 0.7;
const WIDGET_HEIGHT = 20;
const WIDGET_GAP = 4;
const CHAR_WIDTH = 7;

/** ComfyUI's default dark palette link colors; other types get a hashed hue. */
const TYPE_COLORS: Record<string, string> = {
  CLIP: "#FFD500",
  CLIP_VISION: "#A8DADC",
  CLIP_VISION_OUTPUT: "#ad7452",
  CONDITIONING: "#FFA931",
  CONTROL_NET: "#6EE7B7",
  GUIDER: "#66FFFF",
  IMAGE: "#64B5F6",
  LATENT: "#FF9CF9",
  MASK: "#81C784",
  MODEL: "#B39DDB",
  NOISE: "#B0B0B0",
  SAMPLER: "#ECB4B4",
  SIGMAS: "#CDFFCD",
  STYLE_MODEL: "#C2FFAE",
  TAESD: "#DCC274",
  VAE: "#FF6E6E",
};

const typeColor = (type: string | number) =>
  TYPE_COLORS[String(type)] ??
  `oklch(75% 0.12 ${hashString(String(type).toLowerCase()) % 360}deg)`;

const truncate = (text: string, width: number) => {
  const max = Math.max(0, Math.floor(width / CHAR_WIDTH));
  return text.length > max ? `${text.slice(0, Math.max(0, max - 1))}…` : text;
};

const formatValue = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ") : JSON.stringify(value);

const widgetRows = (node: ComfyuiWorkflowNodeData): string[] => {
  const values: unknown = node.widgets_values;
  if (Array.isArray(values)) return values.map(formatValue);
  if (values && typeof values === "object") {
    return Object.entries(values).map(
      ([name, value]) => `${name}: ${formatValue(value)}`,
    );
  }
  return [];
};

interface NodeView {
  node: ComfyuiWorkflowNodeData;
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed: boolean;
  title: string;
  widgetsTop: number;
  widgets: string[];
}

const nodes = computed((): NodeView[] =>
  props.workflow.nodes.map((node) => {
    const [x, y] = node.pos;
    const [width, height] = node.size;
    const slotRows = Math.max(node.inputs.length, node.outputs.length);
    return {
      node,
      x,
      y,
      width,
      height,
      collapsed: node.flags.collapsed === true,
      title: node.title ?? node.type,
      widgetsTop: slotRows * SLOT_HEIGHT + WIDGET_GAP,
      widgets: widgetRows(node),
    };
  }),
);

const nodeById = computed(
  () => new Map(nodes.value.map((view) => [view.node.id, view])),
);

const slotY = (view: NodeView, index: number) =>
  view.collapsed
    ? view.y - TITLE_HEIGHT / 2
    : view.y + (index + SLOT_OFFSET) * SLOT_HEIGHT;

const links = computed(() =>
  props.workflow.links.flatMap(([id, fromId, fromSlot, toId, toSlot, type]) => {
    const from = nodeById.value.get(fromId as ComfyuiWorkflowNodeId);
    const to = nodeById.value.get(toId as ComfyuiWorkflowNodeId);
    if (!from || !to) return [];
    const x1 = from.x + from.width;
    const y1 = slotY(from, fromSlot);
    const x2 = to.x;
    const y2 = slotY(to, toSlot);
    const bend = Math.max(Math.abs(x2 - x1) * 0.5, 40);
    return [
      {
        id,
        color: typeColor(type),
        d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
      },
    ];
  }),
);

const groups = computed(() =>
  props.workflow.groups.map((group) => {
    const [x, y, width, height] = group.bounding;
    return { group, x, y, width, height, fontSize: group.font_size || 24 };
  }),
);

const bounds = computed(() => {
  const boxes = [
    ...nodes.value.map((v) => [
      v.x,
      v.y - TITLE_HEIGHT,
      v.x + v.width,
      v.y + (v.collapsed ? 0 : v.height),
    ]),
    ...groups.value.map((g) => [g.x, g.y, g.x + g.width, g.y + g.height]),
  ];
  if (boxes.length === 0) return { x: 0, y: 0, width: 100, height: 100 };
  const minX = Math.min(...boxes.map((b) => b[0]!));
  const minY = Math.min(...boxes.map((b) => b[1]!));
  const maxX = Math.max(...boxes.map((b) => b[2]!));
  const maxY = Math.max(...boxes.map((b) => b[3]!));
  const margin = 40;
  return {
    x: minX - margin,
    y: minY - margin,
    width: maxX - minX + margin * 2,
    height: maxY - minY + margin * 2,
  };
});

/** Unique per graph: url(#id) resolves to the first match in the document, which may be inside a hidden tab. */
const gridId = `comfyui-graph-grid-${useId()}`;

const svg = ref<SVGSVGElement>();
/** Visible region in graph units. */
const view = ref({ ...bounds.value });

const fit = () => {
  view.value = { ...bounds.value };
};

const viewBox = computed(
  () =>
    `${view.value.x} ${view.value.y} ${view.value.width} ${view.value.height}`,
);

/** Graph units per screen pixel, given `preserveAspectRatio="xMidYMid meet"`. */
const unitsPerPixel = () => {
  const rect = svg.value?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return 1;
  return Math.max(view.value.width / rect.width, view.value.height / rect.height);
};

const toGraph = (clientX: number, clientY: number) => {
  const rect = svg.value!.getBoundingClientRect();
  const scale = unitsPerPixel();
  return {
    x: view.value.x + view.value.width / 2 + (clientX - rect.left - rect.width / 2) * scale,
    y: view.value.y + view.value.height / 2 + (clientY - rect.top - rect.height / 2) * scale,
  };
};

const zoomAt = (clientX: number, clientY: number, factor: number) => {
  const anchor = toGraph(clientX, clientY);
  const v = view.value;
  view.value = {
    x: anchor.x - (anchor.x - v.x) * factor,
    y: anchor.y - (anchor.y - v.y) * factor,
    width: v.width * factor,
    height: v.height * factor,
  };
};

const onWheel = (event: WheelEvent) => {
  zoomAt(event.clientX, event.clientY, Math.exp(event.deltaY * 0.001));
};

let drag: { pointerId: number; x: number; y: number } | undefined;

const onPointerDown = (event: PointerEvent) => {
  if (event.button !== 0) return;
  drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  svg.value?.setPointerCapture(event.pointerId);
};

const onPointerMove = (event: PointerEvent) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const scale = unitsPerPixel();
  view.value = {
    ...view.value,
    x: view.value.x - (event.clientX - drag.x) * scale,
    y: view.value.y - (event.clientY - drag.y) * scale,
  };
  drag = { ...drag, x: event.clientX, y: event.clientY };
};

const onPointerUp = (event: PointerEvent) => {
  if (drag?.pointerId === event.pointerId) drag = undefined;
};

const onKeyDown = (event: KeyboardEvent) => {
  const rect = svg.value?.getBoundingClientRect();
  if (!rect) return;
  const step = 50 * unitsPerPixel();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const pan = (dx: number, dy: number) => {
    view.value = { ...view.value, x: view.value.x + dx, y: view.value.y + dy };
  };
  switch (event.key) {
    case "+":
    case "=":
      zoomAt(centerX, centerY, 0.8);
      break;
    case "-":
      zoomAt(centerX, centerY, 1.25);
      break;
    case "0":
      fit();
      break;
    case "ArrowLeft":
      pan(-step, 0);
      break;
    case "ArrowRight":
      pan(step, 0);
      break;
    case "ArrowUp":
      pan(0, -step);
      break;
    case "ArrowDown":
      pan(0, step);
      break;
    default:
      return;
  }
  event.preventDefault();
};
</script>

<template>
  <div class="ComfyuiGraph">
    <div class="toolbar">
      <button @click="fit">Fit</button>
      <span class="hint">Drag to pan, scroll to zoom. Keyboard: arrows, + / −, 0 to fit.</span>
    </div>
    <svg
      ref="svg"
      class="canvas"
      :viewBox="viewBox"
      preserveAspectRatio="xMidYMid meet"
      tabindex="0"
      role="img"
      aria-label="ComfyUI workflow graph"
      @wheel.prevent="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeyDown"
    >
      <defs>
        <pattern :id="gridId" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#2b2b2b" stroke-width="2" />
        </pattern>
      </defs>
      <rect
        :x="view.x"
        :y="view.y"
        :width="view.width"
        :height="view.height"
        :fill="`url(#${gridId})`"
      />
      <g v-for="g in groups" :key="g.group.id" class="group">
        <rect
          :x="g.x"
          :y="g.y"
          :width="g.width"
          :height="g.height"
          :fill="g.group.color"
          fill-opacity="0.25"
          :stroke="g.group.color"
          rx="4"
        />
        <rect
          :x="g.x"
          :y="g.y"
          :width="g.width"
          :height="g.fontSize * 1.4"
          :fill="g.group.color"
          fill-opacity="0.5"
          rx="4"
        />
        <text
          :x="g.x + 8"
          :y="g.y + g.fontSize"
          :font-size="g.fontSize"
          fill="#ddd"
        >
          {{ truncate(g.group.title, g.width / (g.fontSize / 14)) }}
        </text>
      </g>
      <path
        v-for="link in links"
        :key="link.id"
        :d="link.d"
        :stroke="link.color"
        stroke-width="3"
        fill="none"
        class="link"
      />
      <g
        v-for="v in nodes"
        :key="v.node.id"
        class="node"
        :class="{ muted: v.node.mode === 2, bypassed: v.node.mode === 4 }"
      >
        <title>{{ v.title }} ({{ v.node.type }})&#10;{{ v.widgets.join("\n") }}</title>
        <rect
          v-if="!v.collapsed"
          :x="v.x"
          :y="v.y - TITLE_HEIGHT"
          :width="v.width"
          :height="v.height + TITLE_HEIGHT"
          :fill="v.node.bgcolor ?? '#353535'"
          rx="8"
          class="node-body"
        />
        <rect
          :x="v.x"
          :y="v.y - TITLE_HEIGHT"
          :width="v.collapsed ? Math.min(v.width, v.title.length * CHAR_WIDTH + 40) : v.width"
          :height="TITLE_HEIGHT"
          :fill="v.node.color ?? '#222'"
          rx="8"
        />
        <circle
          :cx="v.x + TITLE_HEIGHT / 2"
          :cy="v.y - TITLE_HEIGHT / 2"
          r="5"
          fill="#999"
        />
        <text
          :x="v.x + TITLE_HEIGHT"
          :y="v.y - TITLE_HEIGHT / 2 + 5"
          class="node-title"
        >
          {{ truncate(v.title, v.width - TITLE_HEIGHT - 8) }}
        </text>
        <template v-if="!v.collapsed">
          <g v-for="(input, i) in v.node.inputs" :key="`in-${i}`">
            <circle
              :cx="v.x + 10"
              :cy="slotY(v, i)"
              r="4"
              :fill="input.link == null ? 'none' : typeColor(input.type)"
              :stroke="typeColor(input.type)"
              stroke-width="2"
            />
            <text :x="v.x + 20" :y="slotY(v, i) + 4" class="slot-label">
              {{ truncate(input.name, v.width / 2 - 24) }}
            </text>
          </g>
          <g v-for="(output, i) in v.node.outputs" :key="`out-${i}`">
            <circle
              :cx="v.x + v.width - 10"
              :cy="slotY(v, i)"
              r="4"
              :fill="output.links?.length ? typeColor(output.type) : 'none'"
              :stroke="typeColor(output.type)"
              stroke-width="2"
            />
            <text
              :x="v.x + v.width - 20"
              :y="slotY(v, i) + 4"
              class="slot-label"
              text-anchor="end"
            >
              {{ truncate(output.name, v.width / 2 - 24) }}
            </text>
          </g>
          <g
            v-for="(widget, i) in v.widgets"
            :key="`w-${i}`"
            :transform="`translate(${v.x + 12} ${v.y + v.widgetsTop + i * (WIDGET_HEIGHT + WIDGET_GAP)})`"
          >
            <rect
              :width="Math.max(0, v.width - 24)"
              :height="WIDGET_HEIGHT"
              rx="10"
              fill="#222"
              stroke="#666"
            />
            <text x="10" :y="WIDGET_HEIGHT / 2 + 4" class="widget-value">
              {{ truncate(widget, v.width - 44) }}
            </text>
          </g>
        </template>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.ComfyuiGraph {
  display: flex;
  flex-flow: column;
  gap: 0.5em;
}

.toolbar {
  display: flex;
  gap: 1em;
  align-items: center;
}

.hint {
  opacity: 0.75;
  font-size: 0.9em;
}

.canvas {
  width: 100%;
  height: 70vh;
  background: #202020;
  border-radius: var(--radius-default);
  touch-action: none;
  cursor: grab;
  user-select: none;

  &:active {
    cursor: grabbing;
  }

  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 2px;
  }
}

text {
  font-family: Arial, sans-serif;
}

.node-title {
  font-size: 14px;
  fill: #999;
}

.slot-label {
  font-size: 12px;
  fill: #aaa;
}

.widget-value {
  font-size: 12px;
  fill: #ddd;
}

.link {
  opacity: 0.8;
}

.node-body {
  stroke: #000;
  stroke-opacity: 0.5;
}

.muted {
  opacity: 0.5;
}

.bypassed .node-body {
  fill: #ff00ff;
  fill-opacity: 0.25;
}
</style>
