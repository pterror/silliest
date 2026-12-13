import { unzlibSync } from "fflate";

const latin1 = new TextDecoder("latin1");
const utf8 = new TextDecoder();
const ascii = (bytes: Uint8Array) => String.fromCharCode(...bytes);

const PNG_SIGNATURE_LENGTH = 8;

/**
 * Text chunks (`tEXt`, `zTXt`, `iTXt`) of a PNG chunk sequence, up to `IEND`:
 * keyword -> text. A repeated keyword resolves to its last occurrence.
 * Chunks that can't be decoded are skipped.
 */
const readTextChunks = (chunks: Uint8Array): Record<string, string> => {
  const view = new DataView(chunks.buffer, chunks.byteOffset, chunks.length);
  const text: Record<string, string> = {};
  let offset = 0;
  while (offset + 12 <= chunks.length) {
    const length = view.getUint32(offset);
    const type = ascii(chunks.subarray(offset + 4, offset + 8));
    if (type === "IEND" || offset + 12 + length > chunks.length) break;
    const data = chunks.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    const nul = data.indexOf(0);
    if (nul < 0) continue;
    const keyword = latin1.decode(data.subarray(0, nul));
    try {
      if (type === "tEXt") {
        text[keyword] = latin1.decode(data.subarray(nul + 1));
      } else if (type === "zTXt") {
        text[keyword] = latin1.decode(unzlibSync(data.subarray(nul + 2)));
      } else if (type === "iTXt") {
        const compressed = data[nul + 1] === 1;
        const languageEnd = data.indexOf(0, nul + 3);
        const translatedEnd = data.indexOf(0, languageEnd + 1);
        if (languageEnd < 0 || translatedEnd < 0) continue;
        const body = data.subarray(translatedEnd + 1);
        text[keyword] = utf8.decode(compressed ? unzlibSync(body) : body);
      }
    } catch (error) {
      console.error(`Could not decode PNG ${type} chunk '${keyword}'`, error);
    }
  }
  return text;
};

/** Text chunks of a PNG file. */
export const readPngText = (png: Uint8Array) =>
  readTextChunks(png.subarray(PNG_SIGNATURE_LENGTH));

/**
 * chub-mirrorer converts PNGs to WebP and keeps the source PNG's non-pixel
 * chunks verbatim, as a PNG chunk sequence, in this RIFF chunk at the end of
 * an extended-format WebP.
 */
const PNG_CHUNKS_FOURCC = "PNGC";

/** Text chunks a WebP carries in a `PNGC` chunk; empty when it has none. */
export const readWebpPngText = (webp: Uint8Array): Record<string, string> => {
  const view = new DataView(webp.buffer, webp.byteOffset, webp.length);
  let offset = 12;
  while (offset + 8 <= webp.length) {
    const fourcc = ascii(webp.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    const data = webp.subarray(offset + 8, offset + 8 + length);
    if (fourcc === PNG_CHUNKS_FOURCC) return readTextChunks(data);
    offset += 8 + length + (length & 1);
  }
  return {};
};
