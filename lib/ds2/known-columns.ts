// Plain-words context for columns we know from the DS2 pilot data, so live data gets units, meaning and
// limits without a hand-written card. Keys are lowercase column names. The Greek sensor data says it uses
// "native source units", so the units below are the usual ones for these sensors, not a promise.
import type { Limit } from "./types";

type Known = {
  label?: string;
  unit?: string;
  description: string;
  /** The sensor's ceiling: readings at or above it are "off the scale". */
  max?: number;
  /** Values outside this range can't be real. */
  valid?: [number, number];
  limit?: Omit<Limit, "column">;
};

export const KNOWN_COLUMNS: Record<string, Known> = {
  watermark: {
    label: "soil dryness",
    unit: "cb",
    description:
      "Soil water tension from a Watermark sensor, in centibars. Higher means drier soil: about 10 to 30 is well watered, 30 to 60 is when most crops get irrigated, above 60 is dry. 190 and above (often 198 to 200) is the top of the scale: the sensor is off the scale (soil very dry, or the sensor has lost contact with the soil), so treat it as unknown, not as a reading.",
    max: 190,
    limit: { above: 60, meaning: "dry soil (above 60 centibars, when most crops need water)" },
  },
  soiltemp: { label: "soil temperature", unit: "°C", description: "Soil temperature.", valid: [-30, 60] },
  airtemp: { label: "air temperature", unit: "°C", description: "Air temperature.", valid: [-50, 55] },
  airhumid: { label: "air humidity", unit: "%", description: "Relative air humidity.", valid: [0, 100] },
  leafwet: { label: "leaf wetness", description: "Leaf wetness index. Long wet periods raise the risk of fungal disease." },
  rainmm: { label: "rain", unit: "mm", description: "Rain in the hour.", valid: [0, 200] },
  solarradiation: { label: "sunlight", unit: "W/m²", description: "Sunlight strength.", valid: [0, 1500] },
  photoraw: { label: "light sensor", description: "Raw light sensor reading." },
  windspeedkmh: { label: "wind speed", unit: "km/h", description: "Wind speed.", valid: [0, 250] },
  avg_windspeedkmh: { label: "average wind speed", unit: "km/h", description: "Average wind speed.", valid: [0, 250] },
  winddirection: { label: "wind direction", unit: "°", description: "Wind direction in degrees, 0 to 360.", valid: [0, 360] },
  avg_winddirection: { label: "average wind direction", unit: "°", description: "Average wind direction in degrees, 0 to 360.", valid: [0, 360] },
  evapotranspiration: { label: "water loss", unit: "mm", description: "Water the crop and soil lose to the air." },
  evapo_daily: { label: "daily water loss", unit: "mm", description: "Daily water loss from crop and soil." },
  atm_press: { label: "air pressure", unit: "hPa", description: "Air pressure.", valid: [850, 1100] },
  chill_hours: { label: "chill hours", description: "Hours of cold that fruit trees need over winter." },
  chill_units: { label: "chill units", description: "Weighted cold hours for fruit trees." },
  gdh_anderson: { label: "growing heat", description: "Growing degree hours: warmth that drives crop growth." },
  // Greek irrigation data: one row per field and season.
  irrigation_mm: {
    label: "irrigation",
    unit: "mm",
    description:
      "Water given to the field over the season, in mm (season volume in m³ divided by the area in stremma). Compare it with the crop's water need (etcMm) minus the rain the crop could use (effectiveRainMm), divided by the efficiency.",
    valid: [0, 3000],
  },
  water_met_pct: {
    label: "water given vs need",
    unit: "%",
    description:
      "Useful rain plus irrigation that reached the crop (irrigation × efficiency), as a share of the crop's water need for the season. About 100% is right; well above means water was wasted, well below means the crop was short.",
    valid: [0, 1000],
    limit: { above: 130, meaning: "more than 130% of what the crop needed, so water was likely wasted" },
  },
  "seasonaltotals.volumem3": { label: "irrigation water", unit: "m³", description: "Total irrigation water for the season.", valid: [0, 1_000_000] },
  "seasonaltotals.et0mm": { label: "reference water need", unit: "mm", description: "Reference evapotranspiration for the season: how much water a standard grass crop would lose." },
  "seasonaltotals.etcmm": { label: "crop water need", unit: "mm", description: "Crop evapotranspiration for the season: how much water this crop needed." },
  "seasonaltotals.rainmm": { label: "season rain", unit: "mm", description: "Rain over the season." },
  "seasonaltotals.effectiverainmm": { label: "useful rain", unit: "mm", description: "Rain the crop could actually use over the season." },
  areastremma: { label: "area", unit: "stremma", description: "Field area. 1 stremma is 1,000 m² (0.1 hectare)." },
  efficiency: { label: "irrigation efficiency", description: "Share of irrigation water that reaches the crop (0.75 means 75%).", valid: [0, 1] },
  targeteventcount: { label: "planned irrigations", description: "How many irrigation events were planned for the season." },
  "events.count": { label: "irrigations", description: "How many times the field was irrigated that season." },
  "events.first": { label: "first irrigation", description: "Date of the first irrigation of the season." },
  "events.last": { label: "last irrigation", description: "Date of the last irrigation of the season." },
  yieldkgperstremma: { label: "yield per stremma", unit: "kg/stremma", description: "Harvest per stremma (1,000 m²). Multiply by 10 for kg per hectare.", valid: [0, 100_000] },
  yieldkg: { label: "total yield", unit: "kg", description: "Total harvest for the field and year." },
  polygonareastremma: { label: "mapped area", unit: "stremma", description: "Field area measured from its map outline." },
  areadiscrepancy: { label: "area mismatch", description: "1 when the recorded area and the mapped area disagree, so per-area numbers for that field are less reliable.", valid: [0, 1] },
  normalizedcrop: { label: "crop", description: "Crop in English (apple, peach, cotton...)." },
  status: { description: "complete, or incomplete with the reason in the next column." },
  pm1: { unit: "µg/m³", description: "Very fine dust (PM1)." },
  pm10: { label: "PM10",
    unit: "µg/m³",
    description: "Coarse dust (PM10). The EU daily limit is 50.",
    limit: { above: 50, meaning: "above the EU daily limit of 50 µg/m³" },
  },
  pm25: { label: "PM2.5", unit: "µg/m³", description: "Fine dust (PM2.5)." },
  o3: { label: "ozone", unit: "µg/m³", description: "Ozone." },
  no2: { label: "NO2", unit: "µg/m³", description: "Nitrogen dioxide, mostly from traffic." },
};

export function knownColumn(name: string): Known | undefined {
  return KNOWN_COLUMNS[name.toLowerCase()];
}
