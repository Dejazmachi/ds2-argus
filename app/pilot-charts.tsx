"use client";

import {
  Bar,
  BarChart,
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
import type { Level, Region } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";

const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];
// Status colours, the same as the gauges: dry, fine, no reading.
const STATUS = { dry: "#f18a59", ok: "#0aac23", offscale: "#8a8f98" };
const tip = {
  contentStyle: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
  },
  labelStyle: { color: "var(--foreground)" },
};
const axis = {
  fontSize: 11,
  stroke: "var(--muted-foreground)",
  tickLine: false,
} as const;

function Figure({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="rounded-2xl border border-border p-4">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <p className="mb-2 text-xs text-muted-foreground">{note}</p>
      <div className="h-56 w-full">{children}</div>
    </figure>
  );
}

/** Scientist overview: dryness trend of the driest sensors, soil state per region, and rain ahead. */
export function PilotCharts({
  levels,
  regions,
  rain,
  limit,
  unit = "cb",
  area,
}: {
  levels: Level[];
  regions: Region[];
  rain: Forecast[];
  limit?: number;
  unit?: string;
  area?: string;
}) {
  // 1. The three driest sensors with a trend, as lines over the data window.
  const driest = levels
    .filter(
      (l) =>
        l.value !== null &&
        (l.trend?.length ?? 0) > 1 &&
        (!area || l.region === area),
    )
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, 3);
  const times = [
    ...new Set(driest.flatMap((l) => l.trend!.map((p) => p.t))),
  ].sort();
  const trend = times.map((t) => {
    const row: Record<string, string | number | null> = {
      t: new Date(t).toLocaleString([], { weekday: "short", hour: "2-digit" }),
    };
    for (const l of driest)
      row[l.field] = l.trend!.find((p) => p.t === t)?.v ?? null;
    return row;
  });

  // 2. Fields by soil state per region.
  const byRegion = regions
    .filter((r) => !area || r.region === area)
    .slice(0, 8)
    .map((r) => ({
      region: r.region,
      Dry: r.dry,
      Fine: r.ok,
      "No reading": r.offscale,
    }));

  // 3. Rain over the next 3 days per region.
  const rainRows = rain
    .filter((f) => !area || f.region === area)
    .slice(0, 8)
    .map((f) => ({
      region: f.region,
      rain: Math.round(f.days.reduce((s, d) => s + d.rainMm, 0) * 10) / 10,
    }));

  if (!trend.length && !byRegion.length) return null;
  return (
    <div className="mb-3 grid gap-3 md:grid-cols-2">
      {trend.length > 1 && (
        <div className="md:col-span-2">
          <Figure
            title={`Soil dryness of the ${driest.length} driest sensors (${unit})`}
            note={`6-hour averages, off-the-scale readings removed.${limit ? ` Dashed line: dry at ${limit} ${unit}.` : ""}`}
          >
            <ResponsiveContainer>
              <LineChart
                data={trend}
                margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="t" {...axis} minTickGap={24} />
                <YAxis {...axis} axisLine={false} width={36} />
                <Tooltip {...tip} formatter={(v) => `${v} ${unit}`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {limit !== undefined && (
                  <ReferenceLine
                    y={limit}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                {driest.map((l, i) => (
                  <Line
                    key={l.field}
                    dataKey={l.field}
                    name={`${l.field}${l.region ? ` (${l.region})` : ""}`}
                    stroke={SERIES[i]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </Figure>
        </div>
      )}
      {byRegion.length > 0 && (
        <Figure
          title="Fields by soil state, per region"
          note="Latest reading per sensor, counted once per field it serves."
        >
          <ResponsiveContainer>
            <BarChart
              data={byRegion}
              layout="vertical"
              margin={{ top: 0, right: 16, bottom: 0, left: 8 }}
            >
              <CartesianGrid stroke="var(--border)" horizontal={false} />
              <XAxis type="number" {...axis} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="region"
                {...axis}
                axisLine={false}
                width={72}
              />
              <Tooltip {...tip} cursor={{ fill: "var(--muted)" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="Dry"
                stackId="s"
                fill={STATUS.dry}
                stroke="var(--card)"
                strokeWidth={1}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Fine"
                stackId="s"
                fill={STATUS.ok}
                stroke="var(--card)"
                strokeWidth={1}
                isAnimationActive={false}
              />
              <Bar
                dataKey="No reading"
                stackId="s"
                fill={STATUS.offscale}
                stroke="var(--card)"
                strokeWidth={1}
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </Figure>
      )}
      {rainRows.length > 0 && (
        <Figure
          title="Rain forecast, next 3 days (mm)"
          note="Open-Meteo, at each region's centre. 5 mm or more in 2 days is enough to delay watering."
        >
          <ResponsiveContainer>
            <BarChart
              data={rainRows}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="region" {...axis} interval={0} fontSize={10} />
              <YAxis {...axis} axisLine={false} width={32} />
              <Tooltip
                {...tip}
                cursor={{ fill: "var(--muted)" }}
                formatter={(v) => `${v} mm`}
              />
              <Bar
                dataKey="rain"
                name="Rain"
                fill="var(--series-1)"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </Figure>
      )}
    </div>
  );
}
