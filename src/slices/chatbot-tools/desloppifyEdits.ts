import {
  DEFAULT_LINE_PROCESSORS,
  type LineProcessorsConfiguration,
} from "./desloppify";
import type { CharacterBookEntry, TavernCard } from "./types";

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

/**
 * Lorebook entries name themselves in `name` (chub.ai) or `comment`
 * (SillyTavern); an entry with only one gets the other too.
 */
const withNameAndComment = (entry: CharacterBookEntry): CharacterBookEntry => {
  if (entry.name === undefined && entry.comment !== undefined) {
    return { ...entry, name: entry.comment };
  }
  if (entry.comment === undefined && entry.name !== undefined) {
    return { ...entry, comment: entry.name };
  }
  return entry;
};

/**
 * `card` with the user's choices in `edits` and `description` as its
 * description. Everything else, including keys the card types don't list,
 * is kept as it was.
 */
export const editedCard = (
  card: TavernCard,
  edits: DesloppifyEdits,
  description: string,
): TavernCard => {
  if (!("data" in card)) return { ...card, name: edits.name, description };
  const book = card.data.character_book;
  return {
    ...card,
    // V2 cards often repeat the V1 fields at the top level for older readers.
    ...("name" in card && { name: edits.name }),
    ...("description" in card && { description }),
    data: {
      ...card.data,
      name: edits.name,
      description,
      tags: [...edits.tags],
      ...(book && {
        character_book: {
          ...book,
          entries: book.entries.map(withNameAndComment),
        },
      }),
    },
  };
};
