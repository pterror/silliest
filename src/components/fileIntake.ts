import { onScopeDispose, ref, type Ref } from "vue";
import { getMessageOrToString } from "../lib/error";
import { assertOk } from "../lib/http";
import { listenForPageIntake } from "../lib/pageIntake";

/** Wording shared by `FileIntake.vue` and `ToolFallback.astro`, which stands in for it until it loads. */
export const INTAKE_TEXT = {
  open: "Open files",
  hint: "or drop or paste files or URLs anywhere on the page",
  dropArea: "Drop files here, or paste files or URLs",
} as const;

/** An incoming item that hasn't become one of the tool's own items (yet). */
export type IntakeEntry =
  | { readonly id: number; readonly label: string; readonly status: "pending" }
  | {
      readonly id: number;
      readonly label: string;
      readonly status: "failed";
      readonly reason: string;
    };

export interface FileIntakeOptions {
  /**
   * Takes in a file. A returned promise keeps the item pending until it
   * settles; throwing or rejecting marks the item failed with the error's
   * message.
   */
  readonly addFile: (file: File) => void | Promise<void>;
  /**
   * Turns a URL found in pasted or dropped text into a file.
   * Defaults to {@link fetchFile}.
   */
  readonly resolveUrl?: (url: string) => Promise<File>;
}

export interface FileIntake {
  readonly entries: Readonly<Ref<readonly IntakeEntry[]>>;
  /** Whether something the page would take is being dragged over it. */
  readonly dragging: Readonly<Ref<boolean>>;
  readonly addFiles: (files: Iterable<File>) => void;
  /**
   * Shows `label` as pending until `task` settles, then as failed if it
   * rejected. A rejection after `signal` aborts just removes the entry.
   */
  readonly track: (
    label: string,
    task: Promise<unknown>,
    signal?: AbortSignal,
  ) => void;
  readonly dismiss: (id: number) => void;
}

const fileNameFromUrl = (url: string): string => {
  try {
    const name = new URL(url).pathname.replace(/^.*[/]/, "");
    return decodeURIComponent(name) || url;
  } catch {
    return url;
  }
};

/** Fetches `url` as a file named after its last path segment; non-OK responses reject (see {@link assertOk}). */
export async function fetchFile(
  url: string,
  signal?: AbortSignal,
): Promise<File> {
  const response = await assertOk(
    await fetch(url, { signal: signal ?? null }),
  );
  const blob = await response.blob();
  return new File([blob], fileNameFromUrl(url), { type: blob.type });
}

/**
 * Takes in files from the whole page (see {@link listenForPageIntake}) and
 * from the file input rendered by `FileIntake.vue`, tracking each item that
 * isn't taken immediately as an {@link IntakeEntry}.
 */
export function useFileIntake(options: FileIntakeOptions): FileIntake {
  const resolveUrl = options.resolveUrl ?? ((url) => fetchFile(url));
  const entries = ref<IntakeEntry[]>([]);
  const dragging = ref(false);
  let nextId = 0;

  const dismiss = (id: number) => {
    const index = entries.value.findIndex((entry) => entry.id === id);
    if (index !== -1) entries.value.splice(index, 1);
  };

  const failed = (id: number, label: string, error: unknown): IntakeEntry => ({
    id,
    label,
    status: "failed",
    reason: getMessageOrToString(error),
  });

  const track: FileIntake["track"] = (label, task, signal) => {
    const id = nextId++;
    entries.value.push({ id, label, status: "pending" });
    task.then(
      () => dismiss(id),
      (error: unknown) => {
        const index = entries.value.findIndex((entry) => entry.id === id);
        if (index === -1) return;
        if (signal?.aborted) entries.value.splice(index, 1);
        else entries.value.splice(index, 1, failed(id, label, error));
      },
    );
  };

  const addFile = (file: File) => {
    let result: void | Promise<void>;
    try {
      result = options.addFile(file);
    } catch (error) {
      entries.value.push(failed(nextId++, file.name, error));
      return;
    }
    if (result) track(file.name, result);
  };

  const addFiles = (files: Iterable<File>) => {
    for (const file of files) addFile(file);
  };

  onScopeDispose(
    listenForPageIntake({
      onFiles: addFiles,
      onUrls: (urls) => {
        for (const url of urls) {
          track(url, resolveUrl(url).then(options.addFile));
        }
      },
      onDraggingChange: (value) => {
        dragging.value = value;
      },
    }),
  );

  return { entries, dragging, addFiles, track, dismiss };
}
