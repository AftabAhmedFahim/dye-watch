import { useId } from "react";
import type { RiverColourPoint } from "@/lib/types";
import { ratioToColour } from "@/lib/river-palette";

/**
 * Simplified vector outline of the real Buriganga pilot stretch from
 * satellite/pilot_stretch.geojson (Postogola bridge NW to Pagla bridge SE),
 * projected onto a 1000 x 1000 canvas covering:
 *   lng: 90.405 .. 90.480
 *   lat: 23.635 .. 23.705
 */
const MAP_BOUNDS = {
  minLng: 90.405,
  maxLng: 90.48,
  minLat: 23.635,
  maxLat: 23.705,
} as const;

const RIVER_PATH =
  "M30,-30 L120.3,73.5 L144.2,96.3 L145.8,110.4 L156.2,108.9 L159.1,121.8 L174.9,128.0 L177.8,146.0 L162.2,151.4 L162.3,156.6 L168.9,157.7 L171.7,165.4 L183.3,161.3 L204.6,177.7 L200.9,190.7 L236.6,215.8 L242.1,228.6 L265.9,243.7 L277.9,258.9 L288.4,262.6 L289.9,272.9 L308.6,290.6 L312.7,302.2 L332.5,312.1 L336.6,326.2 L357.7,336.2 L358.0,350.4 L371.0,348.8 L383.1,362.8 L390.9,362.7 L395.1,379.4 L401.7,379.2 L427.0,407.2 L458.7,427.2 L466.6,427.1 L475.9,438.5 L501.0,453.6 L516.6,448.1 L531.2,459.5 L524.9,471.2 L552.9,504.2 L562.4,526.0 L575.6,530.9 L591.6,548.7 L589.2,561.6 L597.3,573.1 L623.8,593.2 L630.5,606.0 L628.2,620.2 L644.0,630.3 L685.8,697.9 L712.2,716.8 L715.2,737.3 L753.8,777.9 L754.0,788.2 L802.9,820.9 L832.3,855.2 L839.1,871.9 L858.9,880.5 L855.3,898.7 L867.4,920.4 L965,1035 L1015,1005 L874.0,921.5 L871.9,877.7 L853.3,862.6 L843.7,837.0 L830.5,826.9 L822.4,810.3 L809.2,804.0 L809.1,797.6 L774.6,771.1 L743.7,725.2 L725.3,715.2 L707.8,689.8 L703.6,671.8 L691.7,665.5 L676.8,638.7 L647.6,609.6 L646.0,595.4 L636.7,586.6 L631.1,567.3 L621.9,563.6 L601.8,534.3 L584.6,524.3 L584.5,516.6 L571.3,510.3 L545.6,461.8 L519.1,441.6 L501.6,414.9 L481.8,402.3 L478.9,388.2 L468.4,384.5 L458.9,366.6 L444.3,354.0 L425.9,347.9 L414.2,350.6 L408.9,345.6 L407.3,332.7 L379.5,311.3 L368.6,288.3 L345.1,286.1 L329.1,269.6 L318.7,271.1 L305.4,259.7 L272.0,219.1 L257.0,188.4 L185.1,117.5 L182.3,105.9 L165.1,95.9 L158.3,79.3 L150.4,74.2 L78,-28 Z";

function projectPoint(lat: number, lng: number): [number, number] {
  const x =
    ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) *
    1000;
  const y =
    ((MAP_BOUNDS.maxLat - lat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) *
    1000;
  return [x, y];
}

/** Subtle stylized urban blocks & waterbodies flanking the Buriganga. */
const URBAN_BLOBS: ReadonlyArray<{
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rot?: number;
  shade: string;
}> = [
  // East bank (Dhaka / Postogola / Shyampur / Pagla / Fatullah)
  { x: 265, y: 70, w: 62, h: 48, r: 8, rot: -12, shade: "#cfdcd5" },
  { x: 350, y: 40, w: 85, h: 52, r: 10, rot: 8, shade: "#d8e3dd" },
  { x: 460, y: 110, w: 72, h: 58, r: 12, rot: -18, shade: "#cbd9d1" },
  { x: 560, y: 65, w: 110, h: 66, r: 10, rot: 14, shade: "#d5e0da" },
  { x: 690, y: 130, w: 92, h: 74, r: 14, rot: -8, shade: "#cad7d0" },
  { x: 380, y: 185, w: 54, h: 38, r: 8, rot: 22, shade: "#d4e0d9" },
  { x: 495, y: 235, w: 96, h: 62, r: 10, rot: -25, shade: "#c5d4cc" },
  { x: 625, y: 265, w: 118, h: 86, r: 8, rot: 36, shade: "#bdcdc5" },
  { x: 775, y: 240, w: 74, h: 55, r: 12, rot: -15, shade: "#d3dfd8" },
  { x: 855, y: 125, w: 90, h: 68, r: 14, rot: 10, shade: "#cbd8d1" },
  { x: 625, y: 410, w: 88, h: 52, r: 10, rot: -20, shade: "#d1ddd6" },
  { x: 745, y: 420, w: 104, h: 64, r: 14, rot: 16, shade: "#c7d6ce" },
  { x: 870, y: 360, w: 82, h: 60, r: 12, rot: -10, shade: "#d5e0da" },
  { x: 740, y: 545, w: 92, h: 58, r: 10, rot: 24, shade: "#cedbd4" },
  { x: 855, y: 530, w: 96, h: 76, r: 14, rot: -14, shade: "#c5d4cc" },
  { x: 810, y: 665, w: 78, h: 54, r: 10, rot: 12, shade: "#d2ded7" },
  { x: 910, y: 690, w: 88, h: 64, r: 12, rot: -18, shade: "#c8d7cf" },
  { x: 915, y: 820, w: 72, h: 58, r: 10, rot: 14, shade: "#d3dfd8" },
  // West bank (Keraniganj / Pangaon)
  { x: 45, y: 170, w: 68, h: 48, r: 12, rot: 16, shade: "#d5e0da" },
  { x: 110, y: 270, w: 84, h: 56, r: 14, rot: -14, shade: "#cedbd4" },
  { x: 205, y: 365, w: 76, h: 50, r: 12, rot: 18, shade: "#d4e0d9" },
  { x: 95, y: 430, w: 92, h: 64, r: 14, rot: -12, shade: "#c9d7d0" },
  { x: 290, y: 465, w: 112, h: 68, r: 16, rot: 24, shade: "#c6d5cd" },
  { x: 180, y: 560, w: 86, h: 56, r: 12, rot: -18, shade: "#d4e0d9" },
  { x: 405, y: 580, w: 94, h: 62, r: 14, rot: 12, shade: "#cbd9d1" },
  { x: 315, y: 685, w: 108, h: 68, r: 16, rot: -10, shade: "#d2ded7" },
  { x: 485, y: 710, w: 88, h: 54, r: 12, rot: 20, shade: "#c7d6ce" },
  { x: 565, y: 810, w: 102, h: 64, r: 14, rot: -16, shade: "#cedbd4" },
  { x: 425, y: 845, w: 94, h: 60, r: 12, rot: 10, shade: "#d6e1db" },
  { x: 675, y: 895, w: 86, h: 54, r: 12, rot: -12, shade: "#c9d8d0" },
];

/** Small pond/texture dots to echo the organic cartographic backdrop. */
const FINE_DOTS: ReadonlyArray<readonly [number, number, number]> = [
  [310, 145, 9], [425, 95, 11], [520, 165, 8], [640, 190, 10],
  [735, 290, 9], [820, 310, 12], [580, 330, 8], [685, 485, 11],
  [795, 480, 9], [895, 445, 10], [835, 610, 8], [935, 615, 12],
  [215, 295, 10], [345, 410, 9], [250, 505, 11], [440, 520, 8],
  [370, 620, 10], [520, 650, 9], [460, 775, 11], [615, 755, 8],
  [540, 885, 10], [720, 835, 9], [160, 355, 8], [665, 95, 9],
  [815, 185, 10], [925, 250, 11], [485, 315, 7], [600, 465, 8],
];

type BurigangaMapArtProps = {
  mode: "bands" | "pin" | "plain";
  points?: RiverColourPoint[];
  pin?: {
    lat: number;
    lng: number;
    isUnnaturalDye: boolean;
  };
  viewBox?: string;
  className?: string;
  fadeLeft?: boolean;
};

export function BurigangaMapArt({
  mode,
  points = [],
  pin,
  viewBox,
  className = "",
  fadeLeft = false,
}: BurigangaMapArtProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `river-clip-${uid}`;
  const hatchId = `river-hatch-${uid}`;
  const fadeId = `river-fade-${uid}`;

  // Compute viewBox: for "pin" mode without explicit viewBox, zoom cleanly around the pin.
  let resolvedViewBox = viewBox ?? "0 0 1000 1000";
  let pinXY: [number, number] | null = null;
  if (pin) {
    pinXY = projectPoint(pin.lat, pin.lng);
    if (!viewBox) {
      const span = 440;
      const vx = Math.max(0, Math.min(1000 - span, pinXY[0] - span * 0.56));
      const vy = Math.max(0, Math.min(1000 - span, pinXY[1] - span * 0.48));
      resolvedViewBox = `${vx.toFixed(0)} ${vy.toFixed(0)} ${span} ${span}`;
    }
  }

  // Axis for slicing the Buriganga into N equal perpendicular bands (NW to SE ~ 48 deg).
  const bandItems = points.length > 0 ? points : [];
  const bandStart = 40;
  const bandEnd = 1000;
  const bandStep =
    bandItems.length > 0 ? (bandEnd - bandStart) / bandItems.length : 0;

  // Determine pin icon scale relative to viewBox width so pins stay consistent size.
  const vbParts = resolvedViewBox.split(" ").map(Number);
  const vbWidth = vbParts[2] || 1000;
  const pinScale = vbWidth / 440;

  return (
    <svg
      viewBox={resolvedViewBox}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={RIVER_PATH} />
        </clipPath>
        <pattern
          id={hatchId}
          width="11"
          height="11"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="11" height="11" fill="#edf2ee" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="11"
            stroke="#42524d"
            strokeWidth="3.2"
          />
        </pattern>
        {fadeLeft && (
          <linearGradient id={fadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#e7ece8" stopOpacity="1" />
            <stop offset="32%" stopColor="#e7ece8" stopOpacity="0.95" />
            <stop offset="56%" stopColor="#e7ece8" stopOpacity="0.4" />
            <stop offset="76%" stopColor="#e7ece8" stopOpacity="0" />
          </linearGradient>
        )}
      </defs>

      {/* Base cartographic land tone */}
      <rect x="-200" y="-200" width="1400" height="1400" fill="#e7ece8" />

      {/* Subtle urban blocks and waterbodies */}
      <g opacity="0.88">
        {URBAN_BLOBS.map((b, idx) => (
          <rect
            key={idx}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={b.r}
            fill={b.shade}
            transform={
              b.rot
                ? `rotate(${b.rot} ${b.x + b.w / 2} ${b.y + b.h / 2})`
                : undefined
            }
          />
        ))}
        {FINE_DOTS.map(([cx, cy, r], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} fill="#cedbd4" />
        ))}
      </g>

      {/* Crisp white arterial roads (Dhaka-Narayanganj / Postogola / Keraniganj) */}
      <g fill="none" stroke="#f7f9f7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 290,-20 C 370,130 480,290 610,445 C 720,580 830,725 975,895" strokeWidth="14" opacity="0.92" />
        <path d="M 110,160 C 215,310 350,485 495,645 C 615,780 715,895 815,1030" strokeWidth="10" opacity="0.85" />
        <path d="M 45,250 L 315,180 L 660,115 L 1020,60" strokeWidth="7" opacity="0.72" />
        <path d="M 180,620 L 535,445 L 860,295 L 1030,220" strokeWidth="8" opacity="0.75" />
        <path d="M 520,0 L 555,215 L 675,380 L 915,495" strokeWidth="6" opacity="0.65" />
        <path d="M 260,860 L 635,660 L 980,535" strokeWidth="6" opacity="0.65" />
      </g>

      {/* Buriganga River: either 12 satellite colour bands or solid river teal */}
      {mode === "bands" && bandItems.length > 0 ? (
        <g clipPath={`url(#${clipId})`}>
          <g transform="rotate(48 500 500)">
            {bandItems.map((pt, idx) => {
              const x0 = bandStart + idx * bandStep;
              const fill =
                pt.status === "used"
                  ? ratioToColour(pt.ratio)
                  : `url(#${hatchId})`;
              return (
                <rect
                  key={pt.date}
                  x={x0}
                  y={-260}
                  width={bandStep + 1}
                  height={1520}
                  fill={fill}
                  stroke="#f7f9f7"
                  strokeWidth="3.5"
                />
              );
            })}
          </g>
        </g>
      ) : (
        <path d={RIVER_PATH} fill="#2f6f65" />
      )}

      {/* Optional pin marker projected onto its exact lat/lng along the river */}
      {mode === "pin" && pinXY && pin && (
        <g
          transform={`translate(${pinXY[0].toFixed(1)}, ${pinXY[1].toFixed(1)}) scale(${pinScale.toFixed(3)})`}
        >
          <path
            d="M0,-44 C-11.5,-44 -20,-35.5 -20,-24.5 C-20,-10 0,0 0,0 C0,0 20,-10 20,-24.5 C20,-35.5 11.5,-44 0,-44 Z"
            fill={pin.isUnnaturalDye ? "#bf1744" : "#10211d"}
            stroke="#ffffff"
            strokeWidth="3.5"
          />
          {pin.isUnnaturalDye ? (
            <rect x="-6.5" y="-31" width="13" height="13" rx="1.5" fill="#ffffff" />
          ) : (
            <circle cx="0" cy="-24.5" r="6.5" fill="#ffffff" />
          )}
        </g>
      )}

      {/* Left fade into hero background so left-side typography stays razor sharp */}
      {fadeLeft && (
        <rect
          x={vbParts[0]}
          y={vbParts[1]}
          width={vbParts[2]}
          height={vbParts[3]}
          fill={`url(#${fadeId})`}
        />
      )}
    </svg>
  );
}
