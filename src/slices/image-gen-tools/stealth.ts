import { gunzipSync } from "fflate";

/**
 * Reader for "stealth" metadata hidden in pixel low bits, as written by
 * NovelAI and the sd-webui stealth-pnginfo extension.
 *
 * Layout: pixels are read column-major (x outer, y inner). A 15-byte magic
 * picks the mode: `stealth_png*` stores one bit per pixel in the alpha LSB,
 * `stealth_rgb*` stores three bits per pixel in the R, G, B LSBs. Then comes
 * the payload length in bits (32-bit big-endian), then the payload, which is
 * gzip when the magic ends in `comp` and raw UTF-8 when it ends in `info`.
 */

const MAGIC_LENGTH = 15;

const MODES = {
  stealth_pnginfo: { channels: [3], compressed: false },
  stealth_pngcomp: { channels: [3], compressed: true },
  stealth_rgbinfo: { channels: [0, 1, 2], compressed: false },
  stealth_rgbcomp: { channels: [0, 1, 2], compressed: true },
} as const;

/**
 * @param rgba 8-bit RGBA pixels, row-major, unpremultiplied.
 * @returns the decoded payload text, or `undefined` when no stealth header
 *   is present.
 */
export const readStealthText = (
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): string | undefined => {
  for (const [magic, mode] of Object.entries(MODES)) {
    const reader = bitReader(rgba, width, height, mode.channels);
    if (reader.readString(MAGIC_LENGTH) !== magic) continue;
    const lengthBits = reader.readUint32();
    if (lengthBits % 8 !== 0 || lengthBits > reader.remaining()) {
      throw new Error(
        `Stealth payload length ${lengthBits} bits is invalid for a ${width}x${height} image`,
      );
    }
    const payload = reader.readBytes(lengthBits / 8);
    return new TextDecoder().decode(
      mode.compressed ? gunzipSync(payload) : payload,
    );
  }
  return undefined;
};

const bitReader = (
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  channels: readonly number[],
) => {
  const total = width * height * channels.length;
  let position = 0;
  const readBit = () => {
    const pixel = Math.floor(position / channels.length);
    const channel = channels[position % channels.length] ?? 0;
    const x = Math.floor(pixel / height);
    const y = pixel % height;
    position += 1;
    return (rgba[(y * width + x) * 4 + channel] ?? 0) & 1;
  };
  const readBytes = (count: number) => {
    const bytes = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit += 1) byte = (byte << 1) | readBit();
      bytes[i] = byte;
    }
    return bytes;
  };
  return {
    remaining: () => total - position,
    readBytes,
    readString: (count: number) =>
      count * 8 > total - position
        ? undefined
        : String.fromCharCode(...readBytes(count)),
    readUint32: () => {
      const [a = 0, b = 0, c = 0, d = 0] = readBytes(4);
      return ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
    },
  };
};
