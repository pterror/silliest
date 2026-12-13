// See https://github.com/malfoyslastname/character-card-spec-v2/blob/main/spec_v2.md
import { z } from "zod/v4";

/**
 * An object schema for card data that keeps the keys its shape doesn't list,
 * so a card read and written back loses nothing. Its type lists only the
 * known keys; like any TypeScript object type, it allows others at runtime.
 */
const cardObject = <Shape extends z.core.$ZodLooseShape>(shape: Shape) =>
  z.looseObject(shape) as unknown as z.ZodObject<Shape>;

export type TavernCardExtensionDepthPrompt = z.infer<
  typeof TavernCardExtensionDepthPrompt
>;
export const TavernCardExtensionDepthPrompt = z.object({
  depth: z.number(),
  prompt: z.string(),
});

export type TavernCardExtensionChubExpressionName = z.infer<
  typeof TavernCardExtensionChubExpressionName
>;
export const TavernCardExtensionChubExpressionName = z.literal([
  "joy",
  "fear",
  "love",
  "anger",
  "grief",
  "pride",
  "caring",
  "desire",
  "relief",
  "disgust",
  "neutral",
  "remorse",
  "sadness",
  "approval",
  "optimism",
  "surprise",
  "amusement",
  "annoyance",
  "confusion",
  "curiosity",
  "gratitude",
  "admiration",
  "excitement",
  "disapproval",
  "nervousness",
  "realization",
  "embarrassment",
  "disappointment",
]);

export type TavernCardExtensionChubExpressions = z.infer<
  typeof TavernCardExtensionChubExpressions
>;
export const TavernCardExtensionChubExpressions = z.object({
  version: z.string(),
  compressed: z.string(),
  is_default: z.boolean(),
  expressions: z.record(z.string(), z.string()),
});

export type TavernCardExtensionChubRelatedLorebook = z.infer<
  typeof TavernCardExtensionChubRelatedLorebook
>;
export const TavernCardExtensionChubRelatedLorebook = z.object({
  id: z.number(),
  // Never observed populated (always null in samples so far) - the actual lorebook content is
  // fetched separately via `path` (through the V4 git API), not inlined here. Left permissive
  // rather than asserting null in case Chub does inline it in some cases.
  book: z.unknown().nullable(),
  path: z.string(),
  version: z.string(),
  commit_ref: z.string(),
});

export type TavernCardExtensionChub = z.infer<typeof TavernCardExtensionChub>;
export const TavernCardExtensionChub = z.object({
  background_image: z.union([z.string(), z.null()]).optional(),
  custom_css: z.union([z.string(), z.null()]).optional(),
  expressions: z
    .union([TavernCardExtensionChubExpressions, z.null()])
    .optional(),
  alt_expressions: z.record(z.string(), z.string()).optional(),
  extensions: z.array(z.unknown()).optional(),
  full_path: z.string(),
  id: z.number(),
  preset: z.unknown().optional(),
  related_lorebooks: z.array(TavernCardExtensionChubRelatedLorebook).optional(),
});

export type TavernCardV1 = z.infer<typeof TavernCardV1>;
export const TavernCardV1 = cardObject({
  name: z.string(),
  description: z.string(),
  personality: z.string(),
  scenario: z.string(),
  first_mes: z.string(),
  mes_example: z.string(),
});

export type CharacterBookEntry = z.infer<typeof CharacterBookEntry>;
export const CharacterBookEntry = cardObject({
  keys: z.array(z.string()).readonly(),
  content: z.string(),
  extensions: z.record(z.string(), z.unknown()).readonly(),
  enabled: z.boolean(),
  insertion_order: z.number(), // if two entries inserted, lower "insertion order" = inserted higher
  case_sensitive: z.optional(z.boolean()),

  // FIELDS WITH NO CURRENT EQUIVALENT IN SILLY
  name: z.optional(z.string()), // not used in prompt engineering
  priority: z.optional(z.number()), // if token budget reached, lower priority value = discarded first

  // FIELDS WITH NO CURRENT EQUIVALENT IN AGNAI
  id: z.optional(z.number()), // not used in prompt engineering
  comment: z.optional(z.string()), // not used in prompt engineering
  selective: z.optional(z.boolean()), // if `true`, require a key from both `keys` and `secondary_keys` to trigger the entry
  secondary_keys: z.optional(z.array(z.string()).readonly()), // see field `selective`. ignored if selective == false
  constant: z.optional(z.boolean()), // if true, always inserted in the prompt (within budget limit)
  position: z.optional(z.literal(["", "before_char", "after_char"])), // whether the entry is placed before or after the character defs
}).readonly();

export type CharacterBook = z.infer<typeof CharacterBook>;
export const CharacterBook = cardObject({
  name: z.optional(z.string()),
  description: z.optional(z.string()),
  scan_depth: z.optional(z.number()), // agnai: "Memory: Chat History Depth"
  token_budget: z.optional(z.number()), // agnai: "Memory: Context Limit"
  recursive_scanning: z.optional(z.boolean()), // no agnai equivalent. whether entry content can trigger other entries
  extensions: z.record(z.string(), z.unknown()),
  entries: z.array(CharacterBookEntry).readonly(),
}).readonly();

export type TavernCardV2Extensions = z.infer<typeof TavernCardV2Extensions>;
export const TavernCardV2Extensions = z
  .object({
    depth_prompt: TavernCardExtensionDepthPrompt.optional(),
    chub: TavernCardExtensionChub.optional(),
  })
  .and(z.record(z.string(), z.unknown()));

export type TavernCardV2Data = z.infer<typeof TavernCardV2Data>;
export const TavernCardV2Data = cardObject({
  name: z.string(),
  description: z.string(),
  personality: z.string(),
  scenario: z.string(),
  first_mes: z.string(),
  mes_example: z.string(),

  // New fields start here
  creator_notes: z.string(),
  system_prompt: z.string(),
  post_history_instructions: z.string(),
  alternate_greetings: z.array(z.string()).readonly(),
  character_book: CharacterBook.optional(),

  // May 8th additions
  tags: z.array(z.string()).readonly(),
  creator: z.string(),
  character_version: z.string(),
  extensions: TavernCardV2Extensions,
}).readonly();

export type TavernCardV2 = z.infer<typeof TavernCardV2>;
export const TavernCardV2 = cardObject({
  spec: z.literal("chara_card_v2"),
  spec_version: z.literal("2.0"), // May 8th addition
  data: TavernCardV2Data,
}).readonly();

/**
 * The parts of a V3 card that this site edits; the rest is kept as it is.
 * See https://github.com/kwaroran/character-card-spec-v3/blob/main/SPEC_V3.md
 */
export type TavernCardV3 = z.infer<typeof TavernCardV3>;
export const TavernCardV3 = cardObject({
  spec: z.literal("chara_card_v3"),
  spec_version: z.string(),
  data: cardObject({
    name: z.string(),
    description: z.string(),
    tags: z.array(z.string()).readonly(),
    character_book: cardObject({
      entries: z
        .array(
          cardObject({
            name: z.optional(z.string()),
            comment: z.optional(z.string()),
          }).readonly(),
        )
        .readonly(),
    })
      .readonly()
      .nullish(),
  }).readonly(),
}).readonly();

export type TavernCard = z.infer<typeof TavernCard>;
// V2 first: a union takes the first option that parses, and V2 cards usually
// repeat the V1 fields at the top level, so they also parse as V1.
export const TavernCard = z.union([TavernCardV2, TavernCardV1]);
