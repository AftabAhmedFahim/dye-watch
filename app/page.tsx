import Link from "next/link";
import { BurigangaMapArt } from "@/components/buriganga-map-art";
import { LinkedLicenseText } from "@/components/linked-text";
import { OutletMap } from "@/components/outlet-map";
import { RiverColourChart } from "@/components/river-colour-chart";
import { FOAM_TEXT, WATER_COLOUR_TEXT } from "@/lib/labels";
import { getPublicReports } from "@/lib/public-reports";
import { getRiverColour } from "@/lib/river-colour";
import {
  CONFIDENCE_TEXT,
  formatSatelliteFullDate,
  outletVisibleText,
  parseReportReason,
} from "@/lib/river-palette";
import type { PublicReport } from "@/lib/types";

function pickExampleReport(reports: PublicReport[] | null): PublicReport | null {
  if (!reports || reports.length === 0) return null;
  const withPhotoAndDye = reports.find(
    (r) => r.photo_url && r.final_labels.water_colour === "unnatural_dye",
  );
  if (withPhotoAndDye) return withPhotoAndDye;
  const withPhoto = reports.find((r) => r.photo_url);
  return withPhoto ?? reports[0];
}

export default async function HomePage() {
  const [reports, riverColour] = await Promise.all([
    getPublicReports()
      .then((response) => response.reports)
      .catch((error: unknown) => {
        console.error("Could not load reports", error);
        return null;
      }),
    getRiverColour(),
  ]);

  const featured = pickExampleReport(reports);
  const featuredReason = featured
    ? parseReportReason(featured.final_labels.reason)
    : null;
  const featuredIsDye =
    featured?.final_labels.water_colour === "unnatural_dye";

  const points = riverColour?.points ?? [];
  const firstDateLabel =
    points.length > 0 ? formatSatelliteFullDate(points[0].date) : "12 October";
  const lastDateLabel =
    points.length > 0
      ? `${formatSatelliteFullDate(points[points.length - 1].date)} ${points[points.length - 1].date.slice(0, 4)}`
      : "21 December 2026";
  const hasRejected = points.some((p) => p.status === "rejected_haze");

  return (
    <div className="flex flex-col">
      {/* Full-bleed Hero with 12-band Buriganga river visualization */}
      <section className="relative overflow-hidden bg-hero pt-[72px]">
        {/* Desktop right-side river artwork spanning behind the header */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block"
        >
          <BurigangaMapArt
            mode="bands"
            points={points}
            viewBox="0 0 1000 920"
            fadeLeft
            className="ml-auto h-full w-[76%] object-cover"
          />
        </div>

        <div className="container-site relative z-10 flex flex-col justify-between pb-6 pt-6 lg:min-h-[640px] lg:pb-16 lg:pt-8">
          {/* Desktop top-right satellite key card */}
          <div className="hidden lg:flex lg:justify-end">
            <aside className="max-w-[272px] rounded-xl bg-white/95 p-4 shadow-[0_4px_20px_rgba(16,33,29,0.06)] backdrop-blur-xs">
              <p className="text-[13px] font-bold text-ink">
                First test area: the Buriganga, Dhaka
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                Each band is one satellite date, from {firstDateLabel} to{" "}
                {lastDateLabel}.
                {hasRejected ? " The hatched date was rejected for haze." : ""}
              </p>
            </aside>
          </div>

          {/* Main hero heading & CTA */}
          <div className="max-w-[540px] lg:mt-20">
            <h1 className="text-[38px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-[48px] lg:text-[54px]">
              Report suspected dye wastewater in rivers
            </h1>
            <p className="mt-4 max-w-[38ch] text-[16px] leading-[1.45] text-[#3a4a45] sm:text-[18px]">
              Dye Watch turns residents&apos; photos of drains and outlets into
              checked reports on a public map.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Link href="/report" className="btn btn-primary px-7">
                Send a report
              </Link>
              <p className="text-[14px] font-bold text-ink">
                A report is a lead, not proof.
              </p>
            </div>
          </div>

          {/* Mobile satellite key card */}
          <aside className="mt-6 rounded-xl bg-white/95 p-4 shadow-[0_2px_12px_rgba(16,33,29,0.05)] lg:hidden">
            <p className="text-[13px] font-bold text-ink">
              First test area: the Buriganga, Dhaka
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Each band is one satellite date, from {firstDateLabel} to{" "}
              {lastDateLabel}.
              {hasRejected ? " The hatched date was rejected for haze." : ""}
            </p>
          </aside>
        </div>

        {/* Mobile river bands strip below hero text */}
        <div className="relative h-[220px] w-full sm:h-[280px] lg:hidden">
          <BurigangaMapArt
            mode="bands"
            points={points}
            viewBox="40 40 920 880"
            className="h-full w-full"
          />
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="py-14 sm:py-16 lg:py-20">
        <div className="container-site">
          <h2
            id="how-heading"
            className="text-[30px] font-extrabold tracking-[-0.025em] text-ink sm:text-[36px]"
          >
            How it works
          </h2>

          <ol className="mt-7 grid gap-9 md:grid-cols-3 md:gap-7">
            {/* Step 1: Send a photo */}
            <li className="flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-hero md:aspect-[4/3]">
                {featured?.photo_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={featured.photo_url}
                    alt={
                      featured.outlet_code
                        ? `Example report photo for outlet ${featured.outlet_code}`
                        : "Example report photo"
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-muted">
                    Photo taken from a public place
                  </div>
                )}
              </div>
              <h3 className="mt-4 text-[18px] font-bold text-ink">
                Send a photo
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">
                Take it from a public place, then put a pin on the map.
              </p>
            </li>

            {/* Step 2: A person checks it */}
            <li className="flex flex-col">
              <div className="flex aspect-[16/10] w-full flex-col justify-between rounded-xl border border-[#e3eae6] bg-white p-5 sm:p-6 md:aspect-[4/3]">
                <dl className="flex h-full flex-col justify-between text-[14px] sm:text-[15px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">Water colour</dt>
                    <dd
                      className={`inline-flex items-center gap-2 font-bold ${
                        featuredIsDye ? "text-alert" : "text-ink"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={
                          featuredIsDye
                            ? "inline-block h-2.5 w-2.5 bg-alert"
                            : "inline-block h-2.5 w-2.5 rounded-full bg-ink"
                        }
                      />
                      {featured
                        ? WATER_COLOUR_TEXT[featured.final_labels.water_colour]
                        : WATER_COLOUR_TEXT.unnatural_dye}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">Foam</dt>
                    <dd className="font-bold text-ink">
                      {featured
                        ? FOAM_TEXT[featured.final_labels.foam]
                        : FOAM_TEXT.none}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">Outlet seen</dt>
                    <dd className="font-bold text-ink">
                      {featured
                        ? outletVisibleText(featured.final_labels.outlet_visible)
                        : "No"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">AI confidence</dt>
                    <dd className="font-bold text-ink">
                      {featured
                        ? CONFIDENCE_TEXT[featured.final_labels.confidence]
                        : CONFIDENCE_TEXT.high}
                    </dd>
                  </div>
                </dl>
              </div>
              <h3 className="mt-4 text-[18px] font-bold text-ink">
                A person checks it
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">
                AI suggests labels. A reviewer corrects them, then approves or
                rejects the report.
              </p>
            </li>

            {/* Step 3: It appears on the map */}
            <li className="flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-hero md:aspect-[4/3]">
                <BurigangaMapArt
                  mode="pin"
                  pin={{
                    lat: featured?.lat ?? 23.6511,
                    lng: featured?.lng ?? 90.464,
                    isUnnaturalDye: featured ? featuredIsDye : true,
                  }}
                  className="h-full w-full"
                />
              </div>
              <h3 className="mt-4 text-[18px] font-bold text-ink">
                It appears on the map
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">
                Only approved reports are shown. Your name is never asked or
                shown.
              </p>
            </li>
          </ol>

          {featured && (
            <p className="mt-6 max-w-2xl text-[12.5px] leading-relaxed text-muted">
              The photo and labels here are the record for{" "}
              {featured.outlet_code
                ? `outlet ${featured.outlet_code}`
                : "an approved report"}
              .{" "}
              {featuredReason?.exampleNotice && (
                <>{featuredReason.exampleNotice} </>
              )}
              {featuredReason?.photoCredit && (
                <LinkedLicenseText text={featuredReason.photoCredit} />
              )}
            </p>
          )}
        </div>
      </section>

      {/* Approved reports map */}
      <section aria-labelledby="map-heading" className="pb-16 lg:pb-24">
        <div className="container-site mb-5">
          <h2
            id="map-heading"
            className="text-[30px] font-extrabold tracking-[-0.025em] text-ink sm:text-[36px]"
          >
            Approved reports
          </h2>
          <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-muted">
            A person checks every report before it is shown here. Tap a pin to
            see the latest approved report.
          </p>
        </div>
        <OutletMap reports={reports} />
      </section>

      {/* Satellite river colour section */}
      <section aria-labelledby="satellite-heading" className="pb-16 lg:pb-24">
        <div className="container-site">
          <h2
            id="satellite-heading"
            className="max-w-[20ch] text-[30px] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[36px]"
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
