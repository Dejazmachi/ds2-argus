// Plain checks that tell a data consumer which readings not to trust, and why.
// Shared by the quality_check tool and the alerts feed.
import type { Dataset, Row, Series } from "./types";

export type Issue = {
  kind: "stale" | "missing" | "impossible" | "offscale" | "flat" | "limit";
  where?: string;
  column?: string;
  detail: string;
  time?: string;
  value?: number | null;
};

const HOUR = 3_600_000;

function numericColumns(dataset: Dataset) {
  // numeric: false means the live data never had a number in this column (for example pm1 not measured).
  return dataset.fields.filter((f) => f.numeric !== false && (f.numeric || f.unit)).map((f) => f.name);
}

function groups(rows: Row[], dataset: Dataset): [string, Row[]][] {
  const key = dataset.groupField;
  if (!key) return [["all", rows]];
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const k = String(r[key] ?? "unknown");
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.entries()];
}

function label(dataset: Dataset, group: string, sample?: Row) {
  if (!dataset.groupField || group === "all") return dataset.name;
  const region = sample?.region ? ` (${sample.region})` : "";
  return `${dataset.groupField.replace(/_id$/, "").replace(/_/g, " ")} ${group}${region}`;
}

/** "soil dryness" instead of WATERMARK, where we know the column. */
export function colName(dataset: Dataset, column: string) {
  return dataset.fields.find((f) => f.name === column)?.label ?? column.replace(/_/g, " ");
}

// "Stale" is judged against the newest reading in the same dataset, not today's date, because some
// pilot data is historical. A station that stops while the others carry on is what we flag.
export function qualityIssues(dataset: Dataset, rows: Row[]): Issue[] {
  const issues: Issue[] = [];
  const t = dataset.timeField;
  const cols = numericColumns(dataset);
  const measured = rows.filter((r) => Number(r.forecast ?? 0) !== 1);

  if (!measured.length) {
    return [{ kind: "missing", detail: "No readings came back for this dataset." }];
  }
  const now = Math.max(...measured.map((r) => Date.parse(String(r[t]))).filter(Number.isFinite));

  for (const [group, groupRows] of groups(measured, dataset)) {
    const sorted = [...groupRows].sort((a, b) => String(a[t]).localeCompare(String(b[t])));
    const last = sorted[sorted.length - 1];
    const where = label(dataset, group, last);

    if (dataset.cadenceHours && dataset.groupField) {
      const ageH = (now - Date.parse(String(last[t]))) / HOUR;
      if (ageH > Math.max(dataset.cadenceHours * 2, 6)) {
        issues.push({
          kind: "stale",
          where,
          time: String(last[t]),
          detail: `No new reading for ${Math.round(ageH / 24)} days (last one ${String(last[t]).slice(0, 10)}), while others in this dataset kept reporting.`,
        });
      }
    }

    for (const col of cols) {
      const values = sorted.map((r) => r[col]);
      // A column that is empty for the whole place means this place has no such sensor, which is normal.
      const missing = values.filter((v) => v === null || v === undefined || v === "").length;
      if (missing && missing < values.length) issues.push({ kind: "missing", where, column: col, detail: `${missing} of ${values.length} ${colName(dataset, col)} readings are empty.` });

      for (const r of sorted) {
        const v = Number(r[col]);
        if (!Number.isFinite(v)) continue;
        const field = dataset.fields.find((f) => f.name === col);
        const unit = field?.unit;
        if (field?.max !== undefined && v >= field.max && r === last) {
          issues.push({ kind: "offscale", where, column: col, time: String(r[t]), value: v, detail: `${colName(dataset, col)} reads ${v}, the top of the sensor's scale. The soil may be very dry, or the sensor has lost contact.` });
          continue;
        }
        const impossible = (unit !== "°C" && v < 0) || (unit === "%" && v > 100);
        if (impossible) {
          issues.push({ kind: "impossible", where, column: col, time: String(r[t]), value: v, detail: `${colName(dataset, col)} of ${v} ${unit ?? ""} on ${String(r[t]).slice(0, 10)} can't be real.`.replace("  ", " ") });
        }
      }

      // Zero is a normal repeat (no rain), so only other repeated values count as stuck.
      const tail = values.slice(-6).map(Number);
      const colMax = dataset.fields.find((f) => f.name === col)?.max;
      if (tail.length === 6 && tail[0] !== 0 && (colMax === undefined || tail[0] < colMax) && tail.every((v) => Number.isFinite(v) && v === tail[0])) {
        issues.push({ kind: "flat", where, column: col, value: tail[0], detail: `${colName(dataset, col)} has read exactly ${tail[0]} six times in a row. The sensor may be stuck.` });
      }
    }
  }
  return issues;
}

/** Latest readings that cross a dataset's limits (for example soil moisture below 25%). */
export function limitIssues(dataset: Dataset, rows: Row[]): Issue[] {
  const issues: Issue[] = [];
  const t = dataset.timeField;
  const measured = rows.filter((r) => Number(r.forecast ?? 0) !== 1);
  for (const [group, groupRows] of groups(measured, dataset)) {
    const sorted = [...groupRows].sort((a, b) => String(a[t]).localeCompare(String(b[t])));
    const last = sorted[sorted.length - 1];
    if (!last) continue;
    // Limits are daily, so hourly data is averaged over the 24 hours before the newest reading.
    const lastTime = Date.parse(String(last[t]));
    const lastDay = sorted.filter((r) => lastTime - Date.parse(String(r[t])) < 24 * HOUR);
    const averaged = lastDay.length > 1;
    for (const limit of dataset.limits ?? []) {
      const max = dataset.fields.find((f) => f.name === limit.column)?.max;
      // Off-scale readings are unknowns, so they never count towards a limit.
      const vals = lastDay.map((r) => Number(r[limit.column])).filter((x) => isReading(x) && (max === undefined || x < max));
      if (!vals.length) continue;
      const v = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
      if ((limit.below !== undefined && v < limit.below) || (limit.above !== undefined && v > limit.above)) {
        const unit = dataset.fields.find((f) => f.name === limit.column)?.unit ?? "";
        issues.push({
          kind: "limit",
          where: label(dataset, group, last),
          column: limit.column,
          value: v,
          time: String(last[t]),
          detail: `${colName(dataset, limit.column)} ${averaged ? "averaged" : "is"} ${v}${unit === "%" ? "%" : ` ${unit}`}${averaged ? " over the last 24 hours" : ""}, ${limit.meaning}.`,
        });
      }
    }
  }
  return issues;
}

/** Daily mean of one column, one line per group (or one line in total). */
export function dailySeries(dataset: Dataset, rows: Row[], column: string, byGroup = true): Series[] {
  const t = dataset.timeField;
  const sets: [string, Row[]][] = byGroup && dataset.groupField ? groups(rows, dataset) : [["all", rows]];
  return sets.map(([group, groupRows]) => {
    const byDay = new Map<string, number[]>();
    const max = dataset.fields.find((f) => f.name === column)?.max;
    for (const r of groupRows) {
      const v = Number(r[column]);
      if (!Number.isFinite(v) || (max !== undefined && v >= max)) continue;
      const d = String(r[t]).slice(5, 10);
      byDay.set(d, [...(byDay.get(d) ?? []), v]);
    }
    const points = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, vs]) => ({ name, value: Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10 }));
    const unit = dataset.fields.find((f) => f.name === column)?.unit;
    return { label: group === "all" ? dataset.name : label(dataset, group, groupRows[0]), unit, points };
  });
}

function isReading(x: number) {
  return Number.isFinite(x) && x >= 0;
}
