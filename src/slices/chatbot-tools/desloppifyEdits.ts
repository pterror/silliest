import {
  DEFAULT_LINE_PROCESSORS,
  type LineProcessorsConfiguration,
} from "./desloppify";
import type { TavernCard } from "./types";

/** What the user has chosen for one card; it outlives the card's tab so closing can be undone. */
export interface DesloppifyEdits {
  name: string;
  tags: string[];
  /** The user's edits to the processed description; unset means follow the processors. */
  editedDescription: string | undefined;
  lineProcessors: LineProcessorsConfiguration;
}

export const cardName = (card: TavernCard) =>
  "data" in card ? card.data.name : card.name;

export const cardDescription = (card: TavernCard) =>
  "data" in card ? card.data.description : card.description;

export const initialEdits = (card: TavernCard): DesloppifyEdits => ({
  name: cardName(card),
  tags: "data" in card ? [...card.data.tags] : [],
  editedDescription: undefined,
  lineProcessors: { ...DEFAULT_LINE_PROCESSORS },
});

/**
 * Identifies the user's own work in `edits`, for telling whether it changed
 * since it was last downloaded. Processor choices are settings, not work.
 */
export const workSnapshot = (edits: DesloppifyEdits) =>
  JSON.stringify([edits.name, edits.tags, edits.editedDescription ?? null]);
