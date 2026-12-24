import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BurigangaMapArt } from "@/components/buriganga-map-art";
import { LinkedLicenseText } from "@/components/linked-text";
import { RiverColourChart } from "@/components/river-colour-chart";
import { FOAM_TEXT, WATER_COLOUR_TEXT } from "@/lib/labels";
import { getPublicReports } from "@/lib/public-reports";
import { getRiverColour } from "@/lib/river-colour";
import {
  CONFIDENCE_TEXT,
  formatDhakaDateParts,
  outletVisibleText,
  parseReportReason,
} from "@/lib/river-palette";
import { OUTLET_CODE_PATTERN } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!OUTLET_CODE_PATTERN.test(id)) {
    return { title: "Outlet not found | Dye Watch" };
  }
  return { title: `Outlet ${id} | Dye Watch` };
}

export default async function OutletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!OUTLET_CODE_PATTERN.test(id)) notFound();

  const [publicData, riverColour] = await Promise.all([
    getPublicReports().catch((error: unknown) => {
      console.error("Could not load reports for outlet", id, error);
      return null;
    }),
    getRiverColour(),
  ]);

  const outletReports = publicData
    ? publicData.reports
        .filter((report) => report.outlet_code === id)
        .sort(
          (a, b) =>
            new Date(b.taken_at).getTime() - new Date(a.taken_at).getTime(),
        )
    : null;

  const latestReport = outletReports?.[0] ?? null;
  const heroPin = latestReport
    ? {
        lat: latestReport.lat,
        lng: latestReport.lng,
        isUnnaturalDye:
          latestReport.final_labels.water_colour === "unnatural_dye",
      }
    : undefined;

  return (
    <div className="flex flex-col">
      {/* Full-bleed Hero with zoomed Buriganga outlet pin */}
      <section className="relative overflow-hidden bg-hero pt-[72px]">
        {/* Desktop right-side river artwork spanning behind the header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block"
        >
          <BurigangaMapArt
            mode={heroPin ? "pin" : "plain"}
            pin={heroPin}
            fadeLeft
            className="ml-auto h-full w-[72%] object-cover"
          />
        </div>

        <div className="container-site relative z-10 pb-8 pt-6 lg:min-h-[410px] lg:pb-16 lg:pt-8">
          <Link href="/" className="back-link">
            <span aria-hidden="true">←</span>
            <span className="underline underline-offset-4">Back to map</span>
          </Link>

          <h1 className="mt-5 text-[38px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[50px]">
            Outlet {id}
          </h1>

          <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-[#3a4a45]">
            Buriganga river. A person checked each report below before it was
            shown here. Reports are leads, not proof.
          </p>

          <div className="mt-6">
            <Link href="/report" className="btn btn-primary px-7">
              Send a report
            </Link>
          </div>
        </div>

        {/* Mobile map strip below hero text */}
        <div className="relative h-[220px] w-full sm:h-[260px] lg:hidden">
          <BurigangaMapArt
            mode={heroPin ? "pin" : "plain"}
            pin={heroPin}
            className="h-full w-full"
          />
        </div>
      </section>

      {/* Approved report timeline */}
      <section aria-labelledby="timeline-heading" className="py-12 sm:py-16">
        <div className="container-site">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2
              id="timeline-heading"
              className="text-[28px] font-extrabold tracking-[-0.025em] text-ink sm:text-[34px]"
            >
              Approved report timeline
            </h2>
            {outletReports && (
              <p className="text-[13.5px] text-muted">
                {outletReports.length}{" "}
                {outletReports.length === 1
                  ? "approved report"
                  : "approved reports"}
              </p>
            )}
          </div>

          <div className="mt-4 border-t-[1.5px] border-ink" />

          {outletReports === null ? (
            <div role="alert" className="notice-alert mt-6 p-6 text-center">
              <p className="font-bold">
                Could not load reports. Please try again.
              </p>
            </div>
          ) : outletReports.length === 0 ? (
            <p className="mt-6 text-sm text-muted">
              No approved reports for outlet {id} yet.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {outletReports.map((report) => {
                const labels = report.final_labels;
                const isUnnaturalDye = labels.water_colour === "unnatural_dye";
                const dateParts = formatDhakaDateParts(report.taken_at);
                const parsedReason = parseReportReason(labels.reason);

                return (
                  <li key={report.id} className="py-8 sm:py-10">
                    <article className="grid gap-6 md:grid-cols-[160px_minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-cols-[200px_minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
                      {/* Column 1: Date & time */}
                      <div>
                        <time
                          dateTime={report.taken_at}
                          className="block text-[16px] font-bold text-ink"
                        >
                          {dateParts.date}
                        </time>
                        {dateParts.time && (
                          <p className="mt-0.5 text-[13.5px] text-muted">
                            {dateParts.time}
                          </p>
                        )}
                      </div>

                      {/* Column 2: Photo */}
                      <div>
                        {report.photo_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={report.photo_url}
                            alt={`Approved report photo for outlet ${id} on ${dateParts.full}`}
                            className="aspect-[16/10] w-full rounded-xl border border-[#e3eae6] object-cover"
                          />
                        ) : (
                          <div className="flex aspect-[16/10] w-full items-center justify-center rounded-xl border border-dashed border-line bg-hero/50 px-4 text-center text-xs text-muted">
                            {publicData?.demo
                              ? "Demo report (no photo)"
                              : "No photo attached"}
                          </div>
                        )}
                      </div>

                      {/* Column 3: Structured labels & description */}
                      <div>
                        {parsedReason.exampleNotice && (
                          <p className="mb-4 text-[13.5px] font-bold leading-snug text-ink">
                            {parsedReason.exampleNotice}
                          </p>
                        )}

                        <div>
                          <p className="text-[12px] text-muted">Water colour</p>
                          <p
                            className={`mt-1 flex items-center gap-2 text-[20px] font-extrabold leading-snug ${
                              isUnnaturalDye ? "text-alert" : "text-ink"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={
                                isUnnaturalDye
                                  ? "inline-block h-3.5 w-3.5 shrink-0 bg-alert"
                                  : "inline-block h-3.5 w-3.5 shrink-0 rounded-full bg-ink"
                              }
                            />
                            {WATER_COLOUR_TEXT[labels.water_colour]}
                          </p>
                        </div>

                        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-[14px]">
                          <div>
                            <dt className="text-[12px] text-muted">Foam</dt>
                            <dd className="mt-0.5 font-bold text-ink">
                              {FOAM_TEXT[labels.foam]}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[12px] text-muted">
                              Outlet seen
                            </dt>
                            <dd className="mt-0.5 font-bold text-ink">
                              {outletVisibleText(labels.outlet_visible)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[12px] text-muted">
                              AI confidence
                            </dt>
                            <dd className="mt-0.5 font-bold text-ink">
                              {CONFIDENCE_TEXT[labels.confidence]}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[12px] text-muted">Pin</dt>
                            <dd className="mt-0.5 font-bold tabular-nums text-ink">
                              {report.lat.toFixed(4)}, {report.lng.toFixed(4)}
                            </dd>
                          </div>
                        </dl>

                        {parsedReason.body && (
                          <p className="mt-5 text-[13px] leading-relaxed text-muted">
                            <LinkedLicenseText text={parsedReason.body} />
                          </p>
                        )}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {/* Satellite river colour section */}
      <section aria-labelledby="satellite-heading" className="pb-16 lg:pb-24">
        <div className="container-site">
          <h2
            id="satellite-heading"
            className="max-w-[20ch] text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[34px]"
          >
            The river&apos;s colour from satellite images
          </h2>
          <p className="mb-8 mt-3 max-w-[54ch] text-[15px] leading-relaxed text-muted">
            This shows how the river&apos;s colour changed along the Buriganga
            from Postogola to Pagla. It shows colour, not a chemical measurement
            or a source.
          </p>
          <RiverColourChart data={riverColour} />
        </div>
      </section>
    </div>
  );
}
