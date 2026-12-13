import { unzlibSync } from "fflate";
import { getMessageOrToString } from "../../lib/error";

const latin1 = new TextDecoder("latin1");
const utf8 = new TextDecoder();
const ascii = (bytes: Uint8Array) => String.fromCharCode(...bytes);

const PNG_SIGNATURE_LENGTH = 8;

export interface PngText {
  /** Keyword -> text. A repeated keyword resolves to its last occurrence. */
  readonly fields: Record<string, string>;
  /** Why each text chunk that couldn't be read was skipped. */
  readonly problems: readonly string[];
}

const TEXT_CHUNK_TYPES = new Set(["tEXt", "zTXt", "iTXt"]);

/** Decodes the text of a text chunk's `data`; throws if it is malformed. */
const decodeTextChunk = (
  type: string,
  data: Uint8Array,
): [keyword: string, text: string] => {
  const nul = data.indexOf(0);
  if (nul < 0) throw new Error("it has no keyword separator");
  const keyword = latin1.decode(data.subarray(0, nul));
  const decode = (): string => {
    if (type === "tEXt") return latin1.decode(data.subarray(nul + 1));
    if (type === "zTXt") {
      return latin1.decode(unzlibSync(data.subarray(nul + 2)));
    }
    const compressed = data[nul + 1] === 1;
    const languageEnd = data.indexOf(0, nul + 3);
    const translatedEnd =
      languageEnd < 0 ? -1 : data.indexOf(0, languageEnd + 1);
    if (translatedEnd < 0) throw new Error("its header is incomplete");
    const body = data.subarray(translatedEnd + 1);
    return utf8.decode(compressed ? unzlibSync(body) : body);
  };
  try {
    return [keyword, decode()];
  } catch (error) {
    throw new Error(`"${keyword}": ${getMessageOrToString(error)}`);
  }
};

/** Text chunks (`tEXt`, `zTXt`, `iTXt`) of a PNG chunk sequence, up to `IEND`. */
const readTextChunks = (chunks: Uint8Array): PngText => {
  const view = new DataView(chunks.buffer, chunks.byteOffset, chunks.length);
  const fields: Record<string, string> = {};
  const problems: string[] = [];
  let offset = 0;
  while (offset + 12 <= chunks.length) {
    const length = view.getUint32(offset);
    const type = ascii(chunks.subarray(offset + 4, offset + 8));
    if (type === "IEND") break;
    if (offset + 12 + length > chunks.length) {
      problems.push(`The ${type} chunk is cut off; the file may be truncated.`);
      break;
    }
    const data = chunks.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (!TEXT_CHUNK_TYPES.has(type)) continue;
    try {
      const [keyword, text] = decodeTextChunk(type, data);
      fields[keyword] = text;
    } catch (error) {
      problems.push(
        `Couldn't read a ${type} text chunk: ${getMessageOrToString(error)}`,
      );
    }
  }
  return { fields, problems };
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
export const readWebpPngText = (webp: Uint8Array): PngText => {
  const view = new DataView(webp.buffer, webp.byteOffset, webp.length);
  let offset = 12;
  while (offset + 8 <= webp.length) {
    const fourcc = ascii(webp.subarray(offset, offset + 4));
    const length = view.getUint32(offset + 4, true);
    const data = webp.subarray(offset + 8, offset + 8 + length);
    if (fourcc === PNG_CHUNKS_FOURCC) return readTextChunks(data);
    offset += 8 + length + (length & 1);
  }
  return { fields: {}, problems: [] };
};
