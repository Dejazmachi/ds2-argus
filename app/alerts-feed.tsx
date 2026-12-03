"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Database, RefreshCw } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/loading";
import type { Feed } from "@/lib/agent/alerts";
import { LiveStrip, RainOutlook, RegionMap, WateringWatch } from "./live-panel";
import { FieldsGlance } from "./fields-glance";
import { TodayPlan } from "./today-plan";
import { MissionBoard } from "./mission-board";
import { WateringHistory } from "./watering-history";
import { PilotCharts } from "./pilot-charts";
import { MapPin } from "lucide-react";

const REFRESH_MS = 60_000;

export function AlertsFeed({
  onAsk,
  disabled,
  view = "farmer",
  area = "",
  onAreas,
  onArea,
}: {
  onAsk: (q: string) => void;
  disabled?: boolean;
  view?: "farmer" | "scientist";
  area?: string;
  onAreas?: (areas: string[]) => void;
  onArea?: (area: string) => void;
}) {
  const [feed, setFeed] = useState<Feed>();
  // The farmer board renders full width above the page columns (see ask-panel's #argus-board).
  const [boardSlot, setBoardSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setBoardSlot(document.getElementById("argus-board")), [view]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(true);
  const [nextCheck, setNextCheck] = useState(() => Date.now() + REFRESH_MS);

  const load = useCallback(async () => {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/alerts", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok)
        throw new Error(body.error ?? `Request failed (${res.status})`);
      setFeed(body);
      onAreas?.((body as Feed).regions.map((r) => r.region));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't check the data.");
    } finally {
      setBusy(false);
      setNextCheck(Date.now() + REFRESH_MS);
    }
  }, [onAreas]);

  useEffect(() => {
    load();
    // Live monitoring: check the Connector again every minute.
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const alertList = feed && (
    <ul className="space-y-2">
      {feed.alerts
        .filter(
          (a) =>
            view === "scientist" ||
            (a.level === "warning" &&
              (!area || `${a.title} ${a.why}`.includes(area))),
        )
        .map((a, i) => (
          <li
            key={i}
            className="flex gap-3 rounded-lg border border-border p-3"
          >
            {a.level === "warning" ? (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-label="Warning"
              />
            ) : (
              <Database
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                aria-label="Data problem"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {view === "farmer" ? (a.simple ?? a.title) : a.title}
              </p>
              {view === "scientist" && (
                <p className="text-xs text-muted-foreground">
                  {a.pilot} · {a.datasetName}
                </p>
              )}
              <p className="mt-1 text-sm">
                {view === "farmer" ? (a.simpleWhy ?? a.why) : a.why}
              </p>
            </div>
            <Button
              variant="outline"
              className="h-fit shrink-0 px-2 py-1 text-xs"
              onClick={() => onAsk(a.ask)}
              disabled={disabled}
            >
              {view === "farmer" ? "What should I do?" : "Ask Argus"}
            </Button>
          </li>
        ))}
    </ul>
  );

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <CardTitle className="mb-0">
          {view === "farmer"
            ? area
              ? `Your ${area} fields`
              : "All your fields"
            : "Argus is watching"}
        </CardTitle>
        <Button
          variant="ghost"
          className="px-2 py-1 text-xs"
          onClick={load}
          disabled={busy}
          aria-label="Check again"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Check again
        </Button>
      </div>

      {busy && !feed && (
        <Loading
          label={
            view === "farmer"
              ? "Checking your fields..."
              : "Checking every dataset..."
          }
        />
      )}
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {feed && (
        <>
          {view === "farmer" ? (
            <MissionBoard
              levels={(feed.levels ?? []).filter(
                (l) => !area || l.region === area,
              )}
              rain={feed.rain ?? []}
              watch={feed.watch ?? []}
              live={feed.live}
              area={area}
              onAsk={onAsk}
              disabled={disabled}
              target={boardSlot}
            />
          ) : (
            <LiveStrip
              live={feed.live}
              nextCheck={nextCheck}
              refreshing={busy}
            />
          )}
          {view === "farmer" && (feed.regions ?? []).length > 1 && (
            <div className="mb-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                <MapPin className="h-4 w-4 text-primary" aria-hidden /> Pick
                your area
              </p>
              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Your area"
              >
                {[
                  {
                    region: "",
                    fields: feed.regions.reduce((n, r) => n + r.fields, 0),
                  },
                  ...feed.regions,
                ].map((r) => {
                  const on = area === r.region;
                  return (
                    <button
                      key={r.region || "all"}
                      role="radio"
                      aria-checked={on}
                      onClick={() => onArea?.(r.region)}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      {r.region || "All areas"}{" "}
                      <span
                        className={on ? "opacity-80" : "text-muted-foreground"}
                      >
                        {r.fields}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {view === "farmer" && (
            <TodayPlan
              levels={(feed.levels ?? []).filter(
                (l) => !area || l.region === area,
              )}
              rain={feed.rain ?? []}
              onAsk={onAsk}
              disabled={disabled}
            />
          )}
          {view === "farmer" && (
            <RegionMap
              regions={feed.regions ?? []}
              area={area}
              simple
              onSelect={(r) => onArea?.(r === area ? "" : r)}
            />
          )}
          <RainOutlook
            rain={feed.rain ?? []}
            area={area}
            simple={view === "farmer"}
          />
          <WateringHistory
            wettings={feed.wettings ?? []}
            rain={feed.rain ?? []}
            area={area}
            simple={view === "farmer"}
          />
          <FieldsGlance
            levels={(feed.levels ?? []).filter(
              (l) => !area || l.region === area,
            )}
            unit={feed.scale?.unit}
            simple={view === "farmer"}
            onAsk={onAsk}
          />
          <WateringWatch
            watch={(feed.watch ?? []).filter((w) => !area || w.region === area)}
            onAsk={onAsk}
            disabled={disabled}
            simple={view === "farmer"}
          />
          {view === "scientist" && (
            <PilotCharts
              levels={feed.levels ?? []}
              regions={feed.regions ?? []}
              rain={feed.rain ?? []}
              limit={feed.scale?.limit}
              unit={feed.scale?.unit}
            />
          )}
          {view === "scientist" && <RegionMap regions={feed.regions ?? []} />}
          {view === "scientist" && (
            <p className="mb-3 text-xs text-muted-foreground">
              Checked {feed.checked.length} datasets
              {feed.failed.length
                ? `. Couldn't reach: ${feed.failed.join(", ")}`
                : ""}
              .{feed.alerts.length === 0 && " Nothing needs attention."}
            </p>
          )}
          {view === "farmer" ? (
            <details className="group rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-semibold">
                More warnings and history (
                {
                  feed.alerts.filter(
                    (a) =>
                      a.level === "warning" &&
                      (!area || `${a.title} ${a.why}`.includes(area)),
                  ).length
                }
                )
                <span className="ml-1 font-normal text-muted-foreground">
                  tap to open
                </span>
              </summary>
              <div className="mt-3">{alertList}</div>
            </details>
          ) : (
            alertList
          )}
          {view === "farmer" && feed.alerts.some((a) => a.level === "data") && (
            <p className="mt-3 text-xs text-muted-foreground">
              A few sensors may need a look, because some of their readings
              don&apos;t make sense. The Scientist view has the details.
            </p>
          )}
        </>
      )}
    </Card>
  );
}
