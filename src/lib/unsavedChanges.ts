import {
  onScopeDispose,
  toValue,
  watchEffect,
  type MaybeRefOrGetter,
} from "vue";

/**
 * Has the browser ask before leaving the page while `hasUnsavedChanges` is
 * true, for as long as the current Vue scope lives.
 *
 * The listener exists only while there are changes, since a `beforeunload`
 * listener keeps some browsers from caching the page for back/forward.
 */
export function useUnsavedChangesWarning(
  hasUnsavedChanges: MaybeRefOrGetter<boolean>,
): void {
  const listener = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    // Older browsers prompt only when `returnValue` is set.
    event.returnValue = "";
  };
  const stop = () => removeEventListener("beforeunload", listener);
  watchEffect(() => {
    if (toValue(hasUnsavedChanges)) addEventListener("beforeunload", listener);
    else stop();
  });
  onScopeDispose(stop);
}
