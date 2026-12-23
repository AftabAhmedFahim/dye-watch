import "server-only";
import { demoOutlets, demoReports, isDemoMode } from "./demo-data";
import type {
  Outlet,
  PublicReport,
  PublicReportsResponse,
  Report,
} from "./types";

/** Copies the public fields one by one, so a private field can't slip through. */
export function toPublicReports(
  reports: Report[],
  outlets: Outlet[],
): PublicReport[] {
  const codes = new Map(outlets.map((outlet) => [outlet.id, outlet.code]));
  return reports.flatMap((report) => {
    if (report.status !== "approved" || !report.final_labels) return [];
    return [
      {
        id: report.id,
        outlet_code: codes.get(report.outlet_id ?? "") ?? null,
        lat: report.lat,
        lng: report.lng,
        taken_at: report.taken_at,
        final_labels: report.final_labels,
        photo_url: null, // To do: a short-lived signed link for real photos.
      },
    ];
  });
}

/** Used by GET /api/public/reports and by the pages. Throws if it can't load. */
export async function getPublicReports(): Promise<PublicReportsResponse> {
  if (isDemoMode()) {
    return { demo: true, reports: toPublicReports(demoReports, demoOutlets) };
  }
  // To do: read approved reports from Supabase.
  throw new Error("Reading reports from the database is not built yet");
}
