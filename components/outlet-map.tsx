"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import { BURIGANGA_RIVER_LATLNGS } from "@/lib/buriganga-outline";
import { FOAM_TEXT, WATER_COLOUR_TEXT } from "@/lib/labels";
import {
  CONFIDENCE_TEXT,
  formatDhakaDateParts,
  outletVisibleText,
  parseReportReason,
} from "@/lib/river-palette";
import { OUTLET_CODE_PATTERN, type PublicReport } from "@/lib/types";

// Buriganga river stretch from Postogola bridge to Pagla bridge.
const BURIGANGA_CENTER: [number, number] = [23.66, 90.456];
const DEFAULT_ZOOM = 14;

type OutletPin = {
  key: string;
  outletCode: string | null;
  latest: PublicReport;
  reportCount: number;
};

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

function pinSvg(isUnnaturalDye: boolean, isSelected: boolean): string {
  const fill = isUnnaturalDye ? "#bf1744" : "#10211d";
  const w = isSelected ? 36 : 30;
  const h = isSelected ? 46 : 38;
  // Different inner shapes so the pins never rely on colour alone.
  const mark = isUnnaturalDye
    ? '<rect x="11" y="10" width="10" height="10" rx="1" fill="#ffffff"/>'
    : '<circle cx="16" cy="15" r="5.2" fill="#ffffff"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 32 42" aria-hidden="true" style="filter: drop-shadow(0 3px 6px rgba(16,33,29,0.28));">
    <path d="M16 2C8.8 2 3 7.8 3 15c0 10.2 13 24 13 24s13-13.8 13-24C29 7.8 23.2 2 16 2z" fill="${fill}" stroke="#ffffff" stroke-width="2.6"/>
    ${mark}
  </svg>`;
}

export function OutletMap({ reports }: { reports: PublicReport[] | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<Map<string, import("leaflet").Marker>>(new Map());
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const pins = useMemo(() => (reports ? groupByOutlet(reports) : []), [reports]);
  const [selectedKey, setSelectedKey] = useState<string | null>(
    () => pins[0]?.key ?? null,
  );
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const activeKey = useMemo(() => {
    if (pins.length === 0) return null;
    if (selectedKey && pins.some((p) => p.key === selectedKey)) {
      return selectedKey;
    }
    return pins[0].key;
  }, [pins, selectedKey]);

  // Initialise Leaflet map
  useEffect(() => {
    if (reports === null || mapFailed) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;
    const markerMap = markersRef.current;

    async function initMap() {
      try {
        const L = await import("leaflet");
        if (cancelled || !container) return;
        leafletRef.current = L;

        const map = L.map(container, {
          center: BURIGANGA_CENTER,
          zoom: DEFAULT_ZOOM,
          scrollWheelZoom: false,
          zoomControl: false,
          attributionControl: false,
        });
        L.control.zoom({ position: "bottomright" }).addTo(map);
        mapInstance = map;
        mapRef.current = map;

        let loadedTiles = 0;
        let failedTiles = 0;

        const tiles = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
          },
        );

        tiles.on("tileload", () => {
          loadedTiles += 1;
        });

        tiles.on("tileerror", () => {
          failedTiles += 1;
          if (!cancelled && loadedTiles === 0 && failedTiles >= 3) {
            setMapFailed(true);
          }
        });

        tiles.addTo(map);

        // Draw the real Buriganga pilot stretch in signature river teal
        L.polygon(BURIGANGA_RIVER_LATLNGS, {
          fillColor: "#2f6f65",
          fillOpacity: 0.72,
          stroke: false,
          interactive: false,
        }).addTo(map);

        const bounds: [number, number][] = [];
        markerMap.clear();

        for (const pin of pins) {
          const pos: [number, number] = [pin.latest.lat, pin.latest.lng];
          bounds.push(pos);

          const isUnnaturalDye =
            pin.latest.final_labels.water_colour === "unnatural_dye";
          const isSelected = pin.key === activeKey;

          const icon = L.divIcon({
            html: pinSvg(isUnnaturalDye, isSelected),
            className: "dye-watch-pin",
            iconSize: isSelected ? [36, 46] : [30, 38],
            iconAnchor: isSelected ? [18, 43] : [15, 36],
          });

          const marker = L.marker(pos, {
            icon,
            zIndexOffset: isSelected ? 200 : 0,
            title: pin.outletCode
              ? `Outlet ${pin.outletCode}`
              : "Approved report",
            alt: pin.outletCode
              ? `Outlet ${pin.outletCode}`
              : "Approved report",
          });

          marker.on("click", () => {
            setSelectedKey(pin.key);
          });

          marker.addTo(map);
          markerMap.set(pin.key, marker);
        }

        const isDesktop = window.innerWidth >= 768;
        if (bounds.length === 1) {
          map.setView(bounds[0], 14, { animate: false });
          if (isDesktop) {
            map.panBy([-140, 0], { animate: false });
          }
        } else if (bounds.length > 1) {
          map.fitBounds(bounds, {
            paddingTopLeft: isDesktop ? [440, 72] : [48, 56],
            paddingBottomRight: [96, 84],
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
        }
      }
    }

    initMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      markerMap.clear();
      mapRef.current = null;
      if (mapInstance) {
        mapInstance.stop();
        mapInstance.remove();
        mapInstance = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, reports, mapFailed, retryCount]);

  // Update marker active styling when selection changes
  useEffect(() => {
    const L = leafletRef.current;
    if (!L) return;
    for (const pin of pins) {
      const marker = markersRef.current.get(pin.key);
      if (!marker) continue;
      const isUnnaturalDye =
        pin.latest.final_labels.water_colour === "unnatural_dye";
      const isSelected = pin.key === activeKey;
      marker.setIcon(
        L.divIcon({
          html: pinSvg(isUnnaturalDye, isSelected),
          className: "dye-watch-pin",
          iconSize: isSelected ? [36, 46] : [30, 38],
          iconAnchor: isSelected ? [18, 43] : [15, 36],
        }),
      );
      marker.setZIndexOffset(isSelected ? 200 : 0);
    }
  }, [activeKey, pins]);

  function handleSelectPin(pin: OutletPin) {
    setSelectedKey(pin.key);
    const map = mapRef.current;
    if (map) {
      const target: [number, number] = [pin.latest.lat, pin.latest.lng];
      const isDesktop = window.innerWidth >= 768;
      if (isDesktop) {
        const pt = map.project(target, map.getZoom());
        const shifted = map.unproject([pt.x - 140, pt.y], map.getZoom());
        map.panTo(shifted, { animate: true, duration: 0.35 });
      } else {
        map.panTo(target, { animate: true, duration: 0.35 });
      }
    }
  }

  if (reports === null) {
    return (
      <div className="container-site">
        <div role="alert" className="notice-alert p-6 text-center">
          <p className="font-bold">Could not load reports. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {mapFailed && (
        <div className="container-site mb-4">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-5 py-4 text-sm"
          >
            <p className="text-ink">
              The map could not load. Showing the list of approved outlets
              instead.
            </p>
            <button
              type="button"
              onClick={() => {
                setMapFailed(false);
                setRetryCount((c) => c + 1);
              }}
              className="btn btn-secondary min-h-10 px-4 text-xs"
            >
              Try map again
            </button>
          </div>
        </div>
      )}

      {!mapFailed ? (
        <div className="relative w-full">
          {/* Interactive Leaflet Map (full-bleed) */}
          <div className="relative h-[340px] w-full bg-[#e6ece8] md:h-[580px]">
            <div
              ref={containerRef}
              aria-label="Map of approved outlets on the Buriganga river"
              className="dye-watch-map h-full w-full"
            />
            {!mapReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-hero/80 text-sm text-muted">
                Loading map...
              </div>
            )}
          </div>

          {/* Desktop floating outlet card aligned to container left */}
          <div className="pointer-events-none absolute inset-0 z-[500] hidden md:block">
            <div className="container-site flex h-full items-center py-6">
              <div className="pointer-events-auto w-[345px] max-h-[532px] overflow-y-auto rounded-xl border border-line/90 bg-white/97 shadow-[0_8px_28px_rgba(16,33,29,0.12)] lg:w-[368px]">
                <OutletSelectorCard
                  pins={pins}
                  totalReports={reports.length}
                  activeKey={activeKey}
                  onSelect={handleSelectPin}
                />
              </div>
            </div>
          </div>

          {/* Mobile outlet card stacked directly below the map */}
          <div className="container-site mt-3 md:hidden">
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_2px_10px_rgba(16,33,29,0.06)]">
              <OutletSelectorCard
                pins={pins}
                totalReports={reports.length}
                activeKey={activeKey}
                onSelect={handleSelectPin}
              />
            </div>
          </div>
        </div>
      ) : (
        /* Fallback list view when map tiles fail */
        <div className="container-site">
          <div className="max-w-xl overflow-hidden rounded-xl border border-line bg-white">
            <OutletSelectorCard
              pins={pins}
              totalReports={reports.length}
              activeKey={activeKey}
              onSelect={handleSelectPin}
            />
          </div>
        </div>
      )}

      {/* Legend & OSM attribution bar */}
      <div className="container-site mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12.5px] text-muted">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 bg-alert"
              aria-hidden="true"
            />
            Unnatural colour
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-ink"
              aria-hidden="true"
            />
            Other approved report
          </span>
        </div>
        <p>
          Map data{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-2 hover:text-river"
          >
            © OpenStreetMap contributors
          </a>
        </p>
      </div>
    </div>
  );
}

function OutletSelectorCard({
  pins,
  totalReports,
  activeKey,
  onSelect,
}: {
  pins: OutletPin[];
  totalReports: number;
  activeKey: string | null;
  onSelect: (pin: OutletPin) => void;
}) {
  if (pins.length === 0) {
    return (
      <div className="p-5">
        <p className="text-[13px] text-muted">0 approved reports</p>
        <p className="mt-3 text-base font-bold text-ink">
          No approved reports yet
        </p>
        <p className="mt-1 text-sm text-muted">
          New reports appear here after a person checks them.
        </p>
        <Link href="/report" className="btn btn-secondary mt-4 w-full">
          Send a report
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="border-b border-[#e7ece8] px-5 py-3.5 text-[13px] text-muted">
        {pins.length} approved {pins.length === 1 ? "outlet" : "outlets"} (
        {totalReports} {totalReports === 1 ? "report" : "reports"})
      </div>

      <ul className="divide-y divide-[#e7ece8]">
        {pins.map((pin) => {
          const isExpanded = pin.key === activeKey;
          const labels = pin.latest.final_labels;
          const isUnnaturalDye = labels.water_colour === "unnatural_dye";
          const parsed = parseReportReason(labels.reason);
          const dateParts = formatDhakaDateParts(pin.latest.taken_at);
          const hasCasePage =
            pin.outletCode !== null &&
            OUTLET_CODE_PATTERN.test(pin.outletCode);

          return (
            <li key={pin.key}>
              <button
                type="button"
                onClick={() => onSelect(pin)}
                aria-expanded={isExpanded}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-paper"
              >
                <span className="text-[15px] font-extrabold text-ink">
                  {pin.outletCode ? `Outlet ${pin.outletCode}` : "Approved report"}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-ink">
                  <span
                    aria-hidden="true"
                    className={
                      isUnnaturalDye
                        ? "inline-block h-2.5 w-2.5 bg-alert"
                        : "inline-block h-2.5 w-2.5 rounded-full bg-ink"
                    }
                  />
                  {WATER_COLOUR_TEXT[labels.water_colour]}
                </span>
              </button>

              {isExpanded && (
                <div className="px-5 pb-5 pt-1">
                  {pin.latest.photo_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={pin.latest.photo_url}
                      alt={
                        pin.outletCode
                          ? `Latest approved photo for outlet ${pin.outletCode}`
                          : "Latest approved report photo"
                      }
                      className="h-[156px] w-full rounded-lg border border-[#e7ece8] object-cover"
                    />
                  ) : (
                    <div className="flex h-28 w-full items-center justify-center rounded-lg border border-dashed border-line bg-paper px-3 text-center text-xs text-muted">
                      No photo attached
                    </div>
                  )}

                  {parsed.exampleNotice && (
                    <p className="mt-2.5 text-[12.5px] font-bold leading-snug text-ink">
                      {parsed.exampleNotice}
                    </p>
                  )}

                  <dl className="mt-3 space-y-1.5 text-[13px]">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Water</dt>
                      <dd
                        className={`text-right font-bold ${
                          isUnnaturalDye ? "text-alert" : "text-ink"
                        }`}
                      >
                        {WATER_COLOUR_TEXT[labels.water_colour]}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Foam</dt>
                      <dd className="text-right font-bold text-ink">
                        {FOAM_TEXT[labels.foam]}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Outlet seen</dt>
                      <dd className="text-right font-bold text-ink">
                        {outletVisibleText(labels.outlet_visible)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Confidence</dt>
                      <dd className="text-right font-bold text-ink">
                        {CONFIDENCE_TEXT[labels.confidence]}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Date</dt>
                      <dd className="text-right font-bold text-ink">
                        {dateParts.full}
                      </dd>
                    </div>
                  </dl>

                  {hasCasePage && (
                    <Link
                      href={`/outlets/${encodeURIComponent(pin.outletCode!)}`}
                      className="mt-4 flex min-h-11 w-full items-center justify-center rounded-lg border-[1.5px] border-ink bg-white px-4 text-[13.5px] font-bold text-ink transition hover:bg-ink hover:text-white"
                    >
                      Open case page
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
