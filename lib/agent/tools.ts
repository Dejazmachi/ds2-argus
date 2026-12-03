// The general tools the model can pick from. No question is hardcoded: the model decides which
// datasets to read. Every call is logged so the screen can show its evidence.
import type Anthropic from "@anthropic-ai/sdk";
import { connectorMode, getRows, listDatasets } from "@/lib/ds2/connector";
import { colName, dailySeries, limitIssues, qualityIssues } from "@/lib/ds2/quality";
import type { DataCall, Dataset, Query, Row } from "@/lib/ds2/types";
import { rainForecast } from "@/lib/weather";

export const tools: Anthropic.Beta.BetaTool[] = [
  {
    name: "list_datasets",
    description:
      "List the DS2 pilot datasets available through the Connector: id, pilot, fields with units, and what is normal. Call this first when you are not sure which dataset answers the question.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_data",
    description:
      "Read rows from one dataset. Use filters to narrow by an exact column value (for example field_id) and from/to (ISO timestamps) for a time window. Returns at most `limit` rows, newest last.",
    input_schema: {
      type: "object",
      properties: {
        dataset: { type: "string", description: "Dataset id from list_datasets" },
        where: {
          type: "object",
          description: "Exact-match filters, column name to value",
          additionalProperties: { type: ["string", "number"] },
        },
        from: { type: "string", description: "ISO timestamp, inclusive" },
        to: { type: "string", description: "ISO timestamp, inclusive" },
        limit: { type: "integer", description: "Max rows, default 50" },
      },
      required: ["dataset"],
      additionalProperties: false,
    },
  },
  {
    name: "summarise",
    description:
      "Summarise one numeric column of a dataset over a time window: min, max, mean, latest value and time, and the trend. Cheaper than get_data for long periods.",
    input_schema: {
      type: "object",
      properties: {
        dataset: { type: "string" },
        column: { type: "string", description: "Numeric column to summarise" },
        where: { type: "object", additionalProperties: { type: ["string", "number"] } },
        from: { type: "string" },
        to: { type: "string" },
      },
      required: ["dataset", "column"],
      additionalProperties: false,
    },
  },
  {
    name: "quality_check",
    description:
      "Check one dataset for readings not to trust: stale sensors (no new data), empty values, impossible values (for example negative pollution), stuck sensors that repeat the same value, and latest readings past the dataset's limits. Use it for questions about data quality, and before relying on a dataset you are unsure about.",
    input_schema: {
      type: "object",
      properties: { dataset: { type: "string" } },
      required: ["dataset"],
      additionalProperties: false,
    },
  },
  {
    name: "compare",
    description:
      "Compare the same measure in two datasets side by side, for example PM10 in Murska Sobota (Slovenia) and Cluj-Napoca (Romania). Returns a summary of each and their daily averages.",
    input_schema: {
      type: "object",
      properties: {
        datasetA: { type: "string" },
        datasetB: { type: "string" },
        column: { type: "string", description: "Column to compare, for example pm10" },
        columnB: { type: "string", description: "Column name in datasetB, only if it differs" },
        from: { type: "string" },
        to: { type: "string" },
      },
      required: ["datasetA", "datasetB", "column"],
      additionalProperties: false,
    },
  },
  {
    name: "rain_forecast",
    description:
      "Rain forecast for the next 3 days in one Greek region (from Open-Meteo, not DS2): rain in mm and chance of rain per day, plus how much water crops lose per day (mm) and the coldest and warmest temperature (°C, frost at 1°C or below). Use it for any watering decision: if a field is dry but enough rain is due (about 5 mm or more in the next 2 days), the farmer can usually wait.",
    input_schema: {
      type: "object",
      properties: { region: { type: "string", description: "Region name as in the data, for example Larisas" } },
      required: ["region"],
      additionalProperties: false,
    },
  },
];

type Input = { region?: string; dataset?: string; column?: string; datasetA?: string; datasetB?: string; columnB?: string } & Query;

async function datasetById(id: string): Promise<Dataset> {
  const d = (await listDatasets()).find((x) => x.id === id);
  if (!d) throw new Error(`Unknown dataset "${id}". Call list_datasets to see the ids.`);
  return d;
}

export async function runTool(name: string, input: Input, log: DataCall[]): Promise<unknown> {
  const started = Date.now();
  const call: DataCall = {
    tool: name,
    dataset: input.dataset ?? (input.datasetA ? `${input.datasetA} vs ${input.datasetB}` : undefined),
    params: input,
    source: connectorMode(),
    rows: 0,
    ms: 0,
    preview: [],
  };
  try {
    const result = await dispatch(name, input, call);
    return result;
  } catch (err) {
    call.error = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    call.ms = Date.now() - started;
    log.push(call);
  }
}

async function dispatch(name: string, input: Input, call: DataCall) {
  const query: Query = { from: input.from, to: input.to, where: input.where, limit: input.limit };

  if (name === "rain_forecast") {
    const region = need(input.region, "region");
    call.source = "open-meteo";
    call.dataset = `rain forecast · ${region}`;
    const f = await rainForecast(region);
    if (!f) throw new Error(`No known location for region "${region}".`);
    call.rows = f.days.length;
    call.preview = f.days.map((d) => ({ ...d }));
    return f;
  }

  if (name === "list_datasets") {
    const datasets = await listDatasets();
    call.rows = datasets.length;
    return datasets;
  }

  if (name === "get_data") {
    const rows = await getRows(need(input.dataset, "dataset"), { ...query, limit: query.limit ?? 50 });
    call.rows = rows.length;
    call.preview = rows.slice(-5);
    return rows;
  }

  if (name === "summarise") {
    const column = need(input.column, "column");
    const dataset = await datasetById(need(input.dataset, "dataset"));
    const rows = await getRows(dataset.id, { ...query, limit: 10_000 });
    call.rows = rows.length;
    call.preview = rows.slice(-5);
    const groupFixed = dataset.groupField && input.where?.[dataset.groupField] !== undefined;
    call.series = dailySeries(dataset, rows, column, !groupFixed);
    const unit = dataset.fields.find((f) => f.name === column)?.unit;
    const yearly = (dataset.cadenceHours ?? 24) > 24 * 300;
    call.chartTitle = `${cap(colName(dataset, column))}${unit ? ` (${unit})` : ""}, ${yearly ? "by year" : "daily average"}, ${dataset.name}`;
    return { ...summarise(rows, column), normal: dataset.normal };
  }

  if (name === "quality_check") {
    const dataset = await datasetById(need(input.dataset, "dataset"));
    const rows = await getRows(dataset.id, { limit: 10_000 });
    call.rows = rows.length;
    const issues = [...qualityIssues(dataset, rows), ...limitIssues(dataset, rows)];
    call.preview = issues.slice(0, 5).map((i) => ({ problem: i.kind, where: i.where ?? null, detail: i.detail }));
    return { dataset: dataset.id, rows: rows.length, issues, ok: issues.length === 0 };
  }

  if (name === "compare") {
    const column = need(input.column, "column");
    const a = await datasetById(need(input.datasetA, "datasetA"));
    const b = await datasetById(need(input.datasetB, "datasetB"));
    const colB = input.columnB ?? column;
    const [rowsA, rowsB] = await Promise.all([
      getRows(a.id, { ...query, limit: 10_000 }),
      getRows(b.id, { ...query, limit: 10_000 }),
    ]);
    call.rows = rowsA.length + rowsB.length;
    call.preview = [...rowsA.slice(-2), ...rowsB.slice(-2)];
    const [sa] = dailySeries(a, rowsA, column, false);
    const [sb] = dailySeries(b, rowsB, colB, false);
    call.series = [sa, sb];
    return {
      [a.id]: { name: a.name, pilot: a.pilot, ...summarise(rowsA, column), daily: sa.points, normal: a.normal },
      [b.id]: { name: b.name, pilot: b.pilot, ...summarise(rowsB, colB), daily: sb.points, normal: b.normal },
    };
  }

  throw new Error(`Unknown tool ${name}`);
}

function need(value: string | undefined, what: string) {
  if (!value) throw new Error(`Missing ${what}`);
  return value;
}

function summarise(rows: Row[], column: string) {
  const values = rows.map((r) => Number(r[column])).filter((v) => Number.isFinite(v));
  if (!values.length) return { column, count: 0, note: "No numeric values in this window." };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const half = Math.floor(values.length / 2) || 1;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  const change = avg(values.slice(-half)) - avg(values.slice(0, half));
  const last = rows[rows.length - 1];
  return {
    column,
    count: values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    mean: Math.round(mean * 100) / 100,
    latest: values[values.length - 1],
    latest_row: last,
    trend: Math.abs(change) < 0.05 * Math.abs(mean || 1) ? "flat" : change > 0 ? "rising" : "falling",
  };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
