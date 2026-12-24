import type { ConfidenceLevel } from "./labels";

export const CONFIDENCE_TEXT: Record<ConfidenceLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function outletVisibleText(value: boolean | "cannot_tell"): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "Cannot tell";
}

/**
 * Piecewise linear RGB stops mapping the Sentinel-2 green/red ratio
 * to visual swatch shades (from deep brown ~0.96 through ochre ~1.03,
 * olive ~1.10, sage ~1.15, to river teal ~1.23).
 * These shades stand for the ratio and are not sampled from images.
 */
const RATIO_STOPS: ReadonlyArray<readonly [number, readonly [number, number, number]]> = [
  [0.955, [110, 66, 40]],   // #6e4228
  [0.972, [120, 75, 44]],   // #784b2c
  [1.029, [181, 135, 72]],  // #b58748
  [1.068, [176, 155, 93]],  // #b09b5d
  [1.085, [172, 164, 103]], // #aca467
  [1.102, [168, 172, 111]], // #a8ac6f
  [1.148, [127, 159, 117]], // #7f9f75
  [1.186, [92, 148, 118]],  // #5c9476
  [1.213, [66, 135, 114]],  // #428772
  [1.233, [47, 125, 111]],  // #2f7d6f
];

function toHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, "0");
}

export function ratioToColour(ratio: number): string {
  if (ratio <= RATIO_STOPS[0][0]) {
    const [r, g, b] = RATIO_STOPS[0][1];
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  const last = RATIO_STOPS[RATIO_STOPS.length - 1];
  if (ratio >= last[0]) {
    const [r, g, b] = last[1];
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  for (let i = 0; i < RATIO_STOPS.length - 1; i++) {
    const [r0, c0] = RATIO_STOPS[i];
    const [r1, c1] = RATIO_STOPS[i + 1];
    if (ratio >= r0 && ratio <= r1) {
      const t = (ratio - r0) / (r1 - r0);
      const r = c0[0] + (c1[0] - c0[0]) * t;
      const g = c0[1] + (c1[1] - c0[1]) * t;
      const b = c0[2] + (c1[2] - c0[2]) * t;
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }
  }
  return "#2f7d6f";
}

export function formatDhakaDateParts(iso: string): {
  date: string;
  time: string;
  full: string;
} {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: iso, time: "", full: iso };
  }

  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);

  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(parsed)
    .toLowerCase();

  return { date, time, full: `${date}, ${time}` };
}

export function formatSatelliteFullDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(parsed);
}

export function formatSatelliteShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(parsed);
}

const EXAMPLE_NOTICE_PATTERN =
  /Example photo, not a real report from this place\.?/i;

export type ParsedReason = {
  exampleNotice: string | null;
  body: string;
  photoCredit: string | null;
};

/**
 * Splits an optional "Example photo, not a real report from this place."
 * disclaimer from the main description so the UI can highlight it cleanly.
 */
export function parseReportReason(reason: string): ParsedReason {
  const trimmed = reason.trim();
  const match = trimmed.match(EXAMPLE_NOTICE_PATTERN);
  const exampleNotice = match
    ? "Example photo, not a real report from this place."
    : null;

  let body = match
    ? trimmed.replace(EXAMPLE_NOTICE_PATTERN, "").replace(/^\s+/, "").trim()
    : trimmed;

  // Also extract trailing "Photo: ..." sentence if present (used on How it works caption).
  const photoMatch = body.match(/(Photo:\s*.+)$/i);
  const photoCredit = photoMatch ? photoMatch[1].trim() : null;

  if (!body && exampleNotice) {
    body = "";
  }

  return { exampleNotice, body, photoCredit };
}

export type TextSegment =
  | { type: "text"; text: string }
  | { type: "link"; text: string; href: string };

const LICENSE_LINKS: Record<string, string> = {
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
};

const LICENSE_REGEX = /(CC BY(?:-SA)? [234]\.0)/g;

/** Splits text into plain spans and Creative Commons license links. */
export function linkifyLicenses(text: string): TextSegment[] {
  const parts = text.split(LICENSE_REGEX);
  const segments: TextSegment[] = [];
  for (const part of parts) {
    if (!part) continue;
    const href = LICENSE_LINKS[part];
    if (href) {
      segments.push({ type: "link", text: part, href });
    } else {
      segments.push({ type: "text", text: part });
    }
  }
  return segments;
}
