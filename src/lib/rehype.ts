import type { rehype } from "rehype";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { visit } from "unist-util-visit";

type RehypeRoot = ReturnType<NonNullable<(typeof rehype)["parser"]>>;

const mediaAttributes = [
  "src",
  "controls",
  "loop",
  "muted",
  "autoPlay",
  "playsInline",
  "preload",
];

/**
 * Allowlist for HTML from untrusted sources (shared links, character cards).
 * Starts from GitHub's schema, which has no script, event handlers, frames or
 * `javascript:` URLs, and adds the presentational markup and CSS that cards
 * use. Styles are kept here; callers that don't want them remove them after.
 * Tracking pixels can't be blocked without breaking all images.
 */
const userHtmlSchema: typeof defaultSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    "abbr",
    "audio",
    "big",
    "center",
    "figcaption",
    "figure",
    "font",
    "link",
    "mark",
    "picture",
    "small",
    "source",
    "style",
    "u",
    "video",
  ],
  attributes: {
    ...defaultSchema.attributes,
    "*": [
      ...(defaultSchema.attributes?.["*"] ?? []),
      "className",
      "style",
      "bgColor",
    ],
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      "srcSet",
      "sizes",
      "loading",
      "decoding",
    ],
    font: ["face"],
    video: [...mediaAttributes, "poster"],
    audio: mediaAttributes,
    source: ["src", "srcSet", "sizes", "type", "media"],
    link: [["rel", "stylesheet"], "href"],
  },
  required: {
    ...defaultSchema.required,
    link: { rel: "stylesheet" },
  },
  protocols: {
    ...defaultSchema.protocols,
    src: ["http", "https", "data"],
    srcSet: ["http", "https", "data"],
    poster: ["http", "https", "data"],
  },
  /** Removed with their contents, which aren't meant to be displayed. */
  strip: ["script", "iframe", "object", "embed", "noscript", "template"],
};

export function rehypeSanitizeUserHtml() {
  return rehypeSanitize(userHtmlSchema);
}

export function rehypeRemoveStyles() {
  return (tree: RehypeRoot) => {
    visit(tree, "element", (node, index, parent) => {
      switch (node.tagName) {
        case "style": {
          if (parent && index !== undefined) {
            parent.children.splice(index, 1);
          }
          break;
        }
        case "link": {
          if (node.properties?.rel === "stylesheet") {
            if (parent && index !== undefined) {
              parent.children.splice(index, 1);
            }
          }
        }
      }
      delete node.properties.style;
    });
  };
}

export function rehypeRemoveAutoplay() {
  return (tree: RehypeRoot) => {
    visit(tree, "element", (node) => {
      switch (node.tagName) {
        case "video":
        case "audio": {
          delete node.properties?.autoPlay;
          break;
        }
      }
    });
  };
}

const isTextLikeTag: Record<string, true> = {
  p: true,
  li: true,
  h1: true,
  h2: true,
  h3: true,
  h4: true,
  h5: true,
  h6: true,
  blockquote: true,
  q: true,
  span: true,
  sub: true,
  sup: true,
  strong: true,
  em: true,
  b: true,
  i: true,
  u: true,
};

export function rehypeParseInlineQuotes() {
  return (tree: RehypeRoot) => {
    // Extract all instances of inline quotes, i.e. text wrapped in double quotes.
    // Wrap them in <q> tags.
    visit(tree, "element", (node) => {
      if (!isTextLikeTag[node.tagName]) return;
      const newChildren: NonNullable<typeof node>["children"] = [];
      let quoteChildren: NonNullable<typeof node>["children"] | undefined =
        undefined;
      for (const child of node.children) {
        if (child.type !== "text") {
          (quoteChildren ?? newChildren).push(child);
          continue;
        }
        const parts = child.value.match(/[^"]+|"/g);
        if (!parts) continue;
        for (const part of parts) {
          if (part === '"') {
            if (quoteChildren) {
              // End quote
              newChildren.push({
                type: "element",
                tagName: "q",
                properties: {},
                children: quoteChildren,
              });
              quoteChildren = undefined;
            } else {
              // Start quote
              quoteChildren = [];
            }
          } else {
            (quoteChildren ?? newChildren).push({ type: "text", value: part });
          }
        }
      }
      if (quoteChildren) {
        // Unclosed quote, assume it ends at the end of the paragraph.
        newChildren.push({
          type: "element",
          tagName: "q",
          properties: {},
          children: quoteChildren,
        });
      }
      node.children = newChildren;
    });
  };
}

export function rehypeRemoveInteractiveElements() {
  return (tree: RehypeRoot) => {
    visit(tree, "element", (node, index, parent) => {
      switch (node.tagName) {
        case "input": {
          if (parent && index !== undefined) {
            parent.children.splice(index, 1);
          }
          break;
        }
        case "form":
        case "button": {
          if (parent && index !== undefined) {
            parent.children.splice(index, 1, ...node.children);
          }
          break;
        }
      }
    });
  };
}
