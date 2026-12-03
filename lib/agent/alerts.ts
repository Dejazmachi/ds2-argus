// The alerts feed shown when the page opens. Plain rules over the same Connector data, no model call,
// so it is fast, free and always the same for the same data. "Ask Argus" on an alert hands it to the agent.
import { getRows, listDatasets } from "@/lib/ds2/connector";
import { limitIssues, qualityIssues, type Issue } from "@/lib/ds2/quality";
import type { Dataset, Pilot } from "@/lib/ds2/types";

export type Alert = {
  level: "warning" | "data";
  title: string;
  why: string;
  dataset: string;
  datasetName: string;
  pilot: Pilot;
  ask: string;
};

export async function computeAlerts(): Promise<{ alerts: Alert[]; checked: string[]; failed: string[] }> {
  const datasets = await listDatasets();
  const alerts: Alert[] = [];
  const checked: string[] = [];
  const failed: string[] = [];

  await Promise.all(
    datasets.map(async (d) => {
      try {
        const rows = await getRows(d.id, { limit: 10_000 });
        checked.push(d.id);
        for (const issue of limitIssues(d, rows)) alerts.push(await limitAlert(d, issue, datasets));
        for (const issue of qualityIssues(d, rows)) alerts.push(qualityAlert(d, issue));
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
  return { alerts, checked, failed };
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
  return {
    level: "warning",
    title: `${cap(issue.where ?? d.name)}: ${issue.column?.replace(/_/g, " ")} ${issue.value}${unit === "%" ? "%" : ` ${unit}`}`,
    why,
    dataset: d.id,
    datasetName: d.name,
    pilot: d.pilot,
    ask: `What should I do about ${issue.where ?? d.name} (${issue.column?.replace(/_/g, " ")})?`,
  };
}

function qualityAlert(d: Dataset, issue: Issue): Alert {
  const titles: Record<Issue["kind"], string> = {
    stale: "has stopped reporting",
    missing: "has empty readings",
    impossible: "sent an impossible reading",
    flat: "may be stuck",
    limit: "is past its limit",
  };
  return {
    level: "data",
    title: `${cap(issue.where ?? d.name)} ${titles[issue.kind]}`,
    why: issue.detail,
    dataset: d.id,
    datasetName: d.name,
    pilot: d.pilot,
    ask: `Which readings in ${d.name} should I not trust today, and why?`,
  };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
