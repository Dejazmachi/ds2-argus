"use client";

import { useState } from "react";
import {
  CloudOff,
  Droplet,
  Droplets,
  Flame,
  Sun,
  ThermometerSun,
} from "lucide-react";
import type { Level } from "@/lib/agent/watch";

// Soil states from the Watermark scale (centibars). Status colours always come with an icon and a word.
const BANDS = [
  {
    key: "wet",
    label: "Wet",
    farmer: "Plenty of water",
    from: 0,
    to: 10,
    color: "#338ced",
    Icon: Droplets,
  },
  {
    key: "good",
    label: "Good",
    farmer: "Just right",
    from: 10,
    to: 30,
    color: "#0aac23",
    Icon: Droplet,
  },
  {
    key: "drying",
    label: "Getting dry",
    farmer: "Water in a few days",
    from: 30,
    to: 60,
    color: "#fbb315",
    Icon: Sun,
  },
  {
    key: "dry",
    label: "Dry",
    farmer: "Water soon",
    from: 60,
    to: 100,
    color: "#f18a59",
    Icon: ThermometerSun,
  },
  {
    key: "very",
    label: "Very dry",
    farmer: "Water now",
    from: 100,
    to: 190,
    color: "#dc3c3d",
    Icon: Flame,
  },
] as const;
const UNKNOWN = {
  key: "unknown",
  label: "No reading",
  farmer: "Check the sensor",
  color: "#8a8f98",
  Icon: CloudOff,
};
const TOP = 190;

function bandOf(v: number | null) {
  if (v === null) return UNKNOWN;
  return BANDS.find((b) => v < b.to) ?? BANDS[BANDS.length - 1];
}

function Wrap({
  simple,
  onClick,
  title,
  children,
}: {
  simple?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (simple)
    return <div className="w-full rounded-xl bg-muted/50 p-3">{children}</div>;
  return (
    <button
      onClick={onClick}
      className="w-full rounded-xl bg-muted/50 p-3 text-left transition hover:bg-muted"
      title={title}
    >
      {children}
    </button>
  );
}

/** Every soil sensor as a level gauge, plus one stacked bar of how many sit in each state. */
export function FieldsGlance({
  levels,
  unit = "cb",
  simple,
  onAsk,
}: {
  levels: Level[];
  unit?: string;
  simple?: boolean;
  onAsk: (q: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  if (!levels.length) return null;

  const fieldsIn = (l: Level) => 1 + l.sharedWith;
  const counts = [...BANDS, UNKNOWN].map((b) => ({
    ...b,
    fields: levels
      .filter((l) => bandOf(l.value).key === b.key)
      .reduce((n, l) => n + fieldsIn(l), 0),
  }));
  const total = counts.reduce((n, c) => n + c.fields, 0);
  // Driest real readings first, unknowns last.
  const sorted = [...levels].sort((a, b) =>
    a.value === null ? 1 : b.value === null ? -1 : b.value - a.value,
  );
  const first = simple ? 4 : 6;
  const shown = showAll ? sorted : sorted.slice(0, first);

  return (
    <div className="mb-3 rounded-2xl border border-border p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">
          {simple ? "How thirsty is the soil?" : "Fields at a glance"}
        </p>
        <p className="text-xs text-muted-foreground">
          {simple
            ? `${total} fields`
            : `${total} fields · ${levels.length} soil sensors`}
        </p>
      </div>

      {/* Stacked bar: share of fields in each soil state. */}
      <div
        className="mt-3 flex h-3 w-full gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label="Fields by soil state"
      >
        {counts
          .filter((c) => c.fields)
          .map((c) => (
            <div
              key={c.key}
              className="h-full first:rounded-l-full last:rounded-r-full"
              style={{
                width: `${(c.fields / total) * 100}%`,
                background: c.color,
              }}
              title={`${c.label}: ${c.fields} fields`}
            />
          ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {counts.map((c) => (
          <li key={c.key} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: c.color }}
              aria-hidden
            />
            <span>{simple ? c.farmer : c.label}</span>
            <span className="tabular-nums text-muted-foreground">
              {c.fields}
            </span>
          </li>
        ))}
      </ul>

      {/* One gauge per sensor. */}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {shown.map((l) => {
          const b = bandOf(l.value);
          const pos =
            l.value === null ? 100 : Math.min(100, (l.value / TOP) * 100);
          return (
            <li key={l.field}>
              {/* Farmer: a plain card, no surprise jump. Scientist: tap to ask about the field. */}
              <Wrap
                simple={simple}
                onClick={() => onAsk(`Should I water field ${l.field} today?`)}
                title={`Ask Argus about ${l.field}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium">
                    {l.field}
                    {l.region && (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {l.region}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium">
                    <b.Icon
                      className="h-3.5 w-3.5"
                      style={{ color: b.color }}
                      aria-hidden
                    />
                    {simple ? b.farmer : b.label}
                  </span>
                </div>
                {/* Gauge: the five zones as a track, a ringed dot at the reading. */}
                <div className="relative mt-2 h-2">
                  <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full opacity-35">
                    {BANDS.map((z) => (
                      <div
                        key={z.key}
                        style={{
                          width: `${((z.to - z.from) / TOP) * 100}%`,
                          background: z.color,
                        }}
                      />
                    ))}
                  </div>
                  {l.value !== null && (
                    <span
                      className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card shadow"
                      style={{ left: `${pos}%`, background: b.color }}
                    />
                  )}
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                  <span>wet</span>
                  <span className="tabular-nums">
                    {l.value === null
                      ? simple
                        ? "no reading"
                        : "sensor off the scale"
                      : simple
                        ? ""
                        : `${l.value} ${unit}`}
                    {l.sharedWith
                      ? simple
                        ? `${l.value === null ? " · " : ""}and ${l.sharedWith} nearby fields`
                        : ` · +${l.sharedWith} fields`
                      : ""}
                  </span>
                  <span>dry</span>
                </div>
              </Wrap>
            </li>
          );
        })}
      </ul>
      {sorted.length > first && (
        <button
          className="mt-3 text-xs text-muted-foreground underline"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll
            ? "Show fewer"
            : simple
              ? `Show all ${sorted.length}`
              : `Show all ${sorted.length} sensors`}
        </button>
      )}
    </div>
  );
}
