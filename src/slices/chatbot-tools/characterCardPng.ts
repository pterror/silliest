import { decode, encode, type DecodedPng } from "fast-png";
import type { z } from "zod/v4";
import { getMessageOrToString } from "../../lib/error";
import { TavernCard } from "./types";

const describeIssue = (issue: z.core.$ZodIssue): string =>
  issue.code === "invalid_union"
    ? issue.errors
        .flatMap((branch) => branch.slice(0, 1).map(describeIssue))
        .join(" / ")
    : `${issue.path.join(".") || "(root)"}: ${issue.message}`;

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
  // https://github.com/kwaroran/character-card-spec-v3/blob/main/SPEC_V3.md
  // const metadataV3Text = png.text["ccv3"];
  const encoded = png.text["chara"];
  if (!encoded) throw new Error("no character card in this PNG");
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64(encoded)));
  } catch (error) {
    throw new Error(
      `character card data is unreadable (${getMessageOrToString(error)})`,
    );
  }
  const result = TavernCard.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `character card doesn't match a known card spec (${result.error.issues
        .map(describeIssue)
        .join("; ")})`,
    );
  }
  return { png, card: result.data };
};

/** PNG file bytes of `png` carrying `card` in its `chara` text chunk, in place of any card it had. */
export const encodeTavernCardPng = (
  png: DecodedPng,
  card: TavernCard,
): Uint8Array<ArrayBuffer> =>
  encode({
    ...png,
    text: {
      ...png.text,
      chara: new TextEncoder().encode(JSON.stringify(card)).toBase64(),
    },
  }) as Uint8Array<ArrayBuffer>;
