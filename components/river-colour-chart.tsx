"use client";

import type { RiverColour } from "@/lib/types";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";

type ChartPoint = RiverColour["points"][number];

function shortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${day}/${month}`;
}

function RiverTooltip({ active, payload }: TooltipContentProps) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;

  if (!active || !point) return null;

  return (
    <div className="panel px-3 py-2 text-sm">
      <p className="font-semibold">{point.date}</p>
      {point.status === "used" ? (
        <>
          <p>Factory stretch: {point.ratio.toFixed(3)}</p>
          <p>Upstream: {point.upstream.toFixed(3)}</p>
          <p className="text-muted">Water pixels kept: {(point.kept * 100).toFixed(0)}%</p>
        </>
      ) : (
        <p className="font-medium text-alert">Rejected: haze</p>
      )}
    </div>
  );
}

// `data` is null when the generated satellite file is missing or invalid.
export function RiverColourChart({ data }: { data: RiverColour | null }) {
  if (!data) return <p>No satellite data yet</p>;

  const rejected = data.points.filter((point) => point.status !== "used");

  return (
    <div className="panel p-4 sm:p-6">
      <p className="max-w-prose text-sm">
        The river&apos;s colour changed over the season. This shows colour, not a
        chemical measurement or a source.
      </p>
      <div className="mt-4 h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.points} margin={{ top: 12, right: 12, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              tick={{ fontSize: 12 }}
              minTickGap={20}
            />
            <YAxis
              dataKey="ratio"
              domain={["dataMin - 0.04", "dataMax + 0.04"]}
              tick={{ fontSize: 12 }}
              tickFormatter={(value: number) => value.toFixed(2)}
              width={42}
            />
            {/* Keep empty values, so that a rejected date still shows its reason. */}
            <Tooltip content={RiverTooltip} filterNull={false} />
            <Legend wrapperStyle={{ fontSize: "0.875rem", paddingTop: "0.5rem" }} />
            {rejected.map((point) => (
              <ReferenceLine
                key={point.date}
                x={point.date}
                stroke="#b42a45"
                strokeDasharray="4 4"
                label={{ value: "Rejected: haze", position: "insideTop", fill: "#b42a45", fontSize: 11 }}
              />
            ))}
            <Line
              type="monotone"
              dataKey="ratio"
              name="Factory stretch"
              stroke="#1d655c"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              connectNulls={false}
            />
            <Line
              type="monotone"
              dataKey="upstream"
              name="Water upstream"
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-muted">
        Median green/red ratio. Lower values mean browner or darker water.
      </p>
      <p className="mt-2 text-xs text-muted">{data.credit}</p>
    </div>
  );
}
