// The only place that talks to the DS2 Connector. Everything else calls listDatasets() and getRows().
//
// Live mode: set DS2_CONNECTOR_URL (and one token per dataset). Sample mode: leave it empty and the
// app runs on lib/ds2/samples.ts, so the screen always works while we wire up the real API.
//
// TODO(T1): replace liveFetch() with the real call pattern from the walk-through
// (base URL, how the per-dataset token is sent, response shape).
import { sampleDatasets, sampleRows } from "./samples";
import type { Dataset, Query, Row } from "./types";

export function connectorMode(): "connector" | "sample" {
  return process.env.DS2_CONNECTOR_URL ? "connector" : "sample";
}

export async function listDatasets(): Promise<Dataset[]> {
  // Until we have the catalogue call, live mode reuses the sample cards (same ids, real rows).
  return sampleDatasets;
}

export async function getRows(datasetId: string, query: Query = {}): Promise<Row[]> {
  const dataset = (await listDatasets()).find((d) => d.id === datasetId);
  if (!dataset) throw new Error(`Unknown dataset "${datasetId}"`);

  const raw = connectorMode() === "connector" ? await liveFetch(dataset) : sampleRows(datasetId);
  return applyQuery(raw, dataset, query);
}

/** Token for one dataset, from DS2_TOKEN_<ID> (for example DS2_TOKEN_GR_SOIL). */
function tokenFor(datasetId: string) {
  return process.env[`DS2_TOKEN_${datasetId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`];
}

async function liveFetch(dataset: Dataset): Promise<Row[]> {
  const base = process.env.DS2_CONNECTOR_URL!.replace(/\/$/, "");
  const token = tokenFor(dataset.id);
  const res = await fetch(`${base}/${dataset.id}`, {
    headers: token ? { Authorization: token } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Connector returned ${res.status} for ${dataset.id}`);
  const body = await res.json();
  return Array.isArray(body) ? body : (body.data ?? body.rows ?? []);
}

function applyQuery(rows: Row[], dataset: Dataset, { from, to, where, limit = 200 }: Query): Row[] {
  const t = dataset.timeField;
  return rows
    .filter((r) => !from || String(r[t]) >= from)
    .filter((r) => !to || String(r[t]) <= to)
    .filter((r) => !where || Object.entries(where).every(([k, v]) => String(r[k]) === String(v)))
    .slice(-limit);
}
