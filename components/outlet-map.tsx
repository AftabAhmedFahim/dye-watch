"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import {
  FOAM_TEXT,
  WATER_COLOUR_TEXT,
  type ConfidenceLevel,
} from "@/lib/labels";
import { OUTLET_CODE_PATTERN, type PublicReport } from "@/lib/types";

// Buriganga river stretch from Postogola bridge to Pagla bridge.
const BURIGANGA_CENTER: [number, number] = [23.675, 90.441];
const DEFAULT_ZOOM = 13;

const CONFIDENCE_TEXT: Record<ConfidenceLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

type OutletPin = {
  key: string;
  outletCode: string | null;
  latest: PublicReport;
  reportCount: number;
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

function groupByOutlet(reports: PublicReport[]): OutletPin[] {
  const sorted = [...reports].sort(
    (a, b) => new Date(b.taken_at).getTime() - new Date(a.taken_at).getTime(),
  );
  const byKey = new Map<string, OutletPin>();

  for (const report of sorted) {
    const key = report.outlet_code ?? `report-${report.id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        key,
        outletCode: report.outlet_code,
        latest: report,
        reportCount: 1,
      });
    } else {
      existing.reportCount += 1;
    }
  }

  return Array.from(byKey.values());
}

function buildPopupElement(pin: OutletPin): HTMLElement {
  const { latest, outletCode, reportCount } = pin;
  const labels = latest.final_labels;

  const box = document.createElement("div");
  box.style.minWidth = "210px";
  box.style.maxWidth = "250px";
  box.style.fontFamily = "inherit";
  box.style.color = "#17211f";

  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.alignItems = "baseline";
  header.style.justifyContent = "space-between";
  header.style.gap = "8px";
  header.style.marginBottom = "6px";

  const title = document.createElement("strong");
  title.style.fontSize = "15px";
  title.textContent = outletCode ? `Outlet ${outletCode}` : "Approved report";
  header.appendChild(title);

  if (reportCount > 1) {
    const count = document.createElement("span");
    count.style.fontSize = "12px";
    count.style.color = "#52605c";
    count.textContent = `${reportCount} reports`;
    header.appendChild(count);
  }
  box.appendChild(header);

  if (latest.photo_url) {
    const img = document.createElement("img");
    img.src = latest.photo_url;
    img.alt = outletCode
      ? `Latest approved photo for outlet ${outletCode}`
      : "Latest approved report photo";
    img.style.width = "100%";
    img.style.height = "128px";
    img.style.objectFit = "cover";
    img.style.borderRadius = "6px";
    img.style.marginBottom = "8px";
    img.style.border = "1px solid #ccd5d2";
    box.appendChild(img);
  } else {
    const placeholder = document.createElement("div");
    placeholder.style.width = "100%";
    placeholder.style.padding = "12px 10px";
    placeholder.style.marginBottom = "8px";
    placeholder.style.borderRadius = "6px";
    placeholder.style.border = "1px dashed #ccd5d2";
    placeholder.style.background = "#f3f5f4";
    placeholder.style.color = "#52605c";
    placeholder.style.fontSize = "12px";
    placeholder.style.textAlign = "center";
    placeholder.textContent = "No photo attached";
    box.appendChild(placeholder);
  }

  const list = document.createElement("dl");
  list.style.margin = "0 0 8px 0";
  list.style.fontSize = "13px";
  list.style.lineHeight = "1.4";

  const rows: Array<[string, string]> = [
    ["Water", WATER_COLOUR_TEXT[labels.water_colour]],
    ["Foam", FOAM_TEXT[labels.foam]],
    ["Outlet seen", outletVisibleText(labels.outlet_visible)],
    ["Confidence", CONFIDENCE_TEXT[labels.confidence]],
    ["Date", formatDate(latest.taken_at)],
  ];

  for (const [term, value] of rows) {
    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.justifyContent = "space-between";
    row.style.gap = "8px";
    row.style.marginBottom = "2px";

    const dt = document.createElement("dt");
    dt.style.color = "#52605c";
    dt.textContent = term;

    const dd = document.createElement("dd");
    dd.style.margin = "0";
    dd.style.fontWeight = "600";
    dd.style.textAlign = "right";
    dd.textContent = value;

    row.appendChild(dt);
    row.appendChild(dd);
    list.appendChild(row);
  }
  box.appendChild(list);

  if (outletCode && OUTLET_CODE_PATTERN.test(outletCode)) {
    const link = document.createElement("a");
    link.href = `/outlets/${encodeURIComponent(outletCode)}`;
    link.textContent = "Open case page →";
    link.style.display = "flex";
    link.style.minHeight = "44px";
    link.style.alignItems = "center";
    link.style.justifyContent = "center";
    link.style.borderRadius = "6px";
    link.style.background = "#1d655c";
    link.style.color = "#ffffff";
    link.style.fontWeight = "600";
    link.style.fontSize = "13px";
    link.style.textDecoration = "none";
    box.appendChild(link);
  }

  return box;
}

function pinSvg(isUnnaturalDye: boolean): string {
  const fill = isUnnaturalDye ? "#b42a45" : "#1d655c";
  // The shape differs too, so that the pins don't rely on colour alone.
  const mark = isUnnaturalDye
    ? '<rect x="11" y="10" width="10" height="10" fill="#ffffff"/>'
    : '<circle cx="16" cy="15" r="5" fill="#ffffff"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true">
    <path d="M16 2C8.8 2 3 7.8 3 15c0 9.6 13 23 13 23s13-13.4 13-23C29 7.8 23.2 2 16 2z" fill="${fill}" stroke="#ffffff" stroke-width="2.5"/>
    ${mark}
  </svg>`;
}

export function OutletMap({ reports }: { reports: PublicReport[] | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState<"map" | "list">("map");
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const pins = useMemo(() => (reports ? groupByOutlet(reports) : []), [reports]);

  useEffect(() => {
    if (reports === null || view !== "map") return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    async function initMap() {
      try {
        const L = await import("leaflet");
        if (cancelled || !container) return;

        const map = L.map(container, {
          center: BURIGANGA_CENTER,
          zoom: DEFAULT_ZOOM,
          scrollWheelZoom: false,
          zoomControl: false,
        });
        L.control.zoom({ position: "bottomright" }).addTo(map);
        mapInstance = map;

        let loadedTiles = 0;
        let failedTiles = 0;

        const tiles = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        );

        tiles.on("tileload", () => {
          loadedTiles += 1;
        });

        tiles.on("tileerror", () => {
          failedTiles += 1;
          if (!cancelled && loadedTiles === 0 && failedTiles >= 3) {
            setMapFailed(true);
            setView("list");
          }
        });

        tiles.addTo(map);

        const bounds: [number, number][] = [];

        for (const pin of pins) {
          const pos: [number, number] = [pin.latest.lat, pin.latest.lng];
          bounds.push(pos);

          const isUnnaturalDye =
            pin.latest.final_labels.water_colour === "unnatural_dye";

          const icon = L.divIcon({
            html: pinSvg(isUnnaturalDye),
            className: "dye-watch-pin",
            iconSize: [32, 40],
            iconAnchor: [16, 38],
            popupAnchor: [0, -34],
          });

          const marker = L.marker(pos, {
            icon,
            title: pin.outletCode
              ? `Outlet ${pin.outletCode}`
              : "Approved report",
            alt: pin.outletCode
              ? `Outlet ${pin.outletCode}`
              : "Approved report",
          });

          marker.bindPopup(buildPopupElement(pin), {
            maxWidth: 250,
            autoPanPaddingTopLeft: L.point(16, 16),
            autoPanPaddingBottomRight: L.point(16, 72),
          });
          marker.addTo(map);
        }

        if (bounds.length === 1) {
          map.setView(bounds[0], 14, { animate: false });
        } else if (bounds.length > 1) {
          map.fitBounds(bounds, {
            paddingTopLeft: [36, 48],
            // Room for the zoom buttons, so that they never cover a pin.
            paddingBottomRight: [36, 72],
            maxZoom: 15,
            animate: false,
          });
        }

        if (!cancelled) {
          setMapReady(true);
        }
      } catch (error) {
        console.error("Could not load Leaflet map", error);
        if (!cancelled) {
          setMapFailed(true);
          setView("list");
        }
      }
    }

    initMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      if (mapInstance) {
        mapInstance.stop();
        mapInstance.remove();
        mapInstance = null;
      }
    };
  }, [pins, reports, view, retryCount]);

  if (reports === null) {
    return (
      <div
        role="alert"
        className="notice-alert p-6 text-center"
      >
        <p className="font-semibold">
          Could not load reports. Please try again.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {pins.length === 0
            ? "0 approved reports"
            : `${pins.length} approved ${pins.length === 1 ? "outlet" : "outlets"} (${reports.length} ${reports.length === 1 ? "report" : "reports"})`}
        </p>
        <div
          role="group"
          aria-label="Map or list view"
          className="inline-flex rounded-lg border border-line bg-white p-0.5"
        >
          <button
            type="button"
            onClick={() => {
              setMapFailed(false);
              setView("map");
              setRetryCount((c) => c + 1);
            }}
            aria-pressed={view === "map"}
            className={`min-h-11 cursor-pointer rounded-md px-4 text-sm font-medium transition ${
              view === "map"
                ? "bg-river text-white"
                : "text-ink hover:bg-paper"
            }`}
          >
            Map
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className={`min-h-11 cursor-pointer rounded-md px-4 text-sm font-medium transition ${
              view === "list"
                ? "bg-river text-white"
                : "text-ink hover:bg-paper"
            }`}
          >
            List
          </button>
        </div>
      </div>

      {mapFailed && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white px-4 py-3 text-sm"
        >
          <p className="text-ink">
            The map could not load. Showing the list of approved outlets
            instead.
          </p>
          <button
            type="button"
            onClick={() => {
              setMapFailed(false);
              setView("map");
              setRetryCount((c) => c + 1);
            }}
            className="btn btn-secondary"
          >
            Try map again
          </button>
        </div>
      )}

      {pins.length === 0 && <EmptyMessage />}

      {view === "map" ? (
        <div className="panel overflow-hidden">
          <div className="relative h-[380px] w-full sm:h-[440px]">
            <div
              ref={containerRef}
              aria-label="Map of approved outlets on the Buriganga river"
              className="h-full w-full"
            />
            {!mapReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-paper/80 text-sm text-muted">
                Loading map...
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-white px-3 py-2 text-xs text-muted">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full bg-alert"
                  aria-hidden="true"
                >
                  <span className="h-1.5 w-1.5 bg-white" />
                </span>
                Unnatural colour
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full bg-river"
                  aria-hidden="true"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                Other approved report
              </span>
            </div>
            <p>
              Map data{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                © OpenStreetMap contributors
              </a>
            </p>
          </div>
        </div>
      ) : (
        pins.length > 0 && <OutletList pins={pins} />
      )}
    </div>
  );
}

function EmptyMessage() {
  return (
    <div className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">No approved reports yet</p>
        <p className="mt-0.5 text-sm text-muted">
          New reports appear here after a person checks them.
        </p>
      </div>
      <Link href="/report" className="btn btn-secondary shrink-0">
        Send a report
      </Link>
    </div>
  );
}

function OutletList({ pins }: { pins: OutletPin[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pins.map(({ key, outletCode, latest, reportCount }) => {
        const labels = latest.final_labels;
        const hasCasePage =
          outletCode !== null && OUTLET_CODE_PATTERN.test(outletCode);

        return (
          <li
            key={key}
            className="panel flex flex-col overflow-hidden"
          >
            {latest.photo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={latest.photo_url}
                alt={
                  outletCode
                    ? `Latest approved photo for outlet ${outletCode}`
                    : "Latest approved report photo"
                }
                className="h-44 w-full border-b border-line object-cover"
              />
            ) : (
              <div className="flex h-32 items-center justify-center border-b border-line bg-paper px-4 text-center text-xs text-muted">
                No photo attached
              </div>
            )}

            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-bold text-ink">
                  {outletCode ? `Outlet ${outletCode}` : "Approved report"}
                </h3>
                <span className="text-xs text-muted">
                  {reportCount} {reportCount === 1 ? "report" : "reports"}
                </span>
              </div>

              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Water</dt>
                  <dd className="font-medium text-ink">
                    {WATER_COLOUR_TEXT[labels.water_colour]}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Foam</dt>
                  <dd className="font-medium text-ink">
                    {FOAM_TEXT[labels.foam]}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Outlet seen</dt>
                  <dd className="font-medium text-ink">
                    {outletVisibleText(labels.outlet_visible)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Confidence</dt>
                  <dd className="font-medium text-ink">
                    {CONFIDENCE_TEXT[labels.confidence]}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Date</dt>
                  <dd className="font-medium text-ink">
                    {formatDate(latest.taken_at)}
                  </dd>
                </div>
              </dl>

              {hasCasePage && (
                <div className="mt-auto pt-2">
                  <Link
                    href={`/outlets/${encodeURIComponent(outletCode)}`}
                    className="btn btn-primary w-full"
                  >
                    Open case page
                  </Link>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
