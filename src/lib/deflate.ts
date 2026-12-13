import * as z from "zod/v4";
import { deflate, inflate } from "fflate";
import { getMessageOrToString } from "./error";

export function parseFromUnknown<Type>(
  data: unknown,
  Type: z.ZodType<Type>,
): Type {
  const parsed = Type.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`the data doesn't match the expected format (${issues})`);
  }
  return parsed.data;
}

/** Reverses {@link serializeToBase64}. Rejects, saying why, if `base64` doesn't hold a valid `Type`. */
export async function parseFromBase64<Type>(
  base64: string,
  Type: z.ZodType<Type>,
): Promise<Type> {
  let compressed: Uint8Array;
  try {
    compressed = Uint8Array.fromBase64(base64);
  } catch (error) {
    throw new Error(
      `the data isn't valid base64 (${getMessageOrToString(error)})`,
    );
  }
  const bytes = await new Promise<Uint8Array>((resolve, reject) => {
    inflate(compressed, { consume: true }, (error, result) => {
      if (error) {
        reject(new Error(`the data can't be decompressed (${error.message})`));
      } else {
        resolve(result);
      }
    });
  });
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch (error) {
    throw new Error(
      `the data isn't valid JSON (${getMessageOrToString(error)})`,
    );
  }
  return parseFromUnknown(json, Type);
}

export async function serializeToBase64<Type>(data: Type): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return new Promise((resolve, reject) => {
    deflate(bytes, { consume: true }, (error, result) => {
      if (error) {
        reject(new Error(`the data can't be compressed (${error.message})`));
      } else {
        resolve(result.toBase64());
      }
    });
  });
}
