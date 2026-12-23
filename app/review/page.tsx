import type { Metadata } from "next";
import Image from "next/image";
import { createSupabaseServer } from "@/lib/supabase-server";
import { aiLabelsSchema } from "@/lib/labels";
import { checkReviewerAuth, nextOutletCode } from "./auth";
import { signInReviewer, signOutReviewer } from "./actions";
import { ReviewControls } from "./review-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review | Dye Watch" };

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
      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">Reviewer sign-in</h1>
        <p className="mt-2 text-slate-700">Only invited reviewers can open the report queue.</p>
        {(params.error || authError) && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-900">{authError || params.error}</p>}
        <form action={signInReviewer} className="mt-6 space-y-4 rounded-xl border p-5">
          <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="username" required maxLength={254} className="mt-1 block w-full rounded border p-2" /></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" required className="mt-1 block w-full rounded border p-2" /></label>
          <button className="w-full rounded bg-slate-900 px-4 py-2 font-medium text-white">Sign in</button>
        </form>
        <p className="mt-4 text-sm text-slate-600">Reviewer accounts are created by the project team.</p>
      </main>
    );
  }

  let supabase;
  try {
    supabase = createSupabaseServer();
  } catch {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold">Review reports</h1>
        <p role="alert" className="mt-4 rounded bg-red-50 p-4 text-red-900">Database access is not configured on the server. Ask the project lead to set the server environment values.</p>
        <form action={signOutReviewer} className="mt-4"><button className="rounded border px-4 py-2">Sign out</button></form>
      </main>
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
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-medium text-slate-600">Dye Watch · reviewer area</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Review reports</h1><p className="mt-2 text-slate-700">Check each report before it can appear on the public map.</p></div>
        <form action={signOutReviewer}><button className="rounded border px-4 py-2">Sign out</button></form>
      </header>
      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading" className="mb-4 text-xl font-semibold">Pending reports <span className="text-base font-normal text-slate-600">· oldest first</span></h2>
        {reportError && <p role="alert" className="rounded bg-red-50 p-4 text-red-900">Could not load the review queue.</p>}
        {outletError && <p role="alert" className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-950">Could not load existing outlets. You can still reject reports or retry.</p>}
        {!reportError && queue.length === 0 && <p className="rounded-xl border p-5 text-slate-700">There are no pending reports.</p>}
        <div className="space-y-5">
          {queue.map((report) => {
            const labels = aiLabelsSchema.safeParse(report.ai_labels);
            const mapUrl = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(report.lat)}&mlon=${encodeURIComponent(report.lng)}#map=16/${encodeURIComponent(report.lat)}/${encodeURIComponent(report.lng)}`;
            return <article key={report.id} className="rounded-xl border border-slate-300 bg-white p-5 shadow-sm">
              <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(16rem,0.8fr)]">
                <div>
                  {report.photoUrl ? <a href={report.photoUrl} target="_blank" rel="noreferrer"><Image src={report.photoUrl} alt="Submitted report" width={1200} height={900} unoptimized className="max-h-80 w-full rounded-lg object-contain" /></a> : <p className="rounded bg-amber-50 p-4 text-sm">Photo link is unavailable. Check private storage.</p>}
                  <p className="mt-3 text-sm"><strong>Photo time:</strong> {new Date(report.taken_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Dhaka)</p>
                  <p className="mt-1 break-words text-sm"><strong>Note:</strong> {report.note || "No note"}</p>
                  <a className="mt-2 inline-block text-sm font-medium text-blue-800 underline" href={mapUrl} target="_blank" rel="noreferrer">Open pin on map</a>
                  <iframe title="Report pin map" className="mt-2 h-48 w-full rounded-lg border" loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${report.lng - 0.008}%2C${report.lat - 0.006}%2C${report.lng + 0.008}%2C${report.lat + 0.006}&layer=mapnik&marker=${report.lat}%2C${report.lng}`} />
                  <p className="mt-1 text-xs text-slate-600">© OpenStreetMap contributors</p>
                </div>
                <div>
                  <h3 className="font-semibold">AI labels</h3>
                  {report.ai_status === "failed" || !labels.success ? <p className="mt-2 rounded bg-amber-50 p-3 text-sm text-amber-950">AI check failed. Fill in the labels below.</p> : <dl className="mt-2 space-y-1 text-sm">{Object.entries(labels.data).map(([key, value]) => <div key={key}><dt className="inline font-medium">{key.replaceAll("_", " ")}: </dt><dd className="inline">{String(value)}</dd></div>)}</dl>}
                  {report.ai_status === "failed" && <p className="mt-2 text-xs text-slate-600">No AI labels were saved.</p>}
                </div>
              </div>
              <ReviewControls reportId={report.id} outlets={outlets ?? []} nextOutletCode={outletError ? undefined : suggestedNextCode} initialLabels={labels.success ? labels.data : null} />
            </article>;
          })}
        </div>
      </section>
      <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">Photos showing people cannot be approved. Cropping is not available yet; reject the report.</p>
    </main>
  );
}
