// Live monitoring for sensor data: how many fields report, which fields are closest to needing water
// (from the soil-dryness trend), and a per-region summary for the map. Plain maths, no model call.
import type { Dataset, Row } from "@/lib/ds2/types";

const HOUR = 3_600_000;

export type Live = { dataset: string; fields: number; sensors: number; reporting: number; newest: string };
export type Watch = {
  field: string;
  region?: string;
  column: string;
  value: number;
  unit?: string;
  limit: number;
  perHour: number;
  /** When the last 24 hours' trend reaches the limit (ISO time). */
  dueAt: string;
  sharedWith: number;
};
/** Latest soil reading per sensor, for the level gauges. Value null means off the scale (no real reading). */
export type Level = {
  field: string;
  region?: string;
  value: number | null;
  sharedWith: number;
  /** Soil dryness every 6 hours over the data window (real readings only), for the Scientist chart. */
  trend?: { t: string; v: number }[];
};
export type Region = { region: string; fields: number; dry: number; offscale: number; ok: number; lat: number; lng: number };

/** Approximate centres of the Greek regional units in the pilot data (the data gives regions, not field coordinates). */
const CENTRES: Record<string, [number, number]> = {
  larisas: [39.64, 22.42], pellas: [40.8, 22.1], lakonias: [37.0, 22.5], imathias: [40.52, 22.2],
  magnisias: [39.36, 22.94], karditsas: [39.36, 21.92], kozanis: [40.3, 21.79], dramas: [41.15, 24.15],
  thessalonikis: [40.64, 22.94], trikalon: [39.55, 21.77], fthiotidas: [38.9, 22.43], kilkis: [40.99, 22.87],
  serron: [41.09, 23.55], florinas: [40.78, 21.41], messinias: [37.04, 22.11], argolidas: [37.63, 22.73],
  ilias: [37.67, 21.44], achaias: [38.25, 21.73], kavalas: [40.94, 24.41], xanthis: [41.14, 24.89],
  rodopis: [41.12, 25.4], evrou: [41.0, 26.0], pierias: [40.27, 22.5], chalkidikis: [40.37, 23.44],
  viotias: [38.43, 23.1], korinthias: [37.9, 22.88], arkadias: [37.5, 22.37], ioanninon: [39.66, 20.85],
  aitoloakarnanias: [38.6, 21.4], irakleiou: [35.3, 25.1], chanion: [35.5, 24.0], kastorias: [40.52, 21.26],
  grevenon: [40.08, 21.42], evvoias: [38.5, 23.8], attikis: [38.0, 23.7], prevezas: [39.0, 20.75], artas: [39.16, 20.98],
};

export function centreOf(region?: string | null) {
  if (!region) return undefined;
  const key = region.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  return CENTRES[key];
}

/** The column this dataset warns on when it gets too high (soil dryness), with its limit and scale ceiling. */
function watchedColumn(dataset: Dataset) {
  const limit = dataset.limits?.find((l) => l.above !== undefined);
  if (!limit) return undefined;
  const field = dataset.fields.find((f) => f.name === limit.column);
  return { column: limit.column, limit: limit.above!, max: field?.max, unit: field?.unit };
}

export function watchSensors(
  dataset: Dataset,
  rows: Row[],
): { live: Live; watch: Watch[]; regions: Region[]; levels: Level[]; scale: { limit: number; max?: number; unit?: string } } | undefined {
  const watched = watchedColumn(dataset);
  const t = dataset.timeField;
  const g = dataset.groupField;
  if (!watched || !g || (dataset.cadenceHours ?? 24) > 24 * 300 || !rows.length) return undefined;

  const times = rows.map((r) => Date.parse(String(r[t]))).filter(Number.isFinite);
  const newest = Math.max(...times);
  const byPlace = new Map<string, Row[]>();
  for (const r of rows) byPlace.set(String(r[g]), [...(byPlace.get(String(r[g])) ?? []), r]);

  const sensors = new Set<string>();
  const reporting = new Set<string>();
  const regions = new Map<string, Region>();
  const bySensor = new Map<string, Watch>();
  const watch: Watch[] = [];
  const levels = new Map<string, Level>();

  for (const [place, placeRows] of byPlace) {
    const sorted = placeRows.sort((a, b) => String(a[t]).localeCompare(String(b[t])));
    const last = sorted[sorted.length - 1];
    const sensor = String(last.soil_sensor ?? place);
    sensors.add(sensor);
    if (newest - Date.parse(String(last[t])) <= 3 * HOUR) reporting.add(sensor);

    const points = sorted
      .map((r) => ({ x: Date.parse(String(r[t])), y: Number(r[watched.column]) }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.y >= 0 && (watched.max === undefined || p.y < watched.max))
      .filter((p) => newest - p.x <= 24 * HOUR);
    const latestRaw = Number(last[watched.column]);
    const region = last.region ? String(last.region) : undefined;

    // One gauge per sensor, only for places that report this column at all.
    if (Number.isFinite(latestRaw) && newest - Date.parse(String(last[t])) <= 6 * HOUR) {
      const key = last.soil_sensor ? String(last.soil_sensor) : place;
      const seen = levels.get(key);
      if (seen) seen.sharedWith++;
      else
        levels.set(key, {
          field: String(last.field ?? place),
          region,
          value: watched.max !== undefined && latestRaw >= watched.max ? null : Math.round(latestRaw * 10) / 10,
          sharedWith: 0,
          trend: sixHourly(sorted, t, watched.column, watched.max),
        });
    }

    // Region summary for the map.
    const centre = centreOf(region);
    if (region && centre) {
      const r = regions.get(region) ?? { region, fields: 0, dry: 0, offscale: 0, ok: 0, lat: centre[0], lng: centre[1] };
      r.fields++;
      if (watched.max !== undefined && latestRaw >= watched.max) r.offscale++;
      else if (latestRaw > watched.limit) r.dry++;
      else if (Number.isFinite(latestRaw)) r.ok++;
      regions.set(region, r);
    }

    if (points.length < 4) continue;
    const latest = points[points.length - 1];
    const perHour = slope(points) * HOUR;
    // Fields already past the line are in the alerts; this list is the ones getting there.
    if (latest.y > watched.limit || perHour <= 0.05) continue;
    const dueAt = new Date(latest.x + ((watched.limit - latest.y) / perHour) * HOUR).toISOString();

    // Fields on one sensor share one reading, so they share one line.
    const key = last.soil_sensor ? String(last.soil_sensor) : place;
    const seen = bySensor.get(key);
    if (seen) {
      seen.sharedWith++;
      continue;
    }
    const item: Watch = {
      field: String(last.field ?? place),
      region,
      column: watched.column,
      value: Math.round(latest.y * 10) / 10,
      unit: watched.unit,
      limit: watched.limit,
      perHour: Math.round(perHour * 100) / 100,
      dueAt,
      sharedWith: 0,
    };
    bySensor.set(key, item);
    watch.push(item);
  }

  watch.sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  // Colour the map from the same per-sensor readings as the gauges and today's plan, so they agree.
  for (const r of regions.values()) r.dry = r.ok = r.offscale = 0;
  for (const l of levels.values()) {
    const r = l.region ? regions.get(l.region) : undefined;
    if (!r) continue;
    const n = 1 + l.sharedWith;
    if (l.value === null) r.offscale += n;
    else if (l.value > watched.limit) r.dry += n;
    else r.ok += n;
  }

  return {
    live: { dataset: dataset.name, fields: byPlace.size, sensors: sensors.size, reporting: reporting.size, newest: new Date(newest).toISOString() },
    watch: watch.slice(0, 6),
    regions: [...regions.values()].sort((a, b) => b.fields - a.fields),
    levels: [...levels.values()],
    scale: { limit: watched.limit, max: watched.max, unit: watched.unit },
  };
}

function slope(points: { x: number; y: number }[]) {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den ? num / den : 0;
}

/** Mean of real readings in 6-hour buckets, oldest first. */
function sixHourly(rows: Row[], t: string, column: string, max?: number) {
  const buckets = new Map<number, number[]>();
  for (const r of rows) {
    const x = Date.parse(String(r[t]));
    const y = Number(r[column]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || y < 0 || (max !== undefined && y >= max)) continue;
    const b = Math.floor(x / (6 * HOUR)) * 6 * HOUR;
    buckets.set(b, [...(buckets.get(b) ?? []), y]);
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([b, ys]) => ({ t: new Date(b).toISOString(), v: Math.round((ys.reduce((s, y) => s + y, 0) / ys.length) * 10) / 10 }));
}
