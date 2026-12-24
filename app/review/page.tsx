import type { Metadata } from "next";
import Image from "next/image";
import { createSupabaseServer } from "@/lib/supabase-server";
import { aiLabelsSchema, FOAM_TEXT, WATER_COLOUR_TEXT, type AiLabels } from "@/lib/labels";
import { checkReviewerAuth, nextOutletCode } from "./auth";
import { signInReviewer, signOutReviewer } from "./actions";
import { ReviewControls } from "./review-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review | Dye Watch" };

function plainWord(value: boolean | string): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const words = value.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The AI labels in plain words. For the screen only, nothing here is saved. */
function labelRows(labels: AiLabels): Array<[string, string]> {
  return [
    ["Water scene", plainWord(labels.is_water_scene)],
    ["Person visible", plainWord(labels.people_visible)],
    ["Water colour", WATER_COLOUR_TEXT[labels.water_colour]],
    ["Foam", FOAM_TEXT[labels.foam]],
    ["Outlet visible", plainWord(labels.outlet_visible)],
    ["Confidence", plainWord(labels.confidence)],
    ["Reason", labels.reason],
  ];
}

type SearchParams = Promise<{ error?: string }>;

export default async function ReviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  let reviewer = null;
  let authError = "";
  try {
    const authResult = await checkReviewerAuth();
    if (authResult.ok) {
      reviewer = authResult.reviewer;
    } else if (authResult.reason === "forbidden") {
      authError = "This account cannot review reports. Sign in with an invited reviewer email.";
    }
  } catch {
    authError = "Reviewer sign-in is not configured. Ask the project lead to set the server environment values.";
  }

  if (!reviewer) {
    return (
      <div className="mx-auto max-w-md sm:py-6">
        <h1 className="text-3xl font-bold tracking-tight">Reviewer sign-in</h1>
        <p className="mt-2 text-muted">Only invited reviewers can open the report queue.</p>
        {(params.error || authError) && <p role="alert" className="notice-alert mt-4">{authError || params.error}</p>}
        <form action={signInReviewer} className="panel mt-6 space-y-4 p-4 sm:p-5">
          <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="username" required maxLength={254} className="field mt-1" /></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" required className="field mt-1" /></label>
          <button className="btn btn-primary w-full text-base">Sign in</button>
        </form>
        <p className="mt-4 text-sm text-muted">Reviewer accounts are created by the project team.</p>
      </div>
    );
  }

  let supabase;
  try {
    supabase = createSupabaseServer();
  } catch {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight">Review reports</h1>
        <p role="alert" className="notice-alert mt-4">Database access is not configured on the server. Ask the project lead to set the server environment values.</p>
        <form action={signOutReviewer} className="mt-4"><button className="btn btn-secondary">Sign out</button></form>
      </div>
    );
  }

  const [{ data: reports, error: reportError }, { data: outlets, error: outletError }] = await Promise.all([
    supabase.from("reports").select("id, lat, lng, taken_at, note, photo_path, ai_labels, ai_status, status, created_at").eq("status", "pending").order("created_at", { ascending: true }),
    supabase.from("outlets").select("id, code").order("code", { ascending: true }),
  ]);
  const suggestedNextCode = nextOutletCode((outlets ?? []).map((outlet) => outlet.code));

  const queue = await Promise.all((reports ?? []).map(async (report) => {
    const { data } = await supabase.storage.from("report-photos").createSignedUrl(report.photo_path, 300);
    return { ...report, photoUrl: data?.signedUrl ?? null };
  }));

  return (
    <div>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-medium text-muted">Dye Watch · reviewer area</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Review reports</h1><p className="mt-2 text-muted">Check each report before it can appear on the public map.</p></div>
        <form action={signOutReviewer}><button className="btn btn-secondary">Sign out</button></form>
      </header>
      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading" className="mb-4 text-xl font-bold">Pending reports <span className="text-base font-normal text-muted">· oldest first</span></h2>
        {reportError && <p role="alert" className="notice-alert">Could not load the review queue.</p>}
        {outletError && <p role="alert" className="notice-alert mb-4">Could not load existing outlets. You can still reject reports or retry.</p>}
        {!reportError && queue.length === 0 && <p className="panel p-5 text-muted">There are no pending reports.</p>}
        <div className="space-y-5">
          {queue.map((report) => {
            const labels = aiLabelsSchema.safeParse(report.ai_labels);
            const mapUrl = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(report.lat)}&mlon=${encodeURIComponent(report.lng)}#map=16/${encodeURIComponent(report.lat)}/${encodeURIComponent(report.lng)}`;
            return <article key={report.id} className="panel p-4 sm:p-5">
              <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
                <div>
                  {report.photoUrl ? <a href={report.photoUrl} target="_blank" rel="noreferrer"><Image src={report.photoUrl} alt="Submitted report" width={1200} height={900} unoptimized className="max-h-80 w-full rounded-lg object-contain" /></a> : <p className="notice-alert">Photo link is unavailable. Check private storage.</p>}
                  <p className="mt-3 text-sm"><strong>Photo time:</strong> {new Date(report.taken_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Dhaka)</p>
                  <p className="mt-1 break-words text-sm"><strong>Note:</strong> {report.note || "No note"}</p>
                  <a className="back-link underline" href={mapUrl} target="_blank" rel="noreferrer">Open pin on map</a>
                  <iframe title="Report pin map" className="h-48 w-full rounded-lg border border-line" loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${report.lng - 0.008}%2C${report.lat - 0.006}%2C${report.lng + 0.008}%2C${report.lat + 0.006}&layer=mapnik&marker=${report.lat}%2C${report.lng}`} />
                  <p className="mt-1 text-xs text-muted">© OpenStreetMap contributors</p>
                </div>
                <div>
                  <h3 className="text-lg font-bold">AI labels</h3>
                  {report.ai_status === "failed" || !labels.success ? <p className="notice-alert mt-2">AI check failed. Fill in the labels below.</p> : <dl className="mt-2 space-y-1 text-sm">{labelRows(labels.data).map(([name, text]) => <div key={name}><dt className="inline text-muted">{name}: </dt><dd className="inline font-medium">{text}</dd></div>)}</dl>}
                  {report.ai_status === "failed" && <p className="mt-2 text-xs text-muted">No AI labels were saved.</p>}
                </div>
              </div>
              <ReviewControls reportId={report.id} outlets={outlets ?? []} nextOutletCode={outletError ? undefined : suggestedNextCode} initialLabels={labels.success ? labels.data : null} />
            </article>;
          })}
        </div>
      </section>
      <p className="panel mt-6 p-4 text-sm">Photos showing people cannot be approved. Cropping is not available yet; reject the report.</p>
    </div>
  );
}
