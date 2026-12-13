import type { InjectionKey } from "vue";

/**
 * Tabs are radio inputs, one group per `TabGroup`; each `TabTitle` is
 * followed in the DOM by its `.tab-contents` panel, which the shared CSS
 * shows while the title's radio is checked.
 */
export interface TabGroupContext {
  /** Radio group name shared by the group's tabs and no others. */
  readonly name: string;
}

export const tabGroupKey: InjectionKey<TabGroupContext> = Symbol("tabGroup");
