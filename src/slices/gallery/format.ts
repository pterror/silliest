import { parseFromBase64, serializeToBase64 } from "../../lib/deflate";
import { Gallery, type GalleryItem } from "./types";

export function newEmptyGallery(): Gallery {
  return { items: [] };
}

export function newEmptyGalleryItem(): GalleryItem {
  return {};
}

export async function parseGalleryFromBase64(base64: string): Promise<Gallery> {
  return parseFromBase64<Gallery>(base64, Gallery);
}

export async function serializeGalleryToBase64(
  gallery: Gallery,
): Promise<string> {
  return serializeToBase64<Gallery>(gallery);
}

export type GalleryMediaType = NonNullable<GalleryItem["type"]>;

/** Items without a type are images. */
export const mediaType = (item: GalleryItem): GalleryMediaType =>
  item.type ?? "image";

/**
 * How an item looks at preview size: `still`, an image to show (the
 * thumbnail, or an image item's own image), and `player`, the item's audio or
 * video. A video shows its thumbnail as its poster rather than as a still.
 */
export interface GalleryItemPreviewMedia {
  readonly still?: string;
  readonly player?: {
    readonly type: "video" | "audio";
    readonly src: string;
    readonly poster?: string;
  };
}

export function previewMedia(item: GalleryItem): GalleryItemPreviewMedia {
  const type = mediaType(item);
  const thumbnail = item.thumbnailUrl || undefined;
  const url = item.url || undefined;
  if (type === "image" || !url) {
    const still = thumbnail ?? (type === "image" ? url : undefined);
    return still === undefined ? {} : { still };
  }
  if (type === "video") {
    return {
      player: { type, src: url, ...(thumbnail && { poster: thumbnail }) },
    };
  }
  return {
    ...(thumbnail && { still: thumbnail }),
    player: { type, src: url },
  };
}
