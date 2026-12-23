import "server-only";
import { z } from "zod";
import { demoOutlets, demoReports, isDemoMode } from "./demo-data";
import { aiLabelsSchema } from "./labels";
import { createSupabaseServer, PHOTO_BUCKET } from "./supabase-server";
import type {
  Outlet,
  PublicReport,
  PublicReportsResponse,
  Report,
} from "./types";

/** For demo data. Copies the public fields one by one, so a private field can't slip through. */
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
        photo_url: null, // Demo reports have no photo.
      },
    ];
  });
}

/** Used by GET /api/public/reports and by the pages. Throws if it can't load. */
export async function getPublicReports(): Promise<PublicReportsResponse> {
  if (isDemoMode()) {
    return { demo: true, reports: toPublicReports(demoReports, demoOutlets) };
  }
  return { demo: false, reports: await readApprovedReports() };
}

/** Long enough to look at the map. After this, the page needs a reload. */
const PHOTO_LINK_SECONDS = 60 * 60;

/** Only what the public may see, plus photo_path to make the link. */
const approvedRowSchema = z.object({
  id: z.string(),
  lat: z.number(),
  lng: z.number(),
  taken_at: z.string(),
  final_labels: aiLabelsSchema,
  photo_path: z.string(),
  outlets: z.object({ code: z.string() }).nullable(),
});

async function readApprovedReports(): Promise<PublicReport[]> {
  const supabase = createSupabaseServer();
  const { data, error } = await supabase
    .from("reports")
    .select("id, lat, lng, taken_at, final_labels, photo_path, outlets(code)")
    .eq("status", "approved") // The secret key skips all access rules. Never remove this.
    .order("taken_at", { ascending: false });
  if (error) throw new Error(`Reading reports failed: ${error.message}`);

  const rows = data.flatMap((row) => {
    const checked = approvedRowSchema.safeParse(row);
    if (checked.success) return [checked.data];
    console.error(`Approved report ${row.id} is not shown: its data is not valid`);
    return [];
  });

  const links = await signPhotoLinks(rows.map((row) => row.photo_path));
  return rows.map((row) => ({
    id: row.id,
    outlet_code: row.outlets?.code ?? null,
    lat: row.lat,
    lng: row.lng,
    taken_at: row.taken_at,
    final_labels: row.final_labels,
    photo_url: links.get(row.photo_path) ?? null,
  }));
}

/** A report without a link is still shown, so this logs problems and doesn't throw. */
async function signPhotoLinks(paths: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (paths.length === 0) return links;
  const { data, error } = await createSupabaseServer()
    .storage.from(PHOTO_BUCKET)
    .createSignedUrls(paths, PHOTO_LINK_SECONDS);
  if (error) {
    console.error("Making photo links failed:", error.message);
    return links;
  }
  for (const { path, signedUrl, error: linkError } of data) {
    if (path && signedUrl && !linkError) links.set(path, signedUrl);
    else console.error(`No photo link for ${path}: ${linkError}`);
  }
  return links;
}
