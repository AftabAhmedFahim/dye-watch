import "server-only";
import type { AiLabels } from "./labels";
import type { Outlet, Report } from "./types";

// MADE-UP TEST DATA. None of these reports happened.
// The pins are in the middle of the river, so that they don't point at anyone's property.
// Pages must use getPublicReports(), which returns the approved ones only.

export function isDemoMode(): boolean {
  return process.env.USE_DEMO_DATA === "true";
}

const outletId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const reportId = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;

function labels(changes: Partial<AiLabels>): AiLabels {
  return {
    is_water_scene: true,
    water_colour: "cannot_tell",
    foam: "none",
    outlet_visible: true,
    people_visible: false,
    confidence: "medium",
    reason: "Demo data. Not a real photo.",
    ...changes,
  };
}

export const demoOutlets: Outlet[] = [
  { n: 1, lat: 23.684, lng: 90.4316 },
  { n: 2, lat: 23.675, lng: 90.4412 },
  { n: 3, lat: 23.665, lng: 90.4508 },
].map(({ n, lat, lng }) => ({
  id: outletId(n),
  code: `BG-00${n}`,
  river: "Buriganga",
  lat,
  lng,
  created_at: "2026-12-20T04:00:00Z",
  demo: true,
}));

const shared = {
  note: "Demo note. Not from a real person.",
  photo_path: "demo/no-photo.jpg",
  ai_model: "demo",
  reviewed_by: null,
  demo: true,
} as const;

export const demoReports: Report[] = [
  {
    ...shared,
    id: reportId(1),
    outlet_id: outletId(1),
    lat: 23.6841,
    lng: 90.4315,
    taken_at: "2026-12-20T05:10:00Z",
    created_at: "2026-12-20T05:12:00Z",
    photo_hash: "demo-1",
    ai_status: "done",
    ai_labels: labels({ water_colour: "unnatural_dye", foam: "some" }),
    final_labels: labels({ water_colour: "unnatural_dye", foam: "some" }),
    status: "approved",
    reviewed_at: "2026-12-20T09:00:00Z",
  },
  {
    // The reviewer corrected the AI here: brown_silt became black_grey.
    ...shared,
    id: reportId(2),
    outlet_id: outletId(2),
    lat: 23.6751,
    lng: 90.4411,
    taken_at: "2026-12-21T04:30:00Z",
    created_at: "2026-12-21T04:33:00Z",
    photo_hash: "demo-2",
    ai_status: "done",
    ai_labels: labels({ water_colour: "brown_silt", confidence: "low" }),
    final_labels: labels({ water_colour: "black_grey", confidence: "low" }),
    status: "approved",
    reviewed_at: "2026-12-21T08:00:00Z",
  },
  {
    // Gemini failed here, so the reviewer added the labels by hand.
    ...shared,
    id: reportId(3),
    outlet_id: outletId(3),
    lat: 23.6651,
    lng: 90.4507,
    taken_at: "2026-12-21T06:00:00Z",
    created_at: "2026-12-21T06:04:00Z",
    photo_hash: "demo-3",
    ai_status: "failed",
    ai_labels: null,
    final_labels: labels({ water_colour: "cannot_tell", outlet_visible: "cannot_tell" }),
    status: "approved",
    reviewed_at: "2026-12-21T08:10:00Z",
  },
  {
    ...shared,
    id: reportId(4),
    outlet_id: null,
    lat: 23.6839,
    lng: 90.4318,
    taken_at: "2026-12-22T03:45:00Z",
    created_at: "2026-12-22T03:47:00Z",
    photo_hash: "demo-4",
    ai_status: "done",
    ai_labels: labels({ water_colour: "black_grey", foam: "heavy", confidence: "high" }),
    final_labels: null,
    status: "pending",
    reviewed_at: null,
  },
  {
    ...shared,
    id: reportId(5),
    outlet_id: null,
    lat: 23.6749,
    lng: 90.4414,
    taken_at: "2026-12-22T07:20:00Z",
    created_at: "2026-12-22T07:21:00Z",
    photo_hash: "demo-5",
    ai_status: "failed",
    ai_labels: null,
    final_labels: null,
    status: "pending",
    reviewed_at: null,
  },
  {
    ...shared,
    id: reportId(6),
    outlet_id: null,
    lat: 23.6649,
    lng: 90.451,
    taken_at: "2026-12-22T08:00:00Z",
    created_at: "2026-12-22T08:02:00Z",
    photo_hash: "demo-6",
    ai_status: "done",
    ai_labels: labels({ is_water_scene: false, outlet_visible: false, people_visible: true }),
    final_labels: null,
    status: "rejected",
    reviewed_at: "2026-12-22T09:30:00Z",
  },
];
