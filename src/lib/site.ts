export const SITE_NAME = "sillie.st";

export interface Tool {
  readonly href: string;
  /** Used everywhere the tool is named: navigation, home page, title and heading. */
  readonly name: string;
  /** One line saying what the tool does. */
  readonly description: string;
}

export const TOOLS = {
  fileUploader: {
    href: "/files",
    name: "File Uploader",
    description:
      "Upload files and get links to share them. Uploading needs a key.",
  },
  galleryCreator: {
    href: "/gallery/create",
    name: "Gallery Creator",
    description:
      "Make a gallery of images, videos and audio, shared as a single link.",
  },
  chubSearch: {
    href: "/tools/chatbot/chub",
    name: "Chub Search",
    description:
      "Search Chub for character cards and read them in full.",
  },
  desloppify: {
    href: "/tools/chatbot/desloppify",
    name: "Desloppify",
    description:
      "Make character card definitions consistent: standardize fields, quotes and spacing, then download the fixed card.",
  },
  chatlogViewer: {
    href: "/tools/chatbot/chat",
    name: "Chatlog Viewer",
    description: "Read SillyTavern chatlogs (.jsonl), including every swipe.",
  },
  lorebookEditor: {
    href: "/tools/chatbot/lorebook",
    name: "Lorebook Editor",
    description:
      "Edit, merge and export lorebooks for SillyTavern or Character Card v2.",
  },
  imageMetadataViewer: {
    href: "/tools/image-gen/image-info",
    name: "Image Metadata Viewer",
    description:
      "See the prompts and settings stored in images from ComfyUI, NovelAI and Stable Diffusion web UI.",
  },
} as const satisfies Record<string, Tool>;

/** The tools as the navigation and home page group them, in order. */
export const TOOL_SECTIONS: readonly {
  readonly heading: string;
  readonly tools: readonly Tool[];
}[] = [
  {
    heading: "Tools",
    tools: [TOOLS.fileUploader, TOOLS.galleryCreator],
  },
  {
    heading: "Chatbot tools",
    tools: [
      TOOLS.chubSearch,
      TOOLS.desloppify,
      TOOLS.chatlogViewer,
      TOOLS.lorebookEditor,
    ],
  },
  {
    heading: "Image generation tools",
    tools: [TOOLS.imageMetadataViewer],
  },
];

/** The document title for a page: its name parts, most specific first, then the site name. */
export const pageTitle = (...parts: readonly string[]): string =>
  [...parts, SITE_NAME].join(" · ");
