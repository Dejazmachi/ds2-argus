"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CloudRain,
  Droplets,
  Snowflake,
  Thermometer,
  Wrench,
} from "lucide-react";
import type { Level, Live, Watch } from "@/lib/agent/watch";
import type { Forecast } from "@/lib/weather";
import { TIMING, useStored } from "./today-plan";

// The board is dark in both themes, like a control room. Colours are tuned for a dark surface.
const C = {
  red: "#ff6b6b",
  amber: "#fbb315",
  sky: "#5ab0ff",
  ice: "#9fd8ff",
  green: "#3ddc84",
  grey: "#9aa3ad",
};

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const pad = (n: number) => String(n).padStart(2, "0");

function Tile({
  hint,
  Icon,
  value,
  label,
  color,
  note,
}: {
  hint?: string;
  Icon: typeof Droplets;
  value: string;
  label: string;
  color: string;
  note?: string;
}) {
  return (
    <div
      title={hint}
      className="rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10 sm:p-4"
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/60">
        <Icon className="h-3.5 w-3.5" style={{ color }} aria-hidden /> {label}
      </div>
      <p
        className="mt-1 font-mono text-3xl font-bold tabular-nums sm:text-4xl"
        style={{ color }}
      >
        {value}
      </p>
      {note && <p className="mt-0.5 text-xs text-white/60">{note}</p>}
    </div>
  );
}

/** The farmer's control-room view: today's verdict, a live countdown to the next thirsty field, and four big numbers. */
export function MissionBoard({
  levels,
  rain,
  watch,
  live,
  area,
  onAsk,
  disabled,
  target,
}: {
  levels: Level[];
  rain: Forecast[];
  watch: Watch[];
  live?: Live;
  area?: string;
  onAsk?: (q: string) => void;
  disabled?: boolean;
  /** Where to draw the board; inline when not given. */
  target?: HTMLElement | null;
}) {
  const now = useNow();
  const [timing] = useStored<string>("argus.timing", "normal");
  const [useWeather] = useStored<boolean>("argus.weather", true);

  const dryAt = TIMING.find((t) => t.key === timing)?.at ?? 60;
  const fields = (list: Level[]) =>
    list.reduce((n, l) => n + 1 + l.sharedWith, 0);
  const thirsty = levels.filter((l) => l.value !== null && l.value >= dryAt);
  const broken = levels.filter((l) => l.value === null);
  const areas = new Set<string | undefined>(
    levels.length
      ? levels.map((l) => l.region)
      : area
        ? [area]
        : rain.map((f) => f.region),
  );
  const ahead = useWeather ? rain.filter((f) => areas.has(f.region)) : [];
  const rainMm = Math.max(
    0,
    ...ahead.map((f) => f.days.slice(0, 2).reduce((n, d) => n + d.rainMm, 0)),
  );
  const mins = ahead
    .flatMap((f) => f.days.map((d) => d.minC))
    .filter((t): t is number => t !== null);
  const coldest = mins.length ? Math.round(Math.min(...mins)) : undefined;
  const maxes = ahead
    .flatMap((f) => f.days.map((d) => d.maxC))
    .filter((t): t is number => t !== null);
  const hottest = maxes.length ? Math.round(Math.max(...maxes)) : undefined;

  const next = watch
    .filter((w) => !area || w.region === area)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const left = next && now !== null ? Date.parse(next.dueAt) - now : undefined;
  const t = left !== undefined ? parts(left) : undefined;
  const thirstyNow = fields(thirsty);
  const where = [...new Set(thirsty.map((l) => l.region).filter(Boolean))]
    .slice(0, 2)
    .join(" and ");

  const verdict = !levels.length
    ? {
        word: "No soil reading",
        color: C.grey,
        sub: `${area ?? "This area"} has no live soil sensor right now. The weather below still applies, and you can ask Argus about its watering and harvest records.`,
      }
    : thirstyNow > 0
      ? {
          word: "Water now",
          color: C.red,
          sub: `${thirstyNow} field${thirstyNow === 1 ? "" : "s"}${where ? ` in ${where}` : ""} ${thirstyNow === 1 ? "is" : "are"} thirsty`,
        }
      : {
          word: "All good",
          color: C.green,
          sub: "No field needs water right now",
        };

  const board = (
    <section
      aria-label="Today at a glance"
      className="mt-6 overflow-hidden rounded-3xl bg-[#0b1220] p-4 text-white shadow-lg ring-1 ring-black/10 dark:ring-white/15 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
        <span className="flex items-center gap-2 font-semibold uppercase tracking-widest">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70"
              style={{ background: C.green }}
            />
            <span
              className="relative inline-flex h-2.5 w-2.5 rounded-full"
              style={{ background: C.green }}
            />
          </span>
          Live {area ? `· ${area}` : "· all areas"}
        </span>
        <span className="font-mono tabular-nums">
          {now !== null
            ? new Date(now).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            : "--:--:--"}
          {live
            ? ` · last reading ${new Date(live.newest).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
            : ""}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col justify-between rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
              Today
            </p>
            <p
              className="mt-1 flex items-center gap-3 text-4xl font-extrabold tracking-tight sm:text-5xl"
              style={{ color: verdict.color }}
            >
              {thirstyNow > 0 && (
                <span className="relative flex h-3.5 w-3.5">
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                    style={{ background: C.red }}
                  />
                  <span
                    className="relative inline-flex h-3.5 w-3.5 rounded-full"
                    style={{ background: C.red }}
                  />
                </span>
              )}
              {verdict.word}
            </p>
            <p className="mt-1 text-sm text-white/80">{verdict.sub}</p>
          </div>

          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
              {next
                ? "Next field gets thirsty in"
                : thirstyNow > 0
                  ? "After these"
                  : "Next field gets thirsty"}
            </p>
            {t ? (
              <>
                <p
                  className="mt-1 flex items-baseline gap-1 font-mono text-5xl font-bold tabular-nums sm:text-6xl"
                  style={{ color: C.amber }}
                >
                  {pad(t.h)}
                  <span className="text-base font-semibold text-white/50">
                    h
                  </span>
                  {pad(t.m)}
                  <span className="text-base font-semibold text-white/50">
                    m
                  </span>
                  {pad(t.s)}
                  <span className="text-base font-semibold text-white/50">
                    s
                  </span>
                </p>
                <p className="mt-1 text-sm text-white/80">
                  Field {next!.field}
                  {next!.region ? ` in ${next!.region}` : ""}, if it keeps
                  drying like the last 24 hours
                </p>
              </>
            ) : (
              <p className="mt-1 text-2xl font-bold text-white/85">
                {thirstyNow > 0
                  ? "No other field is close to dry."
                  : "Not soon. No field is drying fast."}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
          <Tile
            Icon={Droplets}
            hint="Fields whose soil sensor says the soil is past your watering line (set it in Today's plan)."
            label="Fields to water"
            value={String(thirstyNow)}
            color={thirstyNow ? C.red : C.green}
            note={
              !levels.length
                ? "no soil sensor here"
                : thirstyNow
                  ? "soil is dry"
                  : "none today"
            }
          />
          <Tile
            Icon={CloudRain}
            hint="Most rain expected in the next 2 days in your areas, from the public Open-Meteo forecast. 5 mm or more usually means you can wait."
            label="Rain, next 2 days"
            value={
              !useWeather
                ? "Off"
                : rainMm >= 1
                  ? `${Math.round(rainMm)} mm`
                  : "None"
            }
            color={C.sky}
            note={
              !useWeather
                ? "forecast turned off"
                : rainMm >= 5
                  ? "you can wait to water"
                  : "don't count on rain"
            }
          />
          {coldest !== undefined && coldest <= 1 ? (
            <Tile
              Icon={Snowflake}
              hint="Coldest temperature in the next 3 days. At 1°C or below, frost can hurt young plants and blossom."
              label="Frost"
              value={`${coldest}°C`}
              color={C.ice}
              note="cover young plants"
            />
          ) : hottest !== undefined && hottest >= 35 ? (
            <Tile
              Icon={Thermometer}
              hint="Hottest temperature in the next 3 days. At 35°C or above, crops get stressed."
              label="Heat"
              value={`${hottest}°C`}
              color={C.amber}
              note="water early morning"
            />
          ) : (
            <Tile
              Icon={Thermometer}
              hint="Coldest temperature in the next 3 days, from the public forecast."
              label="Coldest night"
              value={coldest !== undefined ? `${coldest}°C` : "–"}
              color={C.grey}
              note="no frost or heat risk"
            />
          )}
          <Tile
            Icon={Wrench}
            hint="Sensors whose reading is off the scale, so Argus can't tell how dry that soil is."
            label="Sensors to check"
            value={String(broken.length)}
            color={broken.length ? C.grey : C.green}
            note={
              !levels.length
                ? "no soil sensor here"
                : broken.length
                  ? "no real reading"
                  : "all working"
            }
          />
        </div>
      </div>
      {onAsk && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/60">Ask Argus:</span>
          {[
            "What happens if I wait 2 days to water?",
            "Which field should I water first?",
            "Is frost a risk for my fields this week?",
          ].map((q) => (
            <button
              key={q}
              disabled={disabled}
              onClick={() => onAsk(area ? `${q} (my area is ${area})` : q)}
              className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/15 transition hover:bg-white/20 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </section>
  );
  return target ? createPortal(board, target) : board;
}
