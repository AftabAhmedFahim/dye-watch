import type { Metadata } from "next";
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
  return <ReportForm defaultTakenAt={currentDhakaDateTimeInput()} />;
}
