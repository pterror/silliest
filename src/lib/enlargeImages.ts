import type { Directive } from "vue";

export interface EnlargedImage {
  readonly src: string;
  readonly alt: string;
}

type OnEnlarge = (image: EnlargedImage) => void;

/** Images inside these keep their behavior instead of enlarging. */
const INTERACTIVE_ANCESTOR = "a[href], button, label, summary";

const handlers = new WeakMap<
  HTMLElement,
  {
    onEnlarge: OnEnlarge;
    readonly onClick: (event: MouseEvent) => void;
    readonly onKeydown: (event: KeyboardEvent) => void;
  }
>();

const markImages = (root: HTMLElement) => {
  const images =
    root instanceof HTMLImageElement
      ? [root]
      : Array.from(root.querySelectorAll("img"));
  for (const image of images) {
    if (image.parentElement?.closest(INTERACTIVE_ANCESTOR)) continue;
    image.dataset.enlargeable = "";
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-haspopup", "dialog");
    image.setAttribute(
      "aria-label",
      image.alt ? `Enlarge image: ${image.alt}` : "Enlarge image",
    );
  }
};

const enlargeableTarget = (event: Event) => {
  const target = event.target;
  return target instanceof HTMLImageElement &&
    target.hasAttribute("data-enlargeable")
    ? target
    : undefined;
};

const imageToEnlarge = (image: HTMLImageElement): EnlargedImage => ({
  src: image.dataset.fullSrc || image.currentSrc || image.src,
  alt: image.alt,
});

/**
 * `v-enlarge-images="onEnlarge"` makes the element, if it is an image, or
 * else every image inside it, a button that calls `onEnlarge` with the
 * image to show full size: its `data-full-src`, or else what it shows. It
 * also works on HTML from `v-html`, which is marked again on every update.
 * Images that are links, or inside other controls, are left alone.
 */
export const vEnlargeImages: Directive<HTMLElement, OnEnlarge> = {
  mounted(root, { value }) {
    const entry = {
      onEnlarge: value,
      onClick: (event: MouseEvent) => {
        const image = enlargeableTarget(event);
        if (image) entry.onEnlarge(imageToEnlarge(image));
      },
      onKeydown: (event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const image = enlargeableTarget(event);
        if (!image) return;
        event.preventDefault();
        entry.onEnlarge(imageToEnlarge(image));
      },
    };
    handlers.set(root, entry);
    root.addEventListener("click", entry.onClick);
    root.addEventListener("keydown", entry.onKeydown);
    markImages(root);
  },
  updated(root, { value }) {
    const entry = handlers.get(root);
    if (entry) entry.onEnlarge = value;
    markImages(root);
  },
  unmounted(root) {
    const entry = handlers.get(root);
    if (!entry) return;
    root.removeEventListener("click", entry.onClick);
    root.removeEventListener("keydown", entry.onKeydown);
    handlers.delete(root);
  },
};
