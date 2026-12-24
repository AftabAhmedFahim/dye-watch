import Link from "next/link";
import { OutletMap } from "@/components/outlet-map";
import { RiverColourChart } from "@/components/river-colour-chart";
import { getPublicReports } from "@/lib/public-reports";
import { getRiverColour } from "@/lib/river-colour";

const steps = [
  {
    title: "Send a photo",
    text: "Take it from a public place, then put a pin on the map.",
  },
  {
    title: "A person checks it",
    text: "AI suggests labels. A reviewer corrects them, then approves or rejects the report.",
  },
  {
    title: "It appears on the map",
    text: "Only approved reports are shown. Your name is never asked or shown.",
  },
];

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
    <div className="space-y-10 sm:space-y-12">
      <section className="pt-2 sm:pt-6">
        <h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
          Report suspected dye wastewater in rivers
        </h1>
        <p className="mt-3 max-w-prose sm:text-lg">
          Dye Watch turns residents&apos; photos of drains and outlets into
          checked reports on a public map.
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <Link
            href="/report"
            className="btn btn-primary min-h-13 px-8 text-base"
          >
            Send a report
          </Link>
          <p className="text-sm text-muted">
            First test area: the Buriganga, Dhaka
          </p>
        </div>
        <p className="mt-4 text-sm font-semibold">
          A report is a lead, not proof.
        </p>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-xl font-bold">
          How it works
        </h2>
        <ol className="panel mt-3 divide-y divide-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3 p-4 sm:p-5">
              <span className="step-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3 className="font-semibold leading-7">{step.title}</h3>
                <p className="mt-0.5 text-sm text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="map-heading">
        <h2 id="map-heading" className="text-xl font-bold">
          Approved reports
        </h2>
        <p className="mb-3 mt-1 max-w-prose text-sm text-muted">
          A person checks every report before it is shown here. Tap a pin to see
          the latest approved report.
        </p>
        <OutletMap reports={reports} />
      </section>

      <section aria-labelledby="satellite-heading">
        <h2 id="satellite-heading" className="text-xl font-bold">
          The river&apos;s colour from satellite images
        </h2>
        <p className="mb-3 mt-1 max-w-prose text-sm text-muted">
          This shows how the river&apos;s colour changed along the Buriganga
          from Postogola to Pagla.
        </p>
        <RiverColourChart data={riverColour} />
      </section>
    </div>
  );
}
