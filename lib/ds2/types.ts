// Shared shapes for DS2 pilot data, whether it comes live through the Connector or from samples.

export type Pilot = "Greece" | "Slovenia" | "Romania";

export type Field = { name: string; unit?: string; description?: string };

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
};

export type Row = Record<string, string | number | null>;

/** One call to the data source, shown in the "Data used" panel as evidence. */
export type DataCall = {
  tool: string;
  dataset?: string;
  params: Record<string, unknown>;
  source: "connector" | "sample";
  rows: number;
  ms: number;
  preview: Row[];
  error?: string;
};

export type Query = {
  from?: string;
  to?: string;
  /** Exact-match filters, for example { field_id: "2" }. */
  where?: Record<string, string | number>;
  limit?: number;
};
