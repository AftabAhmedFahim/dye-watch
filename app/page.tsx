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
        <h1 className="text-2xl font-bold">Suspected dye wastewater reports</h1>
        <p className="mt-2 mb-4 max-w-prose">
          A person checks every report before it is shown here. A report is a
          lead, not proof.
        </p>
        <OutletMap reports={reports} />
      </section>
      <section>
        <h2 className="mb-4 text-xl font-bold">
          The river&apos;s colour from satellite images
        </h2>
        <RiverColourChart data={riverColour} />
      </section>
    </div>
  );
}
