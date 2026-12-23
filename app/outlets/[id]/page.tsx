import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RiverColourChart } from "@/components/river-colour-chart";
import {
  FOAM_TEXT,
  WATER_COLOUR_TEXT,
  type ConfidenceLevel,
} from "@/lib/labels";
import { getPublicReports } from "@/lib/public-reports";
import { getRiverColour } from "@/lib/river-colour";
import { OUTLET_CODE_PATTERN } from "@/lib/types";

const CONFIDENCE_TEXT: Record<ConfidenceLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

function outletVisibleText(value: boolean | "cannot_tell"): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "Cannot tell";
}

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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center text-sm text-river underline-offset-4 hover:underline"
          >
            ← Back to map
          </Link>
          <h1 className="mt-1 text-2xl font-bold">Outlet {id}</h1>
          <p className="mt-1 max-w-prose text-sm text-muted">
            Buriganga river. A person checked each report below before it was
            shown here. Reports are leads, not proof.
          </p>
        </div>
        <Link
          href="/report"
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-river px-5 text-sm font-semibold text-white hover:opacity-95"
        >
          Send a report
        </Link>
      </div>

      <section aria-labelledby="timeline-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="timeline-heading" className="text-xl font-bold">
            Approved report timeline
          </h2>
          {outletReports && (
            <p className="text-sm text-muted">
              {outletReports.length}{" "}
              {outletReports.length === 1
                ? "approved report"
                : "approved reports"}
            </p>
          )}
        </div>

        {outletReports === null ? (
          <div
            role="alert"
            className="rounded-lg border border-alert/40 bg-white p-6 text-center"
          >
            <p className="font-semibold text-alert">
              Could not load reports. Please try again.
            </p>
          </div>
        ) : outletReports.length === 0 ? (
          <div className="rounded-lg border border-line bg-white p-6 text-sm text-muted">
            No approved reports for outlet {id} yet.
          </div>
        ) : (
          <ol className="relative space-y-5 border-l-2 border-line pl-5">
            {outletReports.map((report) => {
              const labels = report.final_labels;
              const isUnnaturalDye = labels.water_colour === "unnatural_dye";

              return (
                <li key={report.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-white ${
                      isUnnaturalDye ? "bg-alert" : "bg-river"
                    }`}
                  />
                  <article className="overflow-hidden rounded-lg border border-line bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/60 px-4 py-2.5">
                      <time
                        dateTime={report.taken_at}
                        className="text-sm font-semibold text-ink"
                      >
                        {formatDate(report.taken_at)}
                      </time>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isUnnaturalDye
                            ? "bg-alert/15 text-alert"
                            : "bg-river/15 text-river"
                        }`}
                      >
                        {WATER_COLOUR_TEXT[labels.water_colour]}
                      </span>
                    </div>

                    <div className="grid gap-4 p-4 sm:grid-cols-[220px_1fr]">
                      <div>
                        {report.photo_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={report.photo_url}
                            alt={`Approved report photo for outlet ${id} on ${formatDate(report.taken_at)}`}
                            className="h-44 w-full rounded-md border border-line object-cover"
                          />
                        ) : (
                          <div className="flex h-36 w-full items-center justify-center rounded-md border border-dashed border-line bg-paper px-3 text-center text-xs text-muted">
                            {publicData?.demo
                              ? "Demo report (no photo)"
                              : "No photo attached"}
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                          <div>
                            <dt className="text-xs text-muted">Water colour</dt>
                            <dd className="font-medium text-ink">
                              {WATER_COLOUR_TEXT[labels.water_colour]}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted">Foam</dt>
                            <dd className="font-medium text-ink">
                              {FOAM_TEXT[labels.foam]}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted">Outlet seen</dt>
                            <dd className="font-medium text-ink">
                              {outletVisibleText(labels.outlet_visible)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted">
                              AI confidence
                            </dt>
                            <dd className="font-medium text-ink">
                              {CONFIDENCE_TEXT[labels.confidence]}
                            </dd>
                          </div>
                        </dl>

                        <p className="text-sm text-ink">{labels.reason}</p>

                        <p className="text-xs text-muted">
                          Pin: {report.lat.toFixed(4)}, {report.lng.toFixed(4)}
                        </p>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="satellite-heading">
        <h2 id="satellite-heading" className="mb-1.5 text-xl font-bold">
          The river&apos;s colour from satellite images
        </h2>
        <p className="mb-4 max-w-prose text-sm text-muted">
          This shows how the river&apos;s colour changed along the Buriganga
          from Postogola to Pagla.
        </p>
        <RiverColourChart data={riverColour} />
      </section>
    </div>
  );
}
