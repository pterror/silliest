import {
  DEFAULT_LINE_PROCESSORS,
  type LineProcessorsConfiguration,
} from "./desloppify";
import type { TavernCard, TavernCardV3 } from "./types";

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

interface NamedEntry {
  readonly name?: string | undefined;
  readonly comment?: string | undefined;
}

/**
 * Lorebook entries name themselves in `name` (chub.ai) or `comment`
 * (SillyTavern); an entry with only one gets the other too.
 */
const withNameAndComment = <Entry extends NamedEntry>(entry: Entry): Entry => {
  if (entry.name === undefined && entry.comment !== undefined) {
    return { ...entry, name: entry.comment };
  }
  if (entry.comment === undefined && entry.name !== undefined) {
    return { ...entry, comment: entry.name };
  }
  return entry;
};

/** The fields this tool edits, which V2 and V3 cards both keep in `data`. */
interface EditableData {
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly character_book?:
    { readonly entries: readonly NamedEntry[] } | null | undefined;
}

const editedData = <Data extends EditableData>(
  data: Data,
  edits: DesloppifyEdits,
  description: string,
): Data => {
  const book = data.character_book;
  return {
    ...data,
    name: edits.name,
    description,
    tags: [...edits.tags],
    ...(book && {
      character_book: {
        ...book,
        entries: book.entries.map(withNameAndComment),
      },
    }),
  };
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
  return {
    ...card,
    // V2 cards often repeat the V1 fields at the top level for older readers.
    ...("name" in card && { name: edits.name }),
    ...("description" in card && { description }),
    data: editedData(card.data, edits, description),
  };
};

/** {@link editedCard} for the V3 card a PNG may carry alongside its V2 card. */
export const editedCardV3 = (
  card: TavernCardV3,
  edits: DesloppifyEdits,
  description: string,
): TavernCardV3 => ({
  ...card,
  data: editedData(card.data, edits, description),
});
