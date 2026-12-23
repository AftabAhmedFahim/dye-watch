"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { DHAKA_AREA } from "@/lib/types";

export type PinCoords = {
  lat: number;
  lng: number;
};

// Buriganga river stretch from Postogola bridge to Pagla bridge.
const BURIGANGA_CENTER: [number, number] = [23.675, 90.441];
const DEFAULT_ZOOM = 13;

const PICKER_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42" aria-hidden="true">
  <path d="M17 2C9.3 2 3 8.3 3 16c0 10.2 14 24 14 24s14-13.8 14-24C31 8.3 24.7 2 17 2z" fill="#b42a45" stroke="#ffffff" stroke-width="2.5"/>
  <circle cx="17" cy="16" r="5.5" fill="#ffffff"/>
</svg>`;

export function isInsideDhaka(coords: PinCoords): boolean {
  return (
    coords.lat >= DHAKA_AREA.minLat &&
    coords.lat <= DHAKA_AREA.maxLat &&
    coords.lng >= DHAKA_AREA.minLng &&
    coords.lng <= DHAKA_AREA.maxLng
  );
}

export function PinPickerMap({
  pin,
  onChange,
}: {
  pin: PinCoords | null;
  onChange: (coords: PinCoords) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const onChangeRef = useRef(onChange);

  const [mapReady, setMapReady] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [manualDraft, setManualDraft] = useState<{
    lat: string;
    lng: string;
  } | null>(null);

  const manualLat = manualDraft ? manualDraft.lat : pin ? pin.lat.toFixed(5) : "";
  const manualLng = manualDraft ? manualDraft.lng : pin ? pin.lng.toFixed(5) : "";

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;

    async function initMap() {
      try {
        const L = await import("leaflet");
        if (cancelled || !container) return;
        leafletRef.current = L;

        const map = L.map(container, {
          center: BURIGANGA_CENTER,
          zoom: DEFAULT_ZOOM,
          scrollWheelZoom: false,
        });
        mapRef.current = map;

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
            setTilesFailed(true);
          }
        });

        tiles.addTo(map);

        map.on("click", (event: import("leaflet").LeafletMouseEvent) => {
          onChangeRef.current({
            lat: Number(event.latlng.lat.toFixed(6)),
            lng: Number(event.latlng.lng.toFixed(6)),
          });
        });

        if (!cancelled) {
          setMapReady(true);
        }
      } catch (error) {
        console.error("Could not load pin picker map", error);
        if (!cancelled) {
          setTilesFailed(true);
        }
      }
    }

    initMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      markerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Sync pin prop onto the Leaflet marker.
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (!pin) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const pos: [number, number] = [pin.lat, pin.lng];

    if (!markerRef.current) {
      const icon = L.divIcon({
        html: PICKER_PIN_SVG,
        className: "dye-watch-picker-pin",
        iconSize: [34, 42],
        iconAnchor: [17, 40],
      });

      const marker = L.marker(pos, {
        icon,
        draggable: true,
        title: "Selected report place",
        alt: "Selected report place",
      });

      marker.on("dragend", () => {
        const next = marker.getLatLng();
        onChangeRef.current({
          lat: Number(next.lat.toFixed(6)),
          lng: Number(next.lng.toFixed(6)),
        });
      });

      marker.addTo(map);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(pos);
    }

    if (!map.getBounds().contains(pos)) {
      map.setView(pos, Math.max(map.getZoom(), 14));
    }
  }, [pin, mapReady]);

  function applyManualCoords() {
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setManualDraft(null);
    onChange({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    });
  }

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border border-line bg-white">
        <div className="relative h-[280px] w-full sm:h-[320px]">
          <div
            ref={containerRef}
            aria-label="Map to pick the report location"
            className="h-full w-full"
          />
          {!mapReady && !tilesFailed && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-paper/80 text-sm text-muted">
              Loading map...
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-white px-3 py-2 text-xs text-muted">
          <span>Tap the map to drop or move the pin.</span>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            © OpenStreetMap contributors
          </a>
        </div>
      </div>

      {tilesFailed && (
        <div className="rounded-lg border border-line bg-paper p-3 text-sm">
          <p className="font-medium text-ink">
            Map tiles did not load. You can use &ldquo;Use my location&rdquo; or
            enter Dhaka coordinates below.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="block text-xs text-muted">
              Latitude ({DHAKA_AREA.minLat}–{DHAKA_AREA.maxLat})
              <input
                type="number"
                step="0.0001"
                value={manualLat}
                onChange={(e) =>
                  setManualDraft({ lat: e.target.value, lng: manualLng })
                }
                onBlur={applyManualCoords}
                placeholder="23.6750"
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-white px-3 text-sm text-ink"
              />
            </label>
            <label className="block text-xs text-muted">
              Longitude ({DHAKA_AREA.minLng}–{DHAKA_AREA.maxLng})
              <input
                type="number"
                step="0.0001"
                value={manualLng}
                onChange={(e) =>
                  setManualDraft({ lat: manualLat, lng: e.target.value })
                }
                onBlur={applyManualCoords}
                placeholder="90.4410"
                className="mt-1 min-h-11 w-full rounded-md border border-line bg-white px-3 text-sm text-ink"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={applyManualCoords}
            className="mt-2 min-h-10 rounded-md border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-line/30"
          >
            Set coordinates
          </button>
        </div>
      )}
    </div>
  );
}
