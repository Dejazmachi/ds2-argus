"use client";

import { CloudRain, Droplets, Wrench, CheckCircle2 } from "lucide-react";
import type { Level } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";

// Soil this dry (centibars) means "water soon" on the Watermark scale; the same line as the gauges.
const DRY = 60;
// Rain this heavy (mm) within two days is enough to wait.
const ENOUGH_RAIN = 5;

function names(list: Level[]) {
  const fields = list.reduce((n, l) => n + 1 + l.sharedWith, 0);
  const shown = list.slice(0, 3).map((l) => l.field);
  const more = fields - shown.length;
  return `${shown.join(", ")}${more > 0 ? ` and ${more} more field${more === 1 ? "" : "s"}` : ""}`;
}

function rainSoon(rain: Forecast[], region?: string) {
  const f = rain.find((r) => r.region === region);
  const i = f?.days.slice(0, 2).findIndex((d) => d.rainMm >= ENOUGH_RAIN) ?? -1;
  return f && i >= 0 ? { when: i === 0 ? "today" : "tomorrow", mm: Math.round(f.days[i].rainMm) } : undefined;
}

/** Three plain actions for today, from the latest soil readings and the rain forecast. No model call. */
export function TodayPlan({ levels, rain, onAsk, disabled }: { levels: Level[]; rain: Forecast[]; onAsk: (q: string) => void; disabled?: boolean }) {
  if (!levels.length) return null;
  const dry = [...levels].filter((l) => l.value !== null && l.value >= DRY).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const wait = dry.filter((l) => rainSoon(rain, l.region));
  const water = dry.filter((l) => !rainSoon(rain, l.region));
  const broken = levels.filter((l) => l.value === null);
  const firstWait = wait[0] && rainSoon(rain, wait[0].region);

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
    broken.length > 0 && {
      Icon: Wrench,
      tone: "text-muted-foreground",
      title: "Check the sensor",
      text: `${names(broken)}. No real reading, so Argus can't tell how dry the soil is.`,
    },
  ].filter(Boolean) as { Icon: typeof Droplets; tone: string; title: string; text: string }[];

  return (
    <div className="mb-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-semibold">Today&apos;s plan</p>
        <button
          className="text-xs text-muted-foreground underline disabled:opacity-50"
          disabled={disabled}
          onClick={() => onAsk("Which of my fields should I water today, and which can wait for rain?")}
        >
          Why?
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden /> Nothing needs water today. Your soil is fine.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={r.title} className="flex gap-3">
              <r.Icon className={`mt-0.5 h-5 w-5 shrink-0 ${r.tone}`} aria-hidden />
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
