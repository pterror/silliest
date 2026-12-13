import exifr from "exifr";
import { fileType } from "../../lib/filetype";
import { parseComfyuiFields, type ComfyuiMetadata } from "./comfyui";
import { parseNovelaiFields, type NovelaiMetadata } from "./novelai";
import { readPngText, readWebpPngText, type PngText } from "./pngText";
import { readStealthText } from "./stealth";

export type ImageMetadata =
  | { type: "sd-webui"; value: string }
  | { type: "comfyui"; value: ComfyuiMetadata }
  | { type: "novelai"; value: NovelaiMetadata }
  /** No recognized metadata; `value` says why. */
  | { type: "none"; value: string };

/**
 * Classifies a set of named text fields, from PNG text chunks or a stealth
 * JSON payload, by the generator that wrote them.
 */
const classifyFields = (
  fields: Record<string, string>,
): ImageMetadata | undefined => {
  if (fields.parameters !== undefined) {
    return { type: "sd-webui", value: fields.parameters };
  }
  const novelai = parseNovelaiFields(fields);
  if (novelai) return { type: "novelai", value: novelai };
  const comfyui = parseComfyuiFields(fields);
  if (comfyui) return { type: "comfyui", value: comfyui };
  return undefined;
};

/**
 * A stealth payload is either a JSON object of text fields (NovelAI) or a
 * bare sd-webui parameters string (sd-webui stealth-pnginfo).
 */
const classifyStealthText = (text: string): ImageMetadata => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { type: "sd-webui", value: text };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { type: "sd-webui", value: text };
  }
  const fields = Object.fromEntries(
    Object.entries(parsed).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  return (
    classifyFields(fields) ?? {
      type: "none",
      value: `Stealth metadata is not in a recognized format:\n${text}`,
    }
  );
};

/** Exact source pixels: no alpha premultiplication or color management. */
const decodePixels = async (file: Blob) => {
  const bitmap = await createImageBitmap(file, {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create a 2D canvas context");
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
};

const readStealthMetadata = async (
  file: Blob,
): Promise<ImageMetadata | undefined> => {
  const pixels = await decodePixels(file);
  const text = readStealthText(pixels.data, pixels.width, pixels.height);
  return text === undefined ? undefined : classifyStealthText(text);
};

const readJpegMetadata = async (
  buffer: ArrayBuffer,
): Promise<ImageMetadata | undefined> => {
  const exif = await exifr.parse(buffer, ["UserComment"]);
  const userComment: Uint8Array | undefined = exif?.userComment;
  if (!userComment) return undefined;
  return {
    type: "sd-webui",
    value: new TextDecoder().decode(userComment.slice("UNICODE  ".length)),
  };
};

/** An image's metadata, and what of it couldn't be read. */
export interface ImageMetadataReport {
  readonly metadata: ImageMetadata;
  /** Why parts of the image's metadata were skipped; shown with the metadata. */
  readonly problems: readonly string[];
}

/**
 * Text fields take precedence over stealth bits. Only lossless formats are
 * checked for stealth bits; JPEG compression destroys them.
 */
const readLosslessMetadata = async (
  file: File,
  { fields, problems }: PngText,
): Promise<ImageMetadataReport> => ({
  metadata: classifyFields(fields) ??
    (await readStealthMetadata(file)) ?? {
      type: "none",
      value:
        Object.keys(fields).length === 0
          ? problems.length === 0
            ? "No metadata found."
            : "No readable metadata found."
          : `Text chunks are not in a recognized format:\n${JSON.stringify(fields, null, 2)}`,
    },
  problems,
});

/** Throws for files it can't read, including unsupported file types. */
export const extractMetadata = async (
  file: File,
): Promise<ImageMetadataReport> => {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const [, mimetype] = fileType(bytes) ?? [];
  switch (mimetype) {
    case "image/png": {
      return readLosslessMetadata(file, readPngText(bytes));
    }
    case "image/webp": {
      return readLosslessMetadata(file, readWebpPngText(bytes));
    }
    case "image/jpeg": {
      return {
        metadata: (await readJpegMetadata(buffer)) ?? {
          type: "none",
          value: "No metadata found.",
        },
        problems: [],
      };
    }
    default: {
      throw new Error(
        `unsupported file type (${mimetype ?? "unknown"}); expected PNG, WebP or JPEG`,
      );
    }
  }
};
