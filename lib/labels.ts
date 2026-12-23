import { z } from "zod";

// The one shared list of label values, from PRD.md section 5.
// Import these. Don't retype them anywhere else.

export const WATER_COLOURS = [
  "clear",
  "brown_silt",
  "green",
  "black_grey",
  "unnatural_dye",
  "cannot_tell",
] as const;

export const FOAM_LEVELS = ["none", "some", "heavy", "cannot_tell"] as const;

export const CONFIDENCE_LEVELS = ["low", "medium", "high"] as const;

/** Checks Gemini's answer and the reviewer's corrections. */
export const aiLabelsSchema = z.strictObject({
  is_water_scene: z.boolean(),
  water_colour: z.enum(WATER_COLOURS),
  foam: z.enum(FOAM_LEVELS),
  // true, false or "cannot_tell". Compare with ===, because "cannot_tell" is truthy.
  // z.enum and not z.literal: Gemini's schema rules list "enum" but not "const".
  outlet_visible: z.union([z.boolean(), z.enum(["cannot_tell"])]),
  people_visible: z.boolean(),
  // The model's own guess. Show it as a word, never as a percentage.
  confidence: z.enum(CONFIDENCE_LEVELS),
  reason: z
    .string()
    .min(1)
    .max(500)
    .describe("One short sentence about what is visible"),
});

export type WaterColour = (typeof WATER_COLOURS)[number];
export type FoamLevel = (typeof FOAM_LEVELS)[number];
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];
export type AiLabels = z.infer<typeof aiLabelsSchema>;

/** Plain words for the screen. */
export const WATER_COLOUR_TEXT: Record<WaterColour, string> = {
  clear: "Clear",
  brown_silt: "Brown (mud or silt)",
  green: "Green",
  black_grey: "Black or grey",
  unnatural_dye: "Unnatural colour",
  cannot_tell: "Cannot tell",
};

export const FOAM_TEXT: Record<FoamLevel, string> = {
  none: "No foam",
  some: "Some foam",
  heavy: "Heavy foam",
  cannot_tell: "Cannot tell",
};
