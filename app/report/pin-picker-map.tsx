"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { BURIGANGA_RIVER_LATLNGS } from "@/lib/buriganga-outline";
import { DHAKA_AREA } from "@/lib/types";

export type PinCoords = {
  lat: number;
  lng: number;
};

// Buriganga river stretch from Postogola bridge to Pagla bridge.
const BURIGANGA_CENTER: [number, number] = [23.666, 90.449];
const DEFAULT_ZOOM = 14;

const PICKER_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 32 42" aria-hidden="true" style="filter: drop-shadow(0 3px 6px rgba(16,33,29,0.28));">
  <path d="M16 2C8.8 2 3 7.8 3 15c0 10.2 13 24 13 24s13-13.8 13-24C29 7.8 23.2 2 16 2z" fill="#10211d" stroke="#ffffff" stroke-width="2.6"/>
  <circle cx="16" cy="15" r="5.2" fill="#ffffff"/>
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

  const manualLat = manualDraft
    ? manualDraft.lat
    : pin
      ? pin.lat.toFixed(5)
      : "";
  const manualLng = manualDraft
    ? manualDraft.lng
    : pin
      ? pin.lng.toFixed(5)
      : "";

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
          zoomControl: false,
          attributionControl: false,
        });
        L.control.zoom({ position: "bottomright" }).addTo(map);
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
            setTilesFailed(true);
          }
        });

        tiles.addTo(map);

        L.polygon(BURIGANGA_RIVER_LATLNGS, {
          fillColor: "#2f6f65",
          fillOpacity: 0.72,
          stroke: false,
          interactive: false,
        }).addTo(map);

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
        iconSize: [34, 44],
        iconAnchor: [17, 42],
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
      <div className="overflow-hidden rounded-xl bg-[#e6ece8]">
        <div className="relative h-[300px] w-full sm:h-[360px]">
          <div
            ref={containerRef}
            aria-label="Map to pick the report location"
            className="dye-watch-map h-full w-full"
          />
          {!mapReady && !tilesFailed && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-hero/80 text-sm text-muted">
              Loading map...
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
        <span>Tap the map to drop or move the pin.</span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="text-ink underline underline-offset-2 hover:text-river"
        >
          © OpenStreetMap contributors
        </a>
      </div>

      {tilesFailed && (
        <div className="rounded-xl border border-line bg-white p-4 text-sm">
          <p className="font-semibold text-ink">
            Map tiles did not load. You can use &ldquo;Use my location&rdquo; or
            enter Dhaka coordinates below.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-muted">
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
                className="field mt-1"
              />
            </label>
            <label className="block text-xs font-medium text-muted">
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
                className="field mt-1"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={applyManualCoords}
            className="btn btn-secondary mt-3 min-h-10 px-4 text-xs"
          >
            Set coordinates
          </button>
        </div>
      )}
    </div>
  );
}
