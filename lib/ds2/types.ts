// Shared shapes for DS2 pilot data, whether it comes live through the Connector or from samples.

export type Pilot = "Greece" | "Slovenia" | "Romania" | (string & {});

export type Field = {
  name: string;
  label?: string;
  unit?: string;
  numeric?: boolean;
  description?: string;
  /** The sensor's ceiling. Readings at or above it mean "off the scale", not a real value. */
  max?: number;
  /** Values outside this range can't be real (for example wind direction above 360°). */
  valid?: [number, number];
};

export type Dataset = {
  id: string;
  name: string;
  pilot: Pilot;
  description: string;
  /** Column that holds the reading time (ISO string). */
  timeField: string;
  fields: Field[];
  /** What "normal" means for this data, in plain words. The agent quotes it as context. */
  normal?: string;
  /** Simple limits used by the alerts feed, for example soil moisture below 25%. */
  limits?: Limit[];
  /** Column that names the place a row is about (field, station). Used to group readings. */
  groupField?: string;
  /** Expected time between readings, in hours. Older than 2x this counts as stale. */
  cadenceHours?: number;
};

export type Limit = { column: string; below?: number; above?: number; meaning: string };

export type Series = { label: string; unit?: string; points: { name: string; value: number }[] };

export type Row = Record<string, string | number | null>;

/** One call to the data source, shown in the "Data used" panel as evidence. */
export type DataCall = {
  tool: string;
  dataset?: string;
  params: Record<string, unknown>;
  /** Plain title for the chart drawn from this call's series. */
  chartTitle?: string;
  source: "connector" | "sample" | "open-meteo";
  rows: number;
  ms: number;
  preview: Row[];
  /** Readings to chart, when the call produced a time series. */
  series?: Series[];
  error?: string;
};

export type Query = {
  from?: string;
  to?: string;
  /** Exact-match filters, for example { field_id: "2" }. */
  where?: Record<string, string | number>;
  limit?: number;
};
