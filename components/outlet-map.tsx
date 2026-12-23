import type { PublicReport } from "@/lib/types";

// PLACEHOLDER for the Leaflet map.
// Leaflet reads `window` when it is imported. Put the map in a "use client" file and
// load it with next/dynamic and { ssr: false }, or the build fails.
// Keep these props: app/page.tsx uses them. `reports` is null if loading failed.
export function OutletMap({ reports }: { reports: PublicReport[] | null }) {
  return (
    <div className="flex min-h-64 items-center justify-center rounded border border-dashed border-line bg-white p-6 text-center">
      <p>
        {reports === null
          ? "Could not load reports. Please try again."
          : `The map will be here. Approved reports: ${reports.length}`}
      </p>
    </div>
  );
}
