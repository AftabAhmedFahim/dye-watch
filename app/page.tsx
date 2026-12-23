import Link from "next/link";
import { OutletMap } from "@/components/outlet-map";
import { RiverColourChart } from "@/components/river-colour-chart";
import { getPublicReports } from "@/lib/public-reports";
import { getRiverColour } from "@/lib/river-colour";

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

  return (
    <div className="space-y-8">
      <section>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              Suspected dye wastewater reports
            </h1>
            <p className="mt-1.5 max-w-prose text-sm text-muted sm:text-base">
              A person checks every report before it is shown here. A report is
              a lead, not proof. Tap a pin to see the latest approved report.
            </p>
          </div>
          <Link
            href="/report"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-river px-5 text-sm font-semibold text-white hover:opacity-95"
          >
            Send a report
          </Link>
        </div>

        <div className="mt-4">
          <OutletMap reports={reports} />
        </div>
      </section>

      <section>
        <h2 className="mb-1.5 text-xl font-bold">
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
