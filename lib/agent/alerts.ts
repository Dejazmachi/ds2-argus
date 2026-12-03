// The alerts feed shown when the page opens. Plain rules over the same Connector data, no model call,
// so it is fast, free and always the same for the same data. "Ask Argus" on an alert hands it to the agent.
import { getRows, listDatasets } from "@/lib/ds2/connector";
import { colName, limitIssues, qualityIssues, type Issue } from "@/lib/ds2/quality";
import type { Dataset, Pilot } from "@/lib/ds2/types";
import { rainForecasts, type Forecast } from "@/lib/weather";
import { watchSensors, type Level, type Live, type Wetting, type Region, type Watch } from "./watch";

export type Alert = {
  level: "warning" | "data";
  title: string;
  why: string;
  dataset: string;
  datasetName: string;
  pilot: Pilot;
  ask: string;
  /** Short everyday-words versions for the farmer view. */
  simple?: string;
  simpleWhy?: string;
};

/** What a limit crossing means for a farmer, by column. */
function farmerWords(column: string): { many: (n: number) => string; one: string; action: string } {
  const c = column.toLowerCase();
  if (c === "watermark") return { many: (n) => `${n} fields have dry soil`, one: "dry soil, water soon", action: "Water these first." };
  if (c === "water_met_pct")
    return { many: (n) => `${n} fields got more water than they needed`, one: "got more water than it needed", action: "Next season they can be watered less." };
  if (c === "pm10") return { many: (n) => `Dusty air in ${n} places`, one: "dusty air", action: "Avoid spraying in strong wind." };
  return { many: (n) => `${n} places need a look`, one: "needs a look", action: "Ask Argus for details." };
}

export type Feed = {
  alerts: Alert[];
  checked: string[];
  failed: string[];
  live?: Live;
  watch: Watch[];
  regions: Region[];
  levels: Level[];
  wettings: Wetting[];
  scale?: { limit: number; max?: number; unit?: string };
  /** Rain forecast per region (Open-Meteo), next 3 days. */
  rain: Forecast[];
};

export async function computeAlerts(): Promise<Feed> {
  const datasets = await listDatasets();
  const alerts: Alert[] = [];
  const checked: string[] = [];
  const failed: string[] = [];
  let sensorWatch: ReturnType<typeof watchSensors>;

  await Promise.all(
    datasets.map(async (d) => {
      try {
        const rows = await getRows(d.id, { limit: 10_000 });
        checked.push(d.id);
        alerts.push(...(await limitAlerts(d, limitIssues(d, rows), datasets)));
        alerts.push(...collapse(d, qualityIssues(d, rows)));
        sensorWatch ??= watchSensors(d, rows);
      } catch {
        failed.push(d.id);
      }
    }),
  );

  const pilotOrder: Pilot[] = ["Greece", "Slovenia", "Romania"];
  alerts.sort(
    (a, b) =>
      (a.level === b.level ? 0 : a.level === "warning" ? -1 : 1) ||
      pilotOrder.indexOf(a.pilot) - pilotOrder.indexOf(b.pilot),
  );
  const regions = sensorWatch?.regions ?? [];
  const rain = await rainForecasts(regions.map((r) => r.region));
  return { rain, alerts, checked, failed, live: sensorWatch?.live, watch: sensorWatch?.watch ?? [], regions: sensorWatch?.regions ?? [], levels: sensorWatch?.levels ?? [], wettings: sensorWatch?.wettings ?? [], scale: sensorWatch?.scale };
}

/** Up to 3 places get their own alert; more than that become one alert that names the worst five. */
async function limitAlerts(d: Dataset, issues: Issue[], all: Dataset[]): Promise<Alert[]> {
  const byColumn = new Map<string, Issue[]>();
  for (const i of issues) byColumn.set(i.column ?? "", [...(byColumn.get(i.column ?? "") ?? []), i]);
  const out: Alert[] = [];
  for (const [column, list] of byColumn) {
    if (list.length <= 3) {
      for (const i of list) out.push(await limitAlert(d, i, all));
      continue;
    }
    const limit = d.limits?.find((l) => l.column === column);
    const worst = [...list].sort((a, b) => (limit?.below !== undefined ? Number(a.value) - Number(b.value) : Number(b.value) - Number(a.value)));
    const unit = d.fields.find((f) => f.name === column)?.unit ?? "";
    const top = worst.slice(0, 5).map((i) => `${i.where} ${i.value}${unit === "%" ? "%" : ` ${unit}`}`);
    const words = farmerWords(column);
    const names = worst.slice(0, 3).map((i) => i.where?.replace(/^field /, "") ?? "");
    const fields = list.reduce((n, i) => n + 1 + (i.shared ?? 0), 0);
    out.push({
      level: "warning",
      simple: words.many(fields),
      simpleWhy: `Worst: ${names.join(", ")}${list.length > 3 ? " and others" : ""}. ${words.action}`,
      title: `${places(list)}: ${colName(d, column)}, ${limit?.meaning ?? "past its limit"}`,
      why: `Worst first: ${top.join(", ")}${list.length > 5 ? `, and ${list.length - 5} more` : ""}.`,
      dataset: d.id,
      datasetName: d.name,
      pilot: d.pilot,
      ask: `Which places in ${d.name} need attention for ${colName(d, column)} right now, and why?`,
    });
  }
  return out;
}

async function limitAlert(d: Dataset, issue: Issue, all: Dataset[]): Promise<Alert> {
  let why = cap(issue.detail);
  const unit = d.fields.find((f) => f.name === issue.column)?.unit ?? "";
  // Farmer context: add the rain forecast from the same pilot, if there is one.
  const weather = all.find((x) => x.pilot === d.pilot && x.fields.some((f) => f.name === "forecast"));
  if (weather && d.id !== weather.id) {
    const forecast = await getRows(weather.id, { where: { forecast: 1 } }).catch(() => []);
    const rain = forecast.reduce((sum, r) => sum + Number(r.rain ?? 0), 0);
    if (forecast.length) why += ` Rain forecast for the next ${forecast.length} days: ${Math.round(rain * 10) / 10} mm.`;
  }
  const words = farmerWords(issue.column ?? "");
  return {
    level: "warning",
    simple: `${cap(issue.where ?? d.name)}: ${words.one}`,
    simpleWhy: words.action,
    title: `${cap(issue.where ?? d.name)}: ${colName(d, issue.column ?? "")} ${issue.value}${unit === "%" ? "%" : ` ${unit}`}`,
    why,
    dataset: d.id,
    datasetName: d.name,
    pilot: d.pilot,
    ask: `What should I do about ${issue.where ?? d.name} (${colName(d, issue.column ?? "")})?`,
  };
}

/** One alert per problem type and column, so 30 stuck stations read as one line, not 30. */
function collapse(d: Dataset, issues: Issue[]): Alert[] {
  const byKey = new Map<string, Issue[]>();
  for (const i of issues) byKey.set(`${i.kind}:${i.column ?? ""}`, [...(byKey.get(`${i.kind}:${i.column ?? ""}`) ?? []), i]);
  return [...byKey.values()].map((group) => {
    if (group.length === 1) return qualityAlert(d, group[0]);
    const alert = qualityAlert(d, { ...group[0], where: places(group) }, true);
    const names = group.map((i) => i.where).filter(Boolean);
    alert.why = `${cap(group[0].detail)} Also: ${names.slice(1, 6).join(", ")}${names.length > 6 ? ` and ${names.length - 6} more` : ""}.`;
    if (group[0].where) alert.why = `${cap(group[0].where)}: ${alert.why}`;
    return alert;
  });
}

function qualityAlert(d: Dataset, issue: Issue, plural = false): Alert {
  const titles: Record<Issue["kind"], [string, string]> = {
    stale: ["has stopped reporting", "stopped reporting"],
    missing: ["has gaps in its readings", "gaps in their readings"],
    impossible: ["sent an impossible reading", "impossible readings"],
    offscale: ["has a sensor off the scale", "off the scale"],
    flat: ["may have a stuck sensor", "may be stuck"],
    limit: ["is past its limit", "past their limits"],
  };
  const column = issue.column && issue.kind !== "stale" ? ` (${colName(d, issue.column)})` : "";
  return {
    level: "data",
    title: plural
      ? `${cap(issue.where ?? d.name)}: ${titles[issue.kind][1]}${column}`
      : `${cap(issue.where ?? d.name)} ${titles[issue.kind][0]}${column}`,
    why: cap(issue.detail),
    dataset: d.id,
    datasetName: d.name,
    pilot: d.pilot,
    ask: `Which readings in ${d.name} should I not trust today, and why?`,
  };
}

/** "4 sensors (31 fields)" when fields share sensors, otherwise "12 places". */
function places(list: Issue[]) {
  const fields = list.reduce((n, i) => n + 1 + (i.shared ?? 0), 0);
  if (!list.some((i) => i.sensor)) return `${list.length} places`;
  const sensors = `${list.length} ${list.length === 1 ? "sensor" : "sensors"}`;
  return fields > list.length ? `${sensors} (${fields} fields)` : sensors;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
