import type { RiverColour } from "@/lib/types";

// PLACEHOLDER for the Recharts chart. Recharts needs "use client" at the top of its file.
// Keep these props: app/page.tsx uses them. `data` is null if the file is missing.
export function RiverColourChart({ data }: { data: RiverColour | null }) {
  if (!data) return <p>No satellite data yet</p>;

  const used = data.points.filter((point) => point.status === "used").length;

  return (
    <div className="rounded border border-dashed border-line bg-white p-6">
      <p>
        The chart will be here. {data.stretch}: {used} dates used,{" "}
        {data.points.length - used} rejected.
      </p>
      {data.first_run && (
        <p className="mt-2 text-sm">
          These numbers are from a first run. Our own script will replace them.
        </p>
      )}
      <p className="mt-2 text-sm text-muted">{data.credit}</p>
    </div>
  );
}
