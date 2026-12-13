import { extractUrls } from "./url";

export interface PageIntakeHandlers {
  readonly onFiles: (files: readonly File[]) => void;
  /**
   * Receives the URLs in pasted or dropped text. Without it, the page
   * doesn't take text.
   */
  readonly onUrls?: (urls: readonly string[]) => void;
  /** Called when a drag the page would take enters or leaves it. */
  readonly onDraggingChange: (dragging: boolean) => void;
}

const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "url",
  "email",
  "tel",
  "password",
  "number",
]);

/** Whether text pasted or dropped onto `target` belongs to that field rather than the page. */
const acceptsText = (target: EventTarget | null): boolean => {
  if (target instanceof HTMLTextAreaElement) {
    return !target.readOnly && !target.disabled;
  }
  if (target instanceof HTMLInputElement) {
    return (
      TEXT_INPUT_TYPES.has(target.type) && !target.readOnly && !target.disabled
    );
  }
  return target instanceof HTMLElement && target.isContentEditable;
};

const hasFiles = (transfer: DataTransfer) => transfer.types.includes("Files");

/**
 * Takes files, and URLs if `onUrls` is given, pasted or dropped anywhere on
 * the page. A transfer carrying files contributes only its files. Text
 * pasted or dropped into a text field stays with that field. Drags that
 * start on the page aren't taken. Outside text fields, dropping never lets
 * the browser navigate away. Returns a function that stops listening.
 */
export function listenForPageIntake(handlers: PageIntakeHandlers): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const { onFiles, onUrls, onDraggingChange } = handlers;

  const urlsIn = (transfer: DataTransfer) => [
    ...new Set(
      extractUrls(
        transfer.getData("text/uri-list") || transfer.getData("text/plain"),
      ),
    ),
  ];

  const takeTransfer = (transfer: DataTransfer) => {
    if (transfer.files.length) {
      onFiles(Array.from(transfer.files));
    } else if (onUrls) {
      const urls = urlsIn(transfer);
      if (urls.length) onUrls(urls);
    }
  };

  window.addEventListener(
    "paste",
    (event) => {
      const transfer = event.clipboardData;
      if (event.defaultPrevented || !transfer) return;
      if (!transfer.files.length && acceptsText(event.target)) return;
      if (transfer.files.length) event.preventDefault();
      takeTransfer(transfer);
    },
    { signal },
  );

  let draggingFromPage = false;
  /** Counts dragenters minus dragleaves, since each element entered fires its own. */
  let dragDepth = 0;
  const wouldTake = (transfer: DataTransfer | null) =>
    !draggingFromPage &&
    transfer !== null &&
    (hasFiles(transfer) ||
      (onUrls !== undefined &&
        (transfer.types.includes("text/uri-list") ||
          transfer.types.includes("text/plain"))));

  window.addEventListener(
    "dragstart",
    () => {
      draggingFromPage = true;
    },
    { signal },
  );
  window.addEventListener(
    "dragend",
    () => {
      draggingFromPage = false;
    },
    { signal },
  );
  window.addEventListener(
    "dragenter",
    (event) => {
      if (!wouldTake(event.dataTransfer)) return;
      dragDepth += 1;
      if (dragDepth === 1) onDraggingChange(true);
    },
    { signal },
  );
  window.addEventListener(
    "dragleave",
    (event) => {
      if (!wouldTake(event.dataTransfer) || dragDepth === 0) return;
      dragDepth -= 1;
      if (dragDepth === 0) onDraggingChange(false);
    },
    { signal },
  );
  window.addEventListener(
    "dragover",
    (event) => {
      const transfer = event.dataTransfer;
      if (event.defaultPrevented || !transfer) return;
      if (!hasFiles(transfer) && acceptsText(event.target)) return;
      event.preventDefault();
      transfer.dropEffect = wouldTake(transfer) ? "copy" : "none";
    },
    { signal },
  );
  window.addEventListener(
    "drop",
    (event) => {
      if (dragDepth > 0) {
        dragDepth = 0;
        onDraggingChange(false);
      }
      const transfer = event.dataTransfer;
      if (event.defaultPrevented || !transfer) return;
      if (!hasFiles(transfer) && acceptsText(event.target)) return;
      event.preventDefault();
      if (wouldTake(transfer)) takeTransfer(transfer);
    },
    { signal },
  );

  return () => controller.abort();
}
