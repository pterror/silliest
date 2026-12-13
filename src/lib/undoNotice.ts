export interface UndoNoticeOptions {
  /** Says what was discarded, e.g. `Closed "card.png"`. */
  readonly message: string;
  /** Restores what was discarded. Called at most once. */
  readonly undo: () => void;
}

/** How long a notice stays up while the pointer and focus are elsewhere. */
const NOTICE_MS = 10_000;

let container: HTMLElement | undefined;

/** Returns the live region notices go in, and whether it was just created. */
const noticeContainer = (): [HTMLElement, boolean] => {
  if (container?.isConnected) return [container, false];
  container = document.createElement("div");
  container.className = "undo-notices";
  container.setAttribute("aria-live", "polite");
  document.body.append(container);
  return [container, true];
};

/**
 * Shows a brief, non-blocking notice that something was discarded, with a
 * button that restores it. The notice goes away on its own after a while
 * (paused while hovered or focused), or when dismissed or used.
 */
export function showUndoNotice({ message, undo }: UndoNoticeOptions): void {
  const notice = document.createElement("div");
  notice.className = "undo-notice";
  const text = document.createElement("span");
  text.className = "undo-notice-message";
  text.textContent = message;
  const undoButton = document.createElement("button");
  undoButton.type = "button";
  undoButton.textContent = "Undo";
  const dismissButton = document.createElement("button");
  dismissButton.type = "button";
  dismissButton.className = "transition-bg";
  dismissButton.textContent = "×";
  dismissButton.title = "Dismiss";
  dismissButton.setAttribute("aria-label", "Dismiss");
  notice.append(text, undoButton, dismissButton);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const remove = () => {
    clearTimeout(timer);
    notice.remove();
  };
  const startTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(remove, NOTICE_MS);
  };
  const isEngaged = () =>
    notice.matches(":hover") || notice.contains(document.activeElement);
  notice.addEventListener("pointerenter", () => clearTimeout(timer));
  notice.addEventListener("focusin", () => clearTimeout(timer));
  notice.addEventListener("pointerleave", () => {
    if (!isEngaged()) startTimer();
  });
  notice.addEventListener("focusout", (event) => {
    if (!notice.contains(event.relatedTarget as Node | null)) startTimer();
  });
  undoButton.addEventListener("click", () => {
    remove();
    undo();
  });
  dismissButton.addEventListener("click", remove);

  const [region, created] = noticeContainer();
  // A live region announces only content added after it is in the page.
  if (created) requestAnimationFrame(() => region.append(notice));
  else region.append(notice);
  startTimer();
}

/**
 * Removes `item` from `list` and offers to undo that with a notice. Undoing
 * puts it back at its old position, or at the end if the list has shrunk
 * since, and then calls `onRestore`.
 */
export function removeWithUndo<T>(
  list: T[],
  item: T,
  message: string,
  onRestore?: (item: T) => void,
): void {
  const index = list.indexOf(item);
  if (index === -1) return;
  list.splice(index, 1);
  showUndoNotice({
    message,
    undo: () => {
      list.splice(Math.min(index, list.length), 0, item);
      onRestore?.(item);
    },
  });
}
