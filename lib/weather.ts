// Rain forecast from Open-Meteo (free, no key): https://open-meteo.com. Used next to the DS2 soil
// data so Argus can say "dry, but rain is coming, so wait". Region centres come from watch.ts.
import { centreOf } from "@/lib/agent/watch";

export type Day = {
  date: string;
  rainMm: number;
  rainChance: number | null;
  waterUseMm: number | null;
  /** Coldest and warmest air temperature of the day, °C. */
  minC: number | null;
  maxC: number | null;
};
export type Forecast = {
  region: string;
  days: Day[];
  /** The 7 days before today, oldest first. */ past: Day[];
  source: "open-meteo";
};

const TTL = 30 * 60_000;
const cache = new Map<string, { at: number; value: Forecast }>();

/** The next `days` days of rain for a Greek region, or undefined when the region has no known centre. */
export async function rainForecast(
  region: string,
  days = 3,
): Promise<Forecast | undefined> {
  const centre = centreOf(region);
  if (!centre) return undefined;
  const key = `${region}:${days}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${centre[0]}&longitude=${centre[1]}` +
    `&daily=precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration,temperature_2m_min,temperature_2m_max` +
    `&forecast_days=${days}&past_days=7&timezone=Europe%2FAthens`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Weather forecast failed (${res.status})`);
  const body = (await res.json()) as {
    daily: {
      time: string[];
      precipitation_sum: number[];
      precipitation_probability_max?: (number | null)[];
      et0_fao_evapotranspiration?: (number | null)[];
      temperature_2m_min?: (number | null)[];
      temperature_2m_max?: (number | null)[];
    };
  };
  const d = body.daily;
  const value: Forecast = {
    region,
    source: "open-meteo",
    days: [],
    past: [],
  };
  const all: Day[] = d.time.map((date, i) => ({
    date,
    rainMm: Math.round((d.precipitation_sum[i] ?? 0) * 10) / 10,
    rainChance: d.precipitation_probability_max?.[i] ?? null,
    waterUseMm: d.et0_fao_evapotranspiration?.[i] ?? null,
    minC: d.temperature_2m_min?.[i] ?? null,
    maxC: d.temperature_2m_max?.[i] ?? null,
  }));
  value.past = all.slice(0, Math.max(0, all.length - days));
  value.days = all.slice(-days);
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Forecasts for many regions; a region whose forecast fails is left out. */
export async function rainForecasts(regions: string[]): Promise<Forecast[]> {
  const out = await Promise.all(
    regions.map((r) => rainForecast(r).catch(() => undefined)),
  );
  return out.filter((f): f is Forecast => !!f);
}
