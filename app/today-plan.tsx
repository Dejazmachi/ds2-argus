"use client";

import {
  CloudRain,
  Droplets,
  Snowflake,
  Thermometer,
  Wrench,
  CheckCircle2,
} from "lucide-react";
import type { Level } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";

// Soil this dry (centibars) means "water soon" on the Watermark scale; the same line as the gauges.
const DRY = 60;
// Rain this heavy (mm) within two days is enough to wait.
const ENOUGH_RAIN = 5;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "60 fields in Pellas and 4 in Larisas": counts by area, no field codes. */
function names(list: Level[]) {
  const byArea = new Map<string, number>();
  for (const l of list)
    byArea.set(
      l.region ?? "other places",
      (byArea.get(l.region ?? "other places") ?? 0) + 1 + l.sharedWith,
    );
  const parts = [...byArea.entries()].sort((a, b) => b[1] - a[1]);
  const text = parts.map(
    ([area, n], i) => `${i === 0 ? plural(n, "field") : n} in ${area}`,
  );
  if (text.length > 3)
    return `${text.slice(0, 2).join(", ")} and ${parts.slice(2).reduce((n, p) => n + p[1], 0)} in other areas`;
  return text.length > 1
    ? `${text.slice(0, -1).join(", ")} and ${text[text.length - 1]}`
    : text[0];
}

// Frost at or below this (°C) can hurt young plants and blossom; heat at or above this stresses crops.
const FROST = 1;
const HEAT = 35;

function dayWord(date: string, i: number) {
  if (i === 0) return "tonight";
  if (i === 1) return "tomorrow";
  return `on ${new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: "long" })}`;
}

/** The first frost or heat day in the next 3 days across these areas. */
function weatherRisk(
  rain: Forecast[],
  areas: Set<string | undefined>,
  kind: "frost" | "heat",
) {
  for (let i = 0; i < 3; i++) {
    const hits = rain
      .filter((f) => areas.has(f.region))
      .map((f) => ({ region: f.region, d: f.days[i] }))
      .filter(
        ({ d }) =>
          d &&
          (kind === "frost"
            ? d.minC !== null && d.minC <= FROST
            : d.maxC !== null && d.maxC >= HEAT),
      );
    if (hits.length) {
      const t =
        kind === "frost"
          ? Math.min(...hits.map((h) => h.d.minC!))
          : Math.max(...hits.map((h) => h.d.maxC!));
      return {
        when: dayWord(hits[0].d.date, i),
        where: hits.map((h) => h.region).join(", "),
        t: Math.round(t),
      };
    }
  }
  return undefined;
}

function rainSoon(rain: Forecast[], region?: string) {
  const f = rain.find((r) => r.region === region);
  const i = f?.days.slice(0, 2).findIndex((d) => d.rainMm >= ENOUGH_RAIN) ?? -1;
  return f && i >= 0
    ? { when: i === 0 ? "today" : "tomorrow", mm: Math.round(f.days[i].rainMm) }
    : undefined;
}

/** Three plain actions for today, from the latest soil readings and the rain forecast. No model call. */
export function TodayPlan({
  levels,
  rain,
  onAsk,
  disabled,
}: {
  levels: Level[];
  rain: Forecast[];
  onAsk: (q: string) => void;
  disabled?: boolean;
}) {
  if (!levels.length) return null;
  const dry = [...levels]
    .filter((l) => l.value !== null && l.value >= DRY)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const wait = dry.filter((l) => rainSoon(rain, l.region));
  const water = dry.filter((l) => !rainSoon(rain, l.region));
  const broken = levels.filter((l) => l.value === null);
  const firstWait = wait[0] && rainSoon(rain, wait[0].region);
  const areas = new Set(levels.map((l) => l.region));
  const frost = weatherRisk(rain, areas, "frost");
  const heat = weatherRisk(rain, areas, "heat");

  const rows = [
    water.length > 0 && {
      Icon: Droplets,
      tone: "text-red-600 dark:text-red-400",
      title: "Water today",
      text: names(water),
    },
    wait.length > 0 && {
      Icon: CloudRain,
      tone: "text-sky-600 dark:text-sky-400",
      title: "Can wait for rain",
      text: `${names(wait)}. Rain is due ${firstWait?.when} (about ${firstWait?.mm} mm).`,
    },
    frost && {
      Icon: Snowflake,
      tone: "text-sky-700 dark:text-sky-300",
      title: "Frost risk",
      text: `Down to ${frost.t}°C ${frost.when} in ${frost.where}. Cover young plants and don't water late in the day.`,
    },
    heat && {
      Icon: Thermometer,
      tone: "text-orange-600 dark:text-orange-400",
      title: "Heat risk",
      text: `Up to ${heat.t}°C ${heat.when} in ${heat.where}. Water early in the morning, not at midday.`,
    },
    broken.length > 0 && {
      Icon: Wrench,
      tone: "text-muted-foreground",
      title: "Check the sensor",
      text: `${names(broken)}. ${plural(broken.length, "sensor")} ${broken.length === 1 ? "isn't" : "aren't"} giving a real reading, so Argus can't tell how dry that soil is.`,
    },
  ].filter(Boolean) as {
    Icon: typeof Droplets;
    tone: string;
    title: string;
    text: string;
  }[];

  return (
    <div className="mb-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-semibold">Today&apos;s plan</p>
        <button
          className="text-xs text-muted-foreground underline disabled:opacity-50"
          disabled={disabled}
          onClick={() =>
            onAsk(
              "Which of my fields should I water today, and which can wait for rain?",
            )
          }
        >
          Why?
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />{" "}
          Nothing needs water today. Your soil is fine.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.title} className="flex gap-3">
              <r.Icon
                className={`mt-0.5 h-5 w-5 shrink-0 ${r.tone}`}
                aria-hidden
              />
              <p className="text-sm">
                <span className="font-semibold">{r.title}: </span>
                {r.text}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
