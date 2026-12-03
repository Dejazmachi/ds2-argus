"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CloudRain, Droplets, History } from "lucide-react";
import type { Wetting } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";

const WATER = "#338ced";
const RAIN = "#8a8f98";
const DAY = 86_400_000;

function rainOn(rain: Forecast[], region: string | undefined, date: string) {
  return (
    rain.find((f) => f.region === region)?.past.find((d) => d.date === date)
      ?.rainMm ?? 0
  );
}

/** Watering history from the soil sensors: each time the soil got much wetter, and whether rain explains it. */
export function WateringHistory({
  wettings,
  rain,
  area,
  simple,
}: {
  wettings: Wetting[];
  rain: Forecast[];
  area?: string;
  simple?: boolean;
}) {
  const [range, setRange] = useState<"day" | "week">("week");
  const now = Date.now();
  const all = wettings
    .filter((w) => !area || w.region === area)
    .map((w) => {
      const date = w.at.slice(0, 10);
      const mm = rainOn(rain, w.region, date);
      return {
        ...w,
        date,
        rainMm: mm,
        cause: mm >= 2 ? ("rain" as const) : ("watering" as const),
      };
    });
  const shown = all.filter(
    (w) => now - Date.parse(w.at) <= (range === "day" ? DAY : 7 * DAY),
  );
  const waterings = shown.filter((w) => w.cause === "watering");
  const fields = (list: typeof shown) =>
    list.reduce((n, w) => n + 1 + w.sharedWith, 0);
  const areas = new Set(all.map((w) => w.region));
  const rainWeek = Math.max(
    0,
    ...rain
      .filter((f) => !area || f.region === area || areas.has(f.region))
      .map((f) => f.past.reduce((n, d) => n + d.rainMm, 0)),
  );
  const last = waterings[0];

  // One bar per day for the last 7 days.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * DAY);
    const key = d.toISOString().slice(0, 10);
    const today = shown.filter((w) => w.date === key);
    return {
      day: d.toLocaleDateString([], { weekday: "short" }),
      Watering: fields(today.filter((w) => w.cause === "watering")),
      Rain: fields(today.filter((w) => w.cause === "rain")),
    };
  });

  const when = (iso: string) =>
    new Date(iso).toLocaleString([], {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="mb-3 rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <History className="h-4 w-4 text-primary" aria-hidden /> Watering
          history
        </p>
        <div
          className="inline-flex rounded-lg border border-border p-0.5 text-xs"
          role="tablist"
          aria-label="Period"
        >
          {(
            [
              ["day", "Last 24 hours"],
              ["week", "Last 7 days"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={range === k}
              onClick={() => setRange(k)}
              className={`rounded-md px-2.5 py-1 ${range === k ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Found from the soil sensors: each time the soil suddenly got much
        wetter. If it hadn&apos;t rained that day, it was most likely watering.
        The sensors keep 7 days, so a month view isn&apos;t possible yet.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          {
            label: "fields watered",
            value: String(fields(waterings)),
            color: WATER,
          },
          {
            label: "wetted by rain",
            value: String(fields(shown) - fields(waterings)),
            color: RAIN,
          },
          {
            label: "rain, last 7 days",
            value: `${Math.round(rainWeek)} mm`,
            color: RAIN,
          },
          {
            label: "last watering",
            value: last
              ? new Date(last.at).toLocaleDateString([], {
                  weekday: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "None",
            color: WATER,
          },
        ].map((t) => (
          <div key={t.label} className="rounded-xl bg-muted/50 p-3">
            <p
              className="text-xl font-bold tabular-nums"
              style={{ color: t.color }}
            >
              {t.value}
            </p>
            <p className="text-xs text-muted-foreground">{t.label}</p>
          </div>
        ))}
      </div>

      {range === "week" && (
        <div className="mt-3 h-40 w-full">
          <ResponsiveContainer>
            <BarChart
              data={days}
              margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
            >
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                fontSize={11}
                stroke="var(--muted-foreground)"
                tickLine={false}
              />
              <YAxis
                fontSize={11}
                stroke="var(--muted-foreground)"
                tickLine={false}
                axisLine={false}
                width={28}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  fontSize: 12,
                }}
                cursor={{ fill: "var(--muted)" }}
                formatter={(v) => `${v} fields`}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="Watering"
                stackId="a"
                fill={WATER}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Rain"
                stackId="a"
                fill={RAIN}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No watering or rain showed up in the soil{" "}
          {range === "day" ? "in the last 24 hours" : "this week"}.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {shown.slice(0, 8).map((w, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="font-medium">{when(w.at)}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {w.field}
                  {w.region ? ` (${w.region})` : ""}
                  {w.sharedWith ? ` and ${w.sharedWith} nearby` : ""}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {simple
                    ? `Soil went from dry to moist`
                    : `Soil dryness ${w.from} → ${w.to} cb`}
                  {w.rainMm >= 2
                    ? `, ${w.rainMm} mm rain that day`
                    : ", no rain that day"}
                </span>
              </span>
              <span
                className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white"
                style={{ background: w.cause === "watering" ? WATER : RAIN }}
              >
                {w.cause === "watering" ? (
                  <Droplets className="h-3 w-3" aria-hidden />
                ) : (
                  <CloudRain className="h-3 w-3" aria-hidden />
                )}
                {w.cause === "watering" ? "Watered" : "Rain"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
