import { getMessageOrToString } from "./error";

export type ActionStatus =
  | { readonly state: "idle" }
  | { readonly state: "pending" }
  /** Only for runners created with `confirm`; lasts {@link DONE_CONFIRMATION_MS}. */
  | { readonly state: "done" }
  | { readonly state: "failed"; readonly reason: string };

export const DONE_CONFIRMATION_MS = 1500;

export const failureText = (reason: string) => `Failed: ${reason}`;

export interface ActionRunner {
  /** Runs `action` unless a run is already pending. */
  readonly run: (action: () => unknown) => Promise<void>;
  readonly dispose: () => void;
}

/**
 * Tracks one control's action through {@link ActionStatus}, reporting each
 * change through `onStatus`. With `confirm`, success shows as `done` before
 * returning to idle; otherwise success returns to idle at once.
 */
export function createActionRunner(
  onStatus: (status: ActionStatus) => void,
  { confirm = false }: { readonly confirm?: boolean } = {},
): ActionRunner {
  let pending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (status: ActionStatus) => {
    clearTimeout(timer);
    onStatus(status);
  };
  return {
    run: async (action) => {
      if (pending) return;
      pending = true;
      set({ state: "pending" });
      try {
        await action();
      } catch (error) {
        set({ state: "failed", reason: getMessageOrToString(error) });
        return;
      } finally {
        pending = false;
      }
      if (!confirm) {
        set({ state: "idle" });
        return;
      }
      set({ state: "done" });
      timer = setTimeout(() => onStatus({ state: "idle" }), DONE_CONFIRMATION_MS);
    },
    dispose: () => clearTimeout(timer),
  };
}

export const COPIED_LABEL = "Copied!";

export const copyText = (text: string) => navigator.clipboard.writeText(text);

/**
 * Gives a plain-DOM button the behavior of `ActionButton.vue`: disabled and
 * marked busy while `action` runs, `doneLabel` briefly on success, and the
 * failure reason in an element inserted after it.
 */
export function bindActionButton(
  button: HTMLButtonElement,
  action: () => unknown,
  { doneLabel }: { readonly doneLabel?: string } = {},
): void {
  const label = button.textContent ?? "";
  const failure = document.createElement("span");
  failure.className = "error-message";
  failure.setAttribute("role", "alert");
  failure.hidden = true;
  button.after(failure);
  const runner = createActionRunner(
    (status) => {
      const pending = status.state === "pending";
      button.disabled = pending;
      if (pending) button.setAttribute("aria-busy", "true");
      else button.removeAttribute("aria-busy");
      button.textContent =
        status.state === "done" && doneLabel !== undefined
          ? doneLabel
          : label;
      failure.hidden = status.state !== "failed";
      failure.textContent =
        status.state === "failed" ? failureText(status.reason) : "";
    },
    { confirm: doneLabel !== undefined },
  );
  button.addEventListener("click", () => void runner.run(action));
}
