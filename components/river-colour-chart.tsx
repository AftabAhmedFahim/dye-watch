"use client";

import { useId, useMemo, useState } from "react";
import type { RiverColour, RiverColourPoint } from "@/lib/types";
import {
  formatSatelliteFullDate,
  formatSatelliteShortDate,
  ratioToColour,
} from "@/lib/river-palette";

function dayTimestamp(isoDate: string): number {
  return Date.parse(`${isoDate}T00:00:00Z`);
}

function buildMonthTicks(points: RiverColourPoint[]): Array<{ ts: number; label: string }> {
  if (points.length === 0) return [];
  const firstTs = dayTimestamp(points[0].date);
  const lastTs = dayTimestamp(points[points.length - 1].date);

  const ticks: Array<{ ts: number; label: string }> = [
    { ts: firstTs, label: formatSatelliteShortDate(points[0].date) },
  ];

  const start = new Date(firstTs);
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const minGapMs = 8 * 24 * 60 * 60 * 1000;

  while (cursor.getTime() < lastTs - minGapMs) {
    if (cursor.getTime() > firstTs + minGapMs) {
      const iso = cursor.toISOString().slice(0, 10);
      ticks.push({ ts: cursor.getTime(), label: formatSatelliteShortDate(iso) });
    }
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  if (lastTs > firstTs) {
    ticks.push({
      ts: lastTs,
      label: formatSatelliteShortDate(points[points.length - 1].date),
    });
  }

  return ticks;
}

const HATCH_STYLE = {
  backgroundImage:
    "repeating-linear-gradient(-45deg, #42524d 0px, #42524d 1.5px, #e6ece7 1.5px, #e6ece7 6.5px)",
} as const;

// `data` is null when the generated satellite file is missing or invalid.
export function RiverColourChart({ data }: { data: RiverColour | null }) {
  const uid = useId().replace(/:/g, "");

  const defaultIndex = useMemo(() => {
    if (!data || data.points.length === 0) return 0;
    for (let i = data.points.length - 1; i >= 0; i--) {
      if (data.points[i].status === "used") return i;
    }
    return data.points.length - 1;
  }, [data]);

  const [selectedIndex, setSelectedIndex] = useState<number>(defaultIndex);

  if (!data || data.points.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-white px-5 py-4 text-sm text-muted">
        No satellite data yet
      </p>
    );
  }

  const points = data.points;
  const safeIndex = Math.min(selectedIndex, points.length - 1);
  const selected = points[safeIndex];

  // Chart geometry (SVG coordinates)
  const width = 880;
  const height = 296;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const timestamps = points.map((p) => dayTimestamp(p.date));
  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);
  const tsSpan = Math.max(1, maxTs - minTs);

  const usedValues = points.flatMap((p) =>
    p.status === "used" ? [p.ratio, p.upstream] : [],
  );
  const minVal = usedValues.length ? Math.min(0.95, ...usedValues) : 0.95;
  const maxVal = usedValues.length ? Math.max(1.24, ...usedValues) : 1.24;
  const yMin = Math.floor((minVal - 0.02) * 20) / 20;
  const yMax = Math.ceil((maxVal + 0.02) * 20) / 20;

  const xForTs = (ts: number) => padLeft + ((ts - minTs) / tsSpan) * plotW;
  const yForVal = (val: number) =>
    padTop + ((yMax - val) / (yMax - yMin)) * plotH;

  // Y grid ticks (1.0, 1.1, 1.2, or any 0.1 step inside range)
  const yTicks: number[] = [];
  for (
    let v = Math.ceil(yMin * 10) / 10;
    v <= yMax + 0.001;
    v = Math.round((v + 0.1) * 10) / 10
  ) {
    if (v >= yMin + 0.02 && v <= yMax - 0.01) {
      yTicks.push(v);
    }
  }

  const xTicks = buildMonthTicks(points);

  // Split continuous line segments across rejected dates (never bridge haze gaps)
  const factorySegments: string[] = [];
  const upstreamSegments: string[] = [];
  let currentFactory: string[] = [];
  let currentUpstream: string[] = [];

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.status === "used") {
      const x = xForTs(timestamps[i]).toFixed(1);
      currentFactory.push(`${x},${yForVal(pt.ratio).toFixed(1)}`);
      currentUpstream.push(`${x},${yForVal(pt.upstream).toFixed(1)}`);
    } else {
      if (currentFactory.length > 0) {
        factorySegments.push(`M${currentFactory.join("L")}`);
        currentFactory = [];
      }
      if (currentUpstream.length > 0) {
        upstreamSegments.push(`M${currentUpstream.join("L")}`);
        currentUpstream = [];
      }
    }
  }
  if (currentFactory.length > 0) {
    factorySegments.push(`M${currentFactory.join("L")}`);
  }
  if (currentUpstream.length > 0) {
    upstreamSegments.push(`M${currentUpstream.join("L")}`);
  }

  const selectedX = xForTs(timestamps[safeIndex]);
  const hatchPatternId = `chart-hatch-${uid}`;

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[248px_1fr] lg:items-start lg:gap-10">
        {/* Left selected-date readout */}
        <div>
          <h3 className="text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
            {formatSatelliteFullDate(selected.date)}
          </h3>

          {selected.status === "used" ? (
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center gap-3.5">
                <span
                  aria-hidden="true"
                  className="block h-12 w-14 shrink-0 rounded-t-lg rounded-b-[3px]"
                  style={{ backgroundColor: ratioToColour(selected.ratio) }}
                />
                <div>
                  <p className="text-[22px] font-extrabold leading-none tabular-nums text-ink">
                    {selected.ratio.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">Factory stretch</p>
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <span
                  aria-hidden="true"
                  className="block h-12 w-14 shrink-0 rounded-b-lg rounded-t-[3px]"
                  style={{ backgroundColor: ratioToColour(selected.upstream) }}
                />
                <div>
                  <p className="text-[22px] font-extrabold leading-none tabular-nums text-ink">
                    {selected.upstream.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">Water upstream</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="block h-24 w-14 shrink-0 rounded-lg border border-line"
                style={HATCH_STYLE}
              />
              <div>
                <p className="text-[19px] font-extrabold leading-snug text-ink">
                  Rejected: haze
                </p>
                <p className="mt-1 text-[13px] leading-snug text-muted">
                  Too few clear water pixels remained after the haze check.
                </p>
              </div>
            </div>
          )}

          <p className="mt-5 max-w-[26ch] text-[13px] leading-relaxed text-muted">
            Median green/red ratio. Lower values mean browner or darker water.
          </p>
        </div>

        {/* Right interactive SVG line chart */}
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-x-6 gap-y-2 pl-2 text-[13px] font-bold text-ink sm:pl-8">
            <span className="inline-flex items-center gap-2">
              <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden="true">
                <line x1="0" y1="6" x2="26" y2="6" stroke="#007d5e" strokeWidth="2.4" />
                <rect x="9" y="2" width="8" height="8" fill="#007d5e" />
              </svg>
              Factory stretch
            </span>
            <span className="inline-flex items-center gap-2">
              <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden="true">
                <line
                  x1="0"
                  y1="6"
                  x2="26"
                  y2="6"
                  stroke="#4a8fd0"
                  strokeWidth="2.2"
                  strokeDasharray="4 3"
                />
                <circle cx="13" cy="6" r="4" fill="#4a8fd0" />
              </svg>
              Water upstream
            </span>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Line chart of the Buriganga river green to red colour ratio from ${formatSatelliteShortDate(points[0].date)} to ${formatSatelliteShortDate(points[points.length - 1].date)}`}
              className="h-auto w-full select-none"
            >
              <defs>
                <pattern
                  id={hatchPatternId}
                  width="7"
                  height="7"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="7" height="7" fill="#e6ece7" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="7"
                    stroke="#52605c"
                    strokeWidth="1.6"
                  />
                </pattern>
              </defs>

              {/* Horizontal grid lines */}
              {yTicks.map((tick) => {
                const y = yForVal(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#dce4df"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="12"
                      fill="#4f5d59"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Baseline x-axis */}
              <line
                x1={padLeft}
                y1={padTop + plotH}
                x2={width - padRight}
                y2={padTop + plotH}
                stroke="#8d9b96"
                strokeWidth="1.2"
              />

              {/* X-axis tick labels */}
              {xTicks.map((tick, idx) => {
                const x = xForTs(tick.ts);
                const anchor =
                  idx === 0
                    ? "start"
                    : idx === xTicks.length - 1
                      ? "end"
                      : "middle";
                return (
                  <text
                    key={`${tick.ts}-${tick.label}`}
                    x={x}
                    y={height - 10}
                    textAnchor={anchor}
                    fontSize="12"
                    fill="#4f5d59"
                  >
                    {tick.label}
                  </text>
                );
              })}

              {/* Rejected haze vertical hatched bands */}
              {points.map((pt, idx) => {
                if (pt.status === "used") return null;
                const cx = xForTs(timestamps[idx]);
                const bandW = 14;
                return (
                  <g key={pt.date}>
                    <rect
                      x={cx - bandW / 2}
                      y={padTop}
                      width={bandW}
                      height={plotH}
                      fill={`url(#${hatchPatternId})`}
                    />
                    <text
                      x={cx - bandW / 2 - 8}
                      y={padTop + 14}
                      textAnchor="end"
                      fontSize="12"
                      fontWeight="700"
                      fill="#10211d"
                    >
                      Rejected: haze
                    </text>
                  </g>
                );
              })}

              {/* Active date crosshair */}
              <line
                x1={selectedX}
                y1={padTop}
                x2={selectedX}
                y2={padTop + plotH}
                stroke="#10211d"
                strokeWidth="1.5"
              />

              {/* Upstream dashed blue line */}
              {upstreamSegments.map((d, i) => (
                <path
                  key={`up-${i}`}
                  d={d}
                  fill="none"
                  stroke="#4a8fd0"
                  strokeWidth="2.2"
                  strokeDasharray="5 5"
                  strokeLinejoin="round"
                />
              ))}

              {/* Factory stretch solid teal line */}
              {factorySegments.map((d, i) => (
                <path
                  key={`fac-${i}`}
                  d={d}
                  fill="none"
                  stroke="#007d5e"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              ))}

              {/* Data point markers */}
              {points.map((pt, idx) => {
                if (pt.status !== "used") return null;
                const cx = xForTs(timestamps[idx]);
                const yUp = yForVal(pt.upstream);
                const yFac = yForVal(pt.ratio);
                const isSelected = idx === safeIndex;

                return (
                  <g key={pt.date}>
                    <circle
                      cx={cx}
                      cy={yUp}
                      r={isSelected ? 6.5 : 3.8}
                      fill="#4a8fd0"
                      stroke="#f7f9f7"
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                    <rect
                      x={cx - (isSelected ? 5.5 : 3.2)}
                      y={yFac - (isSelected ? 5.5 : 3.2)}
                      width={isSelected ? 11 : 6.4}
                      height={isSelected ? 11 : 6.4}
                      fill="#007d5e"
                      stroke="#f7f9f7"
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                  </g>
                );
              })}

              {/* Interactive hit targets for every date */}
              {points.map((pt, idx) => {
                const cx = xForTs(timestamps[idx]);
                const prevX =
                  idx === 0 ? padLeft : (xForTs(timestamps[idx - 1]) + cx) / 2;
                const nextX =
                  idx === points.length - 1
                    ? width - padRight
                    : (cx + xForTs(timestamps[idx + 1])) / 2;
                return (
                  <rect
                    key={`hit-${pt.date}`}
                    x={prevX}
                    y={padTop}
                    width={Math.max(12, nextX - prevX)}
                    height={plotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onClick={() => setSelectedIndex(idx)}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* 12-swatch interactive date strip */}
      <div
        role="group"
        aria-label="Choose a satellite date"
        className="mt-7 grid grid-cols-6 gap-2 sm:gap-2.5 lg:grid-cols-12"
      >
        {points.map((pt, idx) => {
          const isSelected = idx === safeIndex;
          const shortLabel = formatSatelliteShortDate(pt.date);
          const ariaLabel =
            pt.status === "used"
              ? `${formatSatelliteFullDate(pt.date)}: factory stretch ${pt.ratio.toFixed(2)}, upstream ${pt.upstream.toFixed(2)}`
              : `${formatSatelliteFullDate(pt.date)}: rejected for haze`;

          return (
            <button
              key={pt.date}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              aria-pressed={isSelected}
              aria-label={ariaLabel}
              className="group cursor-pointer text-left focus-visible:outline-none"
            >
              <span
                className={`block h-14 w-full overflow-hidden rounded-lg transition-transform sm:h-[68px] ${
                  isSelected
                    ? "ring-2 ring-ink ring-offset-2 ring-offset-paper"
                    : "group-hover:scale-[1.03] group-focus-visible:ring-2 group-focus-visible:ring-river group-focus-visible:ring-offset-2"
                }`}
              >
                {pt.status === "used" ? (
                  <span className="flex h-full w-full flex-col">
                    <span
                      className="flex-1"
                      style={{ backgroundColor: ratioToColour(pt.ratio) }}
                    />
                    <span
                      className="flex-1"
                      style={{ backgroundColor: ratioToColour(pt.upstream) }}
                    />
                  </span>
                ) : (
                  <span
                    className="block h-full w-full"
                    style={HATCH_STYLE}
                  />
                )}
              </span>
              <span
                className={`mt-2 block text-[11.5px] sm:text-[12px] ${
                  isSelected
                    ? "font-bold text-ink"
                    : "font-normal text-muted group-hover:text-ink"
                }`}
              >
                {shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 max-w-2xl text-[12.5px] leading-relaxed text-muted">
        Each swatch shows the factory stretch on top and water upstream below.
        The shades stand for the ratio. They are not sampled from the images.{" "}
        {data.credit.endsWith(".") ? data.credit : `${data.credit}.`}
      </p>
    </div>
  );
}
