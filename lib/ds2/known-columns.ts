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
