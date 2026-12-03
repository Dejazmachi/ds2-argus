// The only place that talks to the DS2 Connector. Everything else calls listDatasets() and getRows().
//
// How DS2 data access works (github.com/ds2-eu/HackathonDS2, localcatalog guide): in the DS2 Portal,
// Local Catalog > Consumer > My Acquired Assets > Request Access > Transfer with Saved Agreement >
// Fetch Data gives one Endpoint URL and one Authorization token per data offer. A GET to the endpoint
// with "Authorization: <token>" returns JSON. Some endpoints are paged: { page, pageSize, total, items }
// and accept page, pageSize, fromTime and toTime.
//
// Live mode: DS2_DATASETS lists our ids (for example "gr-soil,si-air"), and each id has
// DS2_<ID>_URL and DS2_<ID>_TOKEN (optional: _NAME, _PILOT, _NOTES). With DS2_DATASETS empty the app
// runs on lib/ds2/samples.ts, so the screen always works.
import { sampleDatasets, sampleRows } from "./samples";
import type { Dataset, Field, Limit, Query, Row } from "./types";

const PAGE_SIZE = 200;
const MAX_PAGES = 5;
const CATALOG_TTL_MS = 10 * 60_000;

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
  catalog = { at: Date.now(), datasets };
  return datasets;
}

/** Build a dataset card from the first page: field names, which ones are numbers, the time column. */
async function describeLive(id: string): Promise<Dataset> {
  const known = sampleDatasets.find((d) => d.id === id);
  const { items, total } = await fetchPage(id, { page: 1, pageSize: 50 });
  if (!items.length) throw new Error("The endpoint returned no records.");

  const keys = [...new Set(items.flatMap((r) => Object.keys(r)))];
  const timeField =
    keys.find((k) => /^(time|timestamp|date|datetime)$/i.test(k)) ??
    keys.find((k) => /time|date/i.test(k) && items.some((r) => Number.isFinite(Date.parse(String(r[k]))))) ??
    "time";
  const groupField = keys.find((k) => /^(entity_id|station|station_id|sensor_id|field_id|device_id|location|stationName)$/i.test(k));

  const fields: Field[] = keys.map((name) => {
    const numeric = name !== timeField && name !== groupField && items.some((r) => typeof r[name] === "number");
    return { name, numeric, unit: known?.fields.find((f) => f.name === name)?.unit ?? KNOWN_UNITS[name.toLowerCase()] };
  });

  return {
    id,
    name: env(id, "NAME") ?? known?.name ?? id,
    pilot: env(id, "PILOT") ?? known?.pilot ?? "Unknown",
    description: `${known?.description ?? "Live DS2 data offer."}${total ? ` ${total} records in total.` : ""}`,
    timeField,
    fields,
    groupField: known?.groupField && keys.includes(known.groupField) ? known.groupField : groupField,
    normal: env(id, "NOTES") ?? known?.normal,
    limits: [...(known?.limits ?? []), ...knownLimits(fields)].filter(
      (l, i, all) => keys.includes(l.column) && all.findIndex((x) => x.column === l.column) === i,
    ),
    cadenceHours: known?.cadenceHours ?? 24,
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

// Units and limits for common air-quality columns, so live data gets context without hand-written cards.
const KNOWN_UNITS: Record<string, string> = { pm1: "µg/m³", pm10: "µg/m³", pm25: "µg/m³", o3: "µg/m³", no2: "µg/m³" };

function knownLimits(fields: Field[]): Limit[] {
  const names = fields.map((f) => f.name.toLowerCase());
  return names.includes("pm10") ? [{ column: "pm10", above: 50, meaning: "above the EU daily limit of 50 µg/m³" }] : [];
}

// ---------- rows ----------

export async function getRows(datasetId: string, query: Query = {}): Promise<Row[]> {
  const dataset = (await listDatasets()).find((d) => d.id === datasetId);
  if (!dataset) throw new Error(`Unknown dataset "${datasetId}"`);

  const raw = connectorMode() === "connector" ? await fetchLive(dataset, query) : sampleRows(datasetId);
  return applyQuery(raw, dataset, query);
}

/**
 * With a time window: pass it to the endpoint and read up to MAX_PAGES pages.
 * Without one: read the last pages, because paged endpoints start with the oldest records.
 */
async function fetchLive(dataset: Dataset, { from, to }: Query): Promise<Row[]> {
  const first = await fetchPage(dataset.id, { page: 1, pageSize: PAGE_SIZE, fromTime: from, toTime: to });
  if (!first.total || first.total <= first.items.length) return first.items;

  const lastPage = Math.ceil(first.total / PAGE_SIZE);
  const pages = from || to
    ? range(2, Math.min(lastPage, MAX_PAGES))
    : range(Math.max(2, lastPage - MAX_PAGES + 2), lastPage);
  const rest = await Promise.all(
    pages.map((page) => fetchPage(dataset.id, { page, pageSize: PAGE_SIZE, fromTime: from, toTime: to })),
  );
  const rows = from || to ? [first, ...rest] : rest.length ? rest : [first];
  return rows.flatMap((p) => p.items);
}

type Page = { items: Row[]; total?: number };

async function fetchPage(id: string, params: Record<string, string | number | undefined>): Promise<Page> {
  const url = env(id, "URL");
  const token = env(id, "TOKEN");
  if (!url) throw new Error(`Missing DS2_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_URL`);

  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));

  const res = await fetch(u, {
    headers: { Accept: "application/json", ...(token ? { Authorization: token } : {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error(`The Connector refused the token for ${id} (${res.status}). Fetch Data again in the Local Catalog for a fresh token.`);
  }
  if (!res.ok) throw new Error(`The Connector returned ${res.status} for ${id}.`);

  const body = await res.json();
  return { items: extractItems(body).map(flatten), total: typeof body?.total === "number" ? body.total : undefined };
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

/** One level of nesting becomes dotted names (location.lat), so every record is a flat row. */
function flatten(record: Record<string, unknown>): Row {
  const row: Row = {};
  for (const [k, v] of Object.entries(record ?? {})) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) row[`${k}.${k2}`] = scalar(v2);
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

function range(a: number, b: number) {
  return a > b ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

function applyQuery(rows: Row[], dataset: Dataset, { from, to, where, limit = 200 }: Query): Row[] {
  const t = dataset.timeField;
  return rows
    .filter((r) => !from || String(r[t]) >= from)
    .filter((r) => !to || String(r[t]) <= to)
    .filter((r) => !where || Object.entries(where).every(([k, v]) => String(r[k]) === String(v)))
    .sort((a, b) => String(a[t]).localeCompare(String(b[t])))
    .slice(-limit);
}
