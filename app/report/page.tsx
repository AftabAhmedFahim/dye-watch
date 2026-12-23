import type { Metadata } from "next";
import Link from "next/link";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Send a report | Dye Watch" };

function currentDhakaDateTimeInput(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export default function ReportPage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center text-sm text-river underline-offset-4 hover:underline"
        >
          ← Back to map
        </Link>
        <h1 className="mt-1 text-2xl font-bold">Send a report</h1>
        <p className="mt-1 text-sm text-muted">
          A person checks every report before it appears on the public map. Your
          name is never asked or shown.
        </p>
      </div>
      <ReportForm defaultTakenAt={currentDhakaDateTimeInput()} />
    </div>
  );
}
