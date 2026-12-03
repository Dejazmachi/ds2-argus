"use client";

import { useEffect, useState } from "react";
import { CloudRain, Droplets, Sun } from "lucide-react";
import { MapView } from "@/components/map-view";
import { Button } from "@/components/ui/button";
import type { Live, Region, Watch } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";

// Status colours for the map, from the chart palette (validated for light and dark).
const COLOURS = { dry: "#f47230", offscale: "#8a8f98", ok: "#00b894" };

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function countdown(ms: number) {
  if (ms <= 0) return "due now";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return h >= 48
    ? `in ${Math.round(h / 24)} days`
    : `in ${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

/** "Water today", "Water in about 9 hours", "Water in about 3 days" */
function plainDue(ms: number) {
  if (ms <= 0) return "Water now";
  const h = ms / 3_600_000;
  if (h < 1) return "Water within the hour";
  if (h < 36) return `Water in about ${Math.round(h)} hours`;
  return `Water in about ${Math.round(h / 24)} days`;
}

/** "Live · 261 fields · 52 of 60 sensors reporting · newest reading 11:00 · next check in 0:42" */
export function LiveStrip({
  live,
  nextCheck,
  refreshing,
  simple,
}: {
  live?: Live;
  nextCheck: number;
  refreshing: boolean;
  simple?: boolean;
}) {
  const now = useNow();
  const left = Math.max(0, Math.ceil((nextCheck - now) / 1000));
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
      <span className="flex items-center gap-1.5 font-medium">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        Live
      </span>
      {live && simple && (
        <span>
          Watching {live.fields} fields · last reading {clock(live.newest)}
        </span>
      )}
      {live && !simple && (
        <>
          <span>{live.fields} fields</span>
          <span>
            {live.reporting} of {live.sensors} sensors reporting
          </span>
          <span>newest reading {clock(live.newest)}</span>
        </>
      )}
      <span className="text-muted-foreground">
        {refreshing
          ? "checking now..."
          : simple
            ? `checks again in ${left} seconds`
            : `next check in 0:${String(left).padStart(2, "0")}`}
      </span>
    </div>
  );
}

/** Fields getting drier, with a live countdown to when their trend crosses the dry line. */
export function WateringWatch({
  watch,
  onAsk,
  disabled,
  simple,
}: {
  watch: Watch[];
  onAsk: (q: string) => void;
  disabled?: boolean;
  simple?: boolean;
}) {
  const now = useNow();
  if (!watch.length) return null;
  return (
    <div className="mb-3 rounded-lg border border-border p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Droplets
          className="h-4 w-4 text-sky-600 dark:text-sky-400"
          aria-hidden
        />{" "}
        Watering watch
      </p>
      <p className="mb-2 text-xs text-muted-foreground">
        {simple
          ? "Fields that will need water soon, soonest first. A guess from how fast they are drying."
          : null}
      </p>
      <p className={simple ? "hidden" : "mb-2 text-xs text-muted-foreground"}>
        Fields still below the dry line of {watch[0].limit} {watch[0].unit} but
        drying. The countdown follows the last 24 hours&apos; trend, so treat it
        as an estimate.
      </p>
      <ul className="divide-y divide-border">
        {watch.map((w) => (
          <li
            key={w.field}
            className="flex items-center justify-between gap-3 py-1.5 text-sm"
          >
            <span className="min-w-0">
              <span className="font-medium">{w.field}</span>
              {w.region && (
                <span className="text-muted-foreground"> ({w.region})</span>
              )}
              <span
                className={
                  simple ? "hidden" : "block text-xs text-muted-foreground"
                }
              >
                soil dryness {w.value} {w.unit}, rising {w.perHour} {w.unit}
                /hour
                {w.sharedWith
                  ? ` · ${w.sharedWith} more fields on this sensor`
                  : ""}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span
                className={
                  simple
                    ? "text-sm font-medium"
                    : "font-mono text-xs tabular-nums"
                }
              >
                {simple
                  ? plainDue(Date.parse(w.dueAt) - now)
                  : countdown(Date.parse(w.dueAt) - now)}
              </span>
              <Button
                variant="outline"
                className="px-2 py-1 text-xs"
                disabled={disabled}
                onClick={() => onAsk(`Should I water field ${w.field} today?`)}
              >
                {simple ? "Should I water?" : "Ask"}
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One circle per region, sized by fields and coloured by the worst common status. */
export function RegionMap({
  regions,
  area,
  onSelect,
  simple,
}: {
  regions: Region[];
  area?: string;
  onSelect?: (region: string) => void;
  simple?: boolean;
}) {
  if (!regions.length) return null;
  const pins = regions.map((r) => {
    const status =
      r.dry >= r.ok && r.dry >= r.offscale
        ? "dry"
        : r.offscale > r.ok
          ? "offscale"
          : "ok";
    return {
      id: r.region,
      selected: area === r.region,
      lat: r.lat,
      lng: r.lng,
      color: COLOURS[status],
      radius: Math.min(16, 6 + Math.sqrt(r.fields)),
      name: simple ? r.region : undefined,
      label: simple
        ? `${r.region}: ${r.fields} fields, ${r.dry} need water. Tap to pick.`
        : `${r.region}: ${r.fields} fields. ${r.dry} dry, ${r.ok} fine, ${r.offscale} off the scale.`,
    };
  });
  return (
    <div className="mb-3">
      <MapView
        pins={pins}
        zoom={6}
        center={[39.2, 23.0]}
        fit
        className={simple ? "h-60" : "h-80"}
        onSelect={onSelect}
      />
      <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        <span>
          <span style={{ color: COLOURS.dry }}>●</span>{" "}
          {simple ? "many need water" : "mostly dry"}
        </span>
        <span>
          <span style={{ color: COLOURS.ok }}>●</span>{" "}
          {simple ? "doing fine" : "mostly fine"}
        </span>
        <span>
          <span style={{ color: COLOURS.offscale }}>●</span>{" "}
          {simple ? "no reading" : "mostly off the scale"}
        </span>
        <span>
          {simple
            ? "Tap a circle to see only that area. Tap it again to see everything."
            : "Circles sit at each region's centre; the data gives regions, not field locations."}
        </span>
      </p>
    </div>
  );
}

function dayName(date: string, i: number) {
  if (i === 0) return "Today";
  if (i === 1) return "Tomorrow";
  return new Date(`${date}T12:00:00`).toLocaleDateString([], {
    weekday: "long",
  });
}

/** Rain in the next 3 days per region, from Open-Meteo, with a plain verdict for the farmer. */
export function RainOutlook({
  rain,
  area,
  simple,
}: {
  rain: Forecast[];
  area?: string;
  simple?: boolean;
}) {
  const list = area ? rain.filter((f) => f.region === area) : rain.slice(0, 4);
  if (!list.length) return null;
  const soon = list
    .flatMap((f) =>
      f.days.slice(0, 2).map((d, i) => ({ ...d, i, region: f.region })),
    )
    .filter((d) => d.rainMm >= 5)
    .sort((a, b) => a.i - b.i)[0];
  return (
    <div className="mb-3 rounded-2xl border border-border p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <CloudRain
          className="h-4 w-4 text-sky-600 dark:text-sky-400"
          aria-hidden
        />{" "}
        Rain in the next 3 days
      </p>
      <p className="mt-1 text-sm">
        {soon
          ? `Rain is coming ${soon.i === 0 ? "today" : "tomorrow"}${area ? "" : ` in ${soon.region}`} (about ${Math.round(soon.rainMm)} mm). You may be able to wait before watering.`
          : "No real rain is expected. Water as planned."}
      </p>
      <ul className="mt-3 space-y-2">
        {list.map((f) => (
          <li key={f.region} className="flex flex-wrap items-center gap-2">
            {!area && (
              <span className="w-24 shrink-0 truncate text-xs font-medium">
                {f.region}
              </span>
            )}
            <span className="grid flex-1 grid-cols-3 gap-2">
              {f.days.map((d, i) => {
                const wet = d.rainMm >= 1;
                const Icon = wet ? CloudRain : Sun;
                return (
                  <span
                    key={d.date}
                    className="flex items-center gap-1.5 rounded-lg bg-muted/50 px-2 py-1.5 text-xs"
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${wet ? "text-sky-600 dark:text-sky-400" : "text-amber-500"}`}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {dayName(d.date, i)}
                      </span>
                      <span className="block text-muted-foreground">
                        {wet ? `${d.rainMm} mm rain` : "dry"}
                        {!simple && d.rainChance !== null
                          ? ` · ${d.rainChance}%`
                          : ""}
                      </span>
                    </span>
                  </span>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Forecast from Open-Meteo, for the centre of each area.
      </p>
    </div>
  );
}
