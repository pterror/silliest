import { decode, encode, type DecodedPng } from "fast-png";
import type { z } from "zod/v4";
import { getMessageOrToString } from "../../lib/error";
import { TavernCard, TavernCardV3 } from "./types";

const describeIssue = (issue: z.core.$ZodIssue): string =>
  issue.code === "invalid_union"
    ? issue.errors
        .flatMap((branch) => branch.slice(0, 1).map(describeIssue))
        .join(" / ")
    : `${issue.path.join(".") || "(root)"}: ${issue.message}`;

// Both card chunks (`chara`, and `ccv3` per
// https://github.com/kwaroran/character-card-spec-v3/blob/main/SPEC_V3.md)
// hold a card's JSON as UTF-8, base64-encoded, in a tEXt chunk.

const encodeCardText = (card: unknown): string =>
  new TextEncoder().encode(JSON.stringify(card)).toBase64();

/** Reads a card chunk's text as a card matching `Schema`; throws, saying why, if it doesn't hold one. */
const decodeCardText = <Card>(text: string, Schema: z.ZodType<Card>): Card => {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64(text)));
  } catch (error) {
    throw new Error(
      `the card data is unreadable (${getMessageOrToString(error)})`,
    );
  }
  const result = Schema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `the card doesn't match a known card spec (${result.error.issues
        .map(describeIssue)
        .join("; ")})`,
    );
  }
  return result.data;
};

/**
 * Reads the character card a PNG carries in its `chara` text chunk. Throws,
 * with the reason, if the file isn't a PNG or holds no valid card.
 */
export const readTavernCardPng = async (
  file: Blob,
): Promise<{ png: DecodedPng; card: TavernCard }> => {
  let png: DecodedPng;
  try {
    png = decode(await file.arrayBuffer());
  } catch (error) {
    throw new Error(`not a readable PNG (${getMessageOrToString(error)})`);
  }
  const encoded = png.text["chara"];
  if (!encoded) throw new Error("no character card in this PNG");
  return { png, card: decodeCardText(encoded, TavernCard) };
};

/**
 * The V3 card a PNG carries in its `ccv3` text chunk, if it has that chunk.
 * Throws, with the reason, if the chunk doesn't hold a valid V3 card.
 */
export const readTavernCardV3 = (png: DecodedPng): TavernCardV3 | undefined => {
  const encoded = png.text["ccv3"];
  if (encoded === undefined) return undefined;
  try {
    return decodeCardText(encoded, TavernCardV3);
  } catch (error) {
    throw new Error(
      `can't read the PNG's V3 card: ${getMessageOrToString(error)}`,
    );
  }
};

/**
 * PNG file bytes of `png` carrying `card` in its `chara` text chunk and, if
 * given, `cardV3` in its `ccv3` text chunk, in place of the cards it had.
 * Both chunks must describe the same card, and readers prefer `ccv3`, so
 * without `cardV3` any `ccv3` chunk `png` had is dropped.
 */
export const encodeTavernCardPng = (
  png: DecodedPng,
  card: TavernCard,
  cardV3?: TavernCardV3,
): Uint8Array<ArrayBuffer> => {
  const { ccv3: _staleV3, ...otherText } = png.text;
  return encode({
    ...png,
    text: {
      ...otherText,
      chara: encodeCardText(card),
      ...(cardV3 && { ccv3: encodeCardText(cardV3) }),
    },
  }) as Uint8Array<ArrayBuffer>;
};
