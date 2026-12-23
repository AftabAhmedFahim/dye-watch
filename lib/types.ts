import { z } from "zod";
import { aiLabelsSchema, type AiLabels } from "./labels";

/** Reports must be inside this box (ARCHITECTURE.md section 5). */
export const DHAKA_AREA = {
  minLat: 23.5,
  maxLat: 24.1,
  minLng: 90.2,
  maxLng: 90.7,
} as const;

/** Two letters and three numbers, such as BG-001. Never a factory name. */
export const OUTLET_CODE_PATTERN = /^[A-Z]{2}-\d{3}$/;

/** A row in the `outlets` table. */
export type Outlet = {
  id: string;
  code: string;
  river: string;
  lat: number;
  lng: number;
  created_at: string;
  /** Only on test data. The database has no such column. */
  demo?: true;
};

/** A row in the `reports` table. Server only: it holds private fields. */
export type Report = {
  id: string;
  outlet_id: string | null;
  lat: number;
  lng: number;
  taken_at: string;
  note: string | null;
  photo_path: string;
  photo_hash: string;
  /** Exactly what Gemini returned. Never change it after saving. */
  ai_labels: AiLabels | null;
  ai_model: string | null;
  ai_status: "pending" | "done" | "failed";
  /** What the reviewer accepted. */
  final_labels: AiLabels | null;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  /** Only on test data. The database has no such column. */
  demo?: true;
};

/** The only fields that may be public. Don't add to this without asking. */
export type PublicReport = {
  id: string;
  outlet_code: string | null;
  lat: number;
  lng: number;
  taken_at: string;
  final_labels: AiLabels;
  /** A short-lived signed link, or null if there is no photo. */
  photo_url: string | null;
};

/** The answer from GET /api/public/reports. */
export type PublicReportsResponse = {
  /** True when every report in the list is made-up test data. */
  demo: boolean;
  reports: PublicReport[];
};

const newOutletSchema = z.strictObject({
  code: z.string().regex(OUTLET_CODE_PATTERN),
  lat: z.number().min(DHAKA_AREA.minLat).max(DHAKA_AREA.maxLat),
  lng: z.number().min(DHAKA_AREA.minLng).max(DHAKA_AREA.maxLng),
});

/** The body of POST /api/review/[id]. */
export const reviewActionSchema = z.discriminatedUnion("action", [
  z
    .strictObject({
      action: z.literal("approve"),
      final_labels: aiLabelsSchema,
      outlet_id: z.uuid().optional(),
      new_outlet: newOutletSchema.optional(),
    })
    .refine((body) => !(body.outlet_id && body.new_outlet), {
      message: "Send outlet_id or new_outlet, not both.",
    }),
  z.strictObject({
    action: z.literal("reject"),
    final_labels: aiLabelsSchema.optional(),
  }),
]);

export type ReviewAction = z.infer<typeof reviewActionSchema>;

/** One satellite date. Rejected dates stay in the list, with null ratios. */
const riverColourPointSchema = z.discriminatedUnion("status", [
  z.object({
    date: z.iso.date(),
    status: z.literal("used"),
    kept: z.number(),
    ratio: z.number(),
    upstream: z.number(),
  }),
  z.object({
    date: z.iso.date(),
    status: z.literal("rejected_haze"),
    kept: z.number(),
    ratio: z.null(),
    upstream: z.null(),
  }),
]);

/** The shape of data/river_colour.json (ARCHITECTURE.md section 7). */
export const riverColourSchema = z.object({
  stretch: z.string(),
  made_at: z.iso.datetime(),
  credit: z.string(),
  /** True until our own script has replaced the first run. */
  first_run: z.boolean().optional(),
  note: z.string().optional(),
  points: z.array(riverColourPointSchema),
});

export type RiverColour = z.infer<typeof riverColourSchema>;
export type RiverColourPoint = RiverColour["points"][number];
