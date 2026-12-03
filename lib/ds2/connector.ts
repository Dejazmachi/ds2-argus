// The only place that talks to the DS2 Connector. Everything else calls listDatasets() and getRows().
//
// How DS2 data access works (github.com/ds2-eu/HackathonDS2, localcatalog guide): in the DS2 Portal,
// Local Catalog > Consumer > My Acquired Assets > Request Access > Transfer with Saved Agreement >
// Fetch Data gives one public Endpoint and one Access token per data offer. A GET to the endpoint with
// "Authorization: <token>" returns JSON.
//
// Two paging styles are seen in the wild, and both are handled:
// - page style: { page, pageSize, total, items } with page, pageSize, fromTime, toTime
// - offset style (Greek soil and weather): { data, meta: { total, limit, offset, nextOffset, sources } }
//   with limit, offset, start, end
//
// Live mode: DS2_DATASETS lists our ids (for example "gr-soil,si-air"), and each id has
// DS2_<ID>_URL and DS2_<ID>_TOKEN (optional: _NAME, _PILOT, _NOTES). With DS2_DATASETS empty the app
// runs on lib/ds2/samples.ts, so the screen always works.
import { knownColumn } from "./known-columns";
import { sampleDatasets, sampleRows } from "./samples";
import type { Dataset, Field, Limit, Query, Row } from "./types";

const MAX_PAGES = 5;
const CATALOG_TTL_MS = 10 * 60_000;

type Style = "page" | "offset" | "none";
type Source = { field?: string; region?: string; soilSensor?: string; weatherSensor?: string };

/** What we learned about each live dataset's API from its first response. */
const apiInfo = new Map<string, { style: Style; pageSize: number }>();
/** Field names, regions and sensors by DS2 field id, learned from any Greek dataset and shared by all of them. */
const fieldInfo = new Map<string, Source>();
/** Read every page when a dataset is this small (for example 1,584 irrigation seasons). */
const READ_ALL_PAGES = 20;

export function connectorMode(): "connector" | "sample" {
  return liveIds().length ? "connector" : "sample";
}

function liveIds() {
  return (process.env.DS2_DATASETS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function env(id: string, key: string) {
  return process.env[`DS2_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${key}`];
}

// ---------- catalogue ----------

let catalog: { at: number; datasets: Dataset[] } | undefined;

export async function listDatasets(): Promise<Dataset[]> {
  if (connectorMode() === "sample") return sampleDatasets;
  if (catalog && Date.now() - catalog.at < CATALOG_TTL_MS) return catalog.datasets;

  const datasets = await Promise.all(
    liveIds().map(async (id) => {
      try {
        return await describeLive(id);
      } catch (err) {
        console.error(`[connector] couldn't describe ${id}:`, err);
        return placeholder(id, err);
      }
    }),
  );
  // Only cache a catalogue where every dataset answered, so a bad token is retried on the next request.
  if (datasets.every((d) => d.fields.length)) catalog = { at: Date.now(), datasets };
  return datasets;
}

/** Build a dataset card from the first response: fields, which are numbers, the time and place columns. */
async function describeLive(id: string): Promise<Dataset> {
  const first = await fetchPage(id, {});
  const items = first.items;
  if (!items.length) throw new Error("The endpoint returned no records.");

  const keys = [...new Set(items.flatMap((r) => Object.keys(r)))];
  // A sample card is only reused when the live data really has (most of) its columns.
  const sample = sampleDatasets.find((d) => d.id === id);
  const sampleCols = sample?.fields.map((f) => f.name).filter((n) => n !== sample.timeField) ?? [];
  const known = sample && sampleCols.filter((c) => keys.includes(c)).length >= sampleCols.length / 2 ? sample : undefined;

  const timeField =
    keys.find((k) => /^(time|timestamp|date|datetime)$/i.test(k)) ??
    keys.find((k) => /time|date|start/i.test(k) && items.some((r) => Number.isFinite(Date.parse(String(r[k]))))) ??
    // Yearly records with no date (for example crop yields) are timed by their year.
    keys.find((k) => k === "year" && items.some((r) => /^\d{4}$/.test(String(r[k])))) ??
    "time";
  const groupField =
    (known?.groupField && keys.includes(known.groupField) ? known.groupField : undefined) ??
    keys.find((k) => k === "field") ??
    keys.find((k) => /^(entity_id|station|station_id|stationName|sensor_id|field_id|fieldId|device_id|location)$/i.test(k));

  const idLike = new Set([timeField, groupField, "field_id", "fieldId", "fieldUuid", "entity_id", "region", "soil_sensor", "weather_sensor", "year"]);
  const fields: Field[] = keys.map((name) => {
    const info = knownColumn(name);
    const numeric = !idLike.has(name) && items.some((r) => typeof r[name] === "number");
    return {
      name,
      label: info?.label,
      max: info?.max,
      valid: info?.valid,
      numeric,
      unit: known?.fields.find((f) => f.name === name)?.unit ?? info?.unit,
      description: info?.description,
    };
  });

  const limits: Limit[] = [
    ...(known?.limits ?? []),
    ...fields.flatMap((f) => {
      const l = knownColumn(f.name)?.limit;
      return l && f.numeric ? [{ column: f.name, ...l }] : [];
    }),
  ].filter((l, i, all) => keys.includes(l.column) && all.findIndex((x) => x.column === l.column) === i);

  const notes = first.notes.length ? ` Notes from the provider: ${first.notes.join(" ")}` : "";
  return {
    id,
    name: env(id, "NAME") ?? known?.name ?? id,
    pilot: env(id, "PILOT") ?? known?.pilot ?? sample?.pilot ?? "Unknown",
    description: `${known?.description ?? "Live DS2 data offer."}${first.total ? ` ${first.total} records in this window.` : ""}${notes}`,
    timeField,
    fields,
    groupField,
    normal: env(id, "NOTES") ?? known?.normal,
    limits,
    // Seasonal data (one row per field and year) is "stale" only after a missed year.
    cadenceHours: first.intervalHours ?? known?.cadenceHours ?? (keys.includes("year") ? 24 * 366 : 24),
  };
}

function placeholder(id: string, err: unknown): Dataset {
  return {
    id,
    name: env(id, "NAME") ?? id,
    pilot: env(id, "PILOT") ?? "Unknown",
    description: `Not reachable right now: ${err instanceof Error ? err.message : String(err)}`,
    timeField: "time",
    fields: [],
  };
}

// ---------- rows ----------

export async function getRows(datasetId: string, query: Query = {}): Promise<Row[]> {
  const dataset = (await listDatasets()).find((d) => d.id === datasetId);
  if (!dataset) throw new Error(`Unknown dataset "${datasetId}"`);
  if (!dataset.fields.length) throw new Error(dataset.description);

  const raw = connectorMode() === "connector" ? await fetchLive(dataset, query) : sampleRows(datasetId);
  return applyQuery(raw, dataset, query);
}

/** Reads the newest MAX_PAGES pages (in the time window, when one is given). */
async function fetchLive(dataset: Dataset, query: Query): Promise<Row[]> {
  // Seasonal offers don't take a date window, so we read them whole and filter here (applyQuery).
  const yearly = (dataset.cadenceHours ?? 24) > 24 * 300;
  const { from, to } = yearly ? {} : query;
  const first = await fetchPage(dataset.id, { from, to });
  const info = apiInfo.get(dataset.id);
  if (!info || info.style === "none" || !first.total || first.total <= first.items.length) return first.items;

  const size = info.pageSize || first.items.length;
  const pageCount = Math.ceil(first.total / size);
  const pages = pageCount <= READ_ALL_PAGES ? pageCount : MAX_PAGES;
  const wanted = Array.from({ length: Math.min(pages, pageCount) }, (_, i) => pageCount - 1 - i).filter((p) => p > 0);
  const rest = await Promise.all(wanted.map((p) => fetchPage(dataset.id, { from, to, pageIndex: p })));
  return [...(wanted.length < pages ? first.items : []), ...rest.flatMap((r) => r.items)];
}

type Page = { items: Row[]; total?: number; notes: string[]; intervalHours?: number };

async function fetchPage(id: string, opts: { from?: string; to?: string; pageIndex?: number }): Promise<Page> {
  const url = env(id, "URL");
  const token = env(id, "TOKEN");
  if (!url) throw new Error(`Missing DS2_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_URL`);

  const info = apiInfo.get(id);
  const u = new URL(url);
  const set = (k: string, v: string | number | undefined) => v !== undefined && u.searchParams.set(k, String(v));
  if (info?.style === "offset") {
    set("limit", info.pageSize);
    set("offset", opts.pageIndex ? opts.pageIndex * info.pageSize : undefined);
    set("start", opts.from);
    set("end", opts.to);
  } else if (info?.style === "page") {
    set("pageSize", info.pageSize);
    set("page", (opts.pageIndex ?? 0) + 1);
    set("fromTime", opts.from);
    set("toTime", opts.to);
  }

  const res = await fetch(u, {
    headers: { Accept: "application/json", ...(token ? { Authorization: token } : {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error(`The Connector refused the token for ${id} (${res.status}). Run Fetch Data again in the Local Catalog for a fresh token.`);
  }
  if (!res.ok) throw new Error(`The Connector returned ${res.status} for ${id}.`);

  const body = (await res.json()) as Record<string, unknown> | unknown[];
  const obj = (Array.isArray(body) ? {} : body) as Record<string, unknown>;
  const meta = (obj.meta && typeof obj.meta === "object" ? obj.meta : obj) as Record<string, unknown>;

  // Learn the paging style once, from the first response.
  if (!info) {
    const style: Style = "nextOffset" in meta || "offset" in meta ? "offset" : "page" in meta || "pageSize" in meta ? "page" : "none";
    const pageSize = Number(meta.limit ?? meta.pageSize ?? 0) || 200;
    apiInfo.set(id, { style, pageSize });
  }
  learnSources(meta, fieldInfo);

  // Fields named like "O1.2DEMO" are the provider's demo fields, not real farms.
  const items = extractItems(body)
    .map((r) => derive(enrich(flatten(r), fieldInfo)))
    .filter((r) => !/demo/i.test(String(r.field ?? "")));
  const total = Number.isFinite(Number(meta.total)) && meta.total !== null && meta.total !== "" ? Number(meta.total) : undefined;
  const notes = ["sharedSources", "missingValues", "units"].flatMap((k) => (typeof meta[k] === "string" ? [String(meta[k]) + "."] : []));
  const interval = typeof meta.interval === "string" ? meta.interval.match(/^(\d+)\s*([hd])$/) : null;
  const intervalHours = interval ? Number(interval[1]) * (interval[2] === "d" ? 24 : 1) : undefined;
  return { items, total, notes, intervalHours };
}

/** Greek sensor data lists each field's readable name and prefecture in meta.sources. */
function learnSources(meta: Record<string, unknown>, sources: Map<string, Source>) {
  if (!Array.isArray(meta.sources)) return;
  for (const s of meta.sources as Record<string, unknown>[]) {
    const fieldId = s?.field_id;
    if (typeof fieldId !== "string") continue;
    const pref = s.prefecture as { name?: string } | null | undefined;
    sources.set(fieldId, {
      field: typeof s.field_uuid === "string" ? s.field_uuid : undefined,
      region: pref?.name ? titleCase(pref.name.replace(/^N\.\s*/, "")) : undefined,
      // Many fields share one sensor ("Fields assigned the same source share measurements").
      soilSensor: deviceKey(s.agro),
      weatherSensor: deviceKey(s.meteo),
    });
  }
}

function enrich(row: Row, sources: Map<string, Source>): Row {
  const id = row.field_id ?? row.fieldId;
  const s = typeof id === "string" ? sources.get(id) : undefined;
  const named: Row = row.fieldUuid ? { field: row.fieldUuid } : {};
  if (!s) return { ...row, ...named };
  return {
    ...row,
    field: s.field ?? row.fieldUuid ?? String(id),
    region: s.region ?? null,
    // Only sensor readings (keyed by field_id) carry the shared sensor; seasonal records don't.
    ...(row.field_id && s.soilSensor ? { soil_sensor: s.soilSensor } : {}),
    ...(row.field_id && s.weatherSensor ? { weather_sensor: s.weatherSensor } : {}),
  };
}

/** Irrigation in mm (1 m³ on 1 stremma = 1 mm), so it compares directly with rain and the crop's water need. */
function derive(row: Row): Row {
  const volume = Number(row["seasonalTotals.volumeM3"]);
  const area = Number(row.areaStremma);
  if (!Number.isFinite(volume) || row["seasonalTotals.volumeM3"] === null) return row;
  const mm = Number.isFinite(area) && area > 0 ? Math.round((volume / area) * 10) / 10 : null;
  // Water the crop got (useful rain + irrigation that reached it) as a share of what it needed.
  const need = Number(row["seasonalTotals.etcMm"]);
  const rain = Number(row["seasonalTotals.effectiveRainMm"]) || 0;
  const eff = Number(row.efficiency) || 1;
  const met = mm !== null && need > 0 ? Math.round(((rain + mm * eff) / need) * 100) : null;
  return { ...row, irrigation_mm: mm, water_met_pct: met };
}

function deviceKey(v: unknown) {
  const d = v as { device?: unknown; node?: unknown } | null | undefined;
  return d && typeof d.device === "string" ? `${d.device}/${String(d.node ?? "")}` : undefined;
}

/** Records can be the whole body, or sit under items / data / results / records / rows. */
function extractItems(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    for (const key of ["items", "data", "results", "records", "rows", "features", "value"]) {
      if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
    }
    const firstArray = Object.values(obj).find(Array.isArray);
    if (firstArray) return firstArray as Record<string, unknown>[];
    return [obj];
  }
  return [];
}

/** Readings nested under measurements / values / properties become plain columns; other objects get dotted names. */
function flatten(record: Record<string, unknown>): Row {
  const row: Row = {};
  for (const [k, v] of Object.entries(record ?? {})) {
    if (Array.isArray(v) && v.some((x) => x && typeof x === "object")) {
      // A list of events (for example irrigation events) becomes a count and the first and last dates.
      const dates = v.map((x) => (x as Record<string, unknown>)?.date).filter((d): d is string => typeof d === "string").sort();
      row[`${k}.count`] = v.length;
      if (dates.length) {
        row[`${k}.first`] = dates[0];
        row[`${k}.last`] = dates[dates.length - 1];
      }
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      const hoist = /^(measurements|values|readings|properties)$/i.test(k);
      for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) row[hoist ? k2 : `${k}.${k2}`] = scalar(v2);
    } else {
      row[k] = scalar(v);
    }
  }
  return row;
}

function scalar(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  return JSON.stringify(v);
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

function applyQuery(rows: Row[], dataset: Dataset, { from, to, where, limit = 200 }: Query): Row[] {
  const t = dataset.timeField;
  // A year column compares with the year part of the window.
  const cut = (v: string) => (t === "year" ? v.slice(0, 4) : v);
  return rows
    .filter((r) => !from || String(r[t]) >= cut(from))
    .filter((r) => !to || String(r[t]) <= cut(to))
    .filter((r) => !where || Object.entries(where).every(([k, v]) => String(r[k]).toLowerCase() === String(v).toLowerCase()))
    .sort((a, b) => String(a[t]).localeCompare(String(b[t])))
    .slice(-limit);
}
