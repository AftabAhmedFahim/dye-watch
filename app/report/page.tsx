import type { Metadata } from "next";

export const metadata: Metadata = { title: "Send a report | Dye Watch" };

// PLACEHOLDER. The form sends to POST /api/reports.
// It must state the 18+ rule and the safety rules (PRD.md section 7).
export default function ReportPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Send a report</h1>
      <p className="mt-2">The report form will be here. It is not built yet.</p>
    </>
  );
}
