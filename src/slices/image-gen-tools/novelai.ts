/** A character prompt in NovelAI V4+ multi-character prompting. */
export interface NovelaiCharacterCaption {
  char_caption: string;
  centers?: { x: number; y: number }[];
}

export interface NovelaiV4Prompt {
  caption?: {
    base_caption?: string;
    char_captions?: NovelaiCharacterCaption[];
  };
}

/**
 * Generation parameters from the `Comment` field. Only the fields the UI
 * reads are typed; NovelAI adds and renames fields between model versions.
 */
export interface NovelaiParameters {
  prompt?: string;
  uc?: string;
  v4_prompt?: NovelaiV4Prompt;
  v4_negative_prompt?: NovelaiV4Prompt;
  steps?: number;
  scale?: number;
  cfg_rescale?: number;
  seed?: number;
  sampler?: string;
  noise_schedule?: string;
  width?: number;
  height?: number;
  [key: string]: unknown;
}

export interface NovelaiMetadata {
  /** Text fields as NovelAI wrote them (`Description`, `Software`, `Source`, …). */
  fields: Record<string, string>;
  parameters: NovelaiParameters;
}

/**
 * Recognizes NovelAI metadata in a set of text fields: PNG text chunks, or
 * the JSON object NovelAI stores in stealth alpha bits. Both carry the same
 * fields, with the generation parameters as JSON in `Comment`.
 */
export const parseNovelaiFields = (
  fields: Record<string, string>,
): NovelaiMetadata | undefined => {
  if (fields.Software !== "NovelAI" || fields.Comment === undefined) {
    return undefined;
  }
  return {
    fields,
    parameters: JSON.parse(fields.Comment) as NovelaiParameters,
  };
};
