// Sample Greek farm data, used only until the live Connector is wired up (DS2_CONNECTOR_URL unset).
// Shaped like the plan's farmer story. Replace field names once we see the real dataset cards.
import type { Dataset, Row } from "./types";

export const sampleDatasets: Dataset[] = [
  {
    id: "gr-soil",
    name: "Soil sensors",
    pilot: "Greece",
    description: "Hourly soil moisture and temperature per field.",
    timeField: "time",
    fields: [
      { name: "time" },
      { name: "field_id" },
      { name: "crop" },
      { name: "soil_moisture", unit: "%" },
      { name: "soil_temp", unit: "°C" },
    ],
    normal: "Tomatoes need soil moisture above 25%. Below 20% the plants are stressed.",
  },
  {
    id: "gr-weather",
    name: "Weather station and forecast",
    pilot: "Greece",
    description: "Daily rain and temperature, including a 2-day forecast (forecast = 1).",
    timeField: "time",
    fields: [
      { name: "time" },
      { name: "rain", unit: "mm" },
      { name: "temp_max", unit: "°C" },
      { name: "forecast", description: "1 when the row is a forecast, 0 when measured" },
    ],
    normal: "Early December normally brings 2 to 5 mm of rain on a wet day.",
  },
  {
    id: "gr-irrigation",
    name: "Irrigation log",
    pilot: "Greece",
    description: "Water given to each field per day.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "field_id" }, { name: "water", unit: "m³" }],
  },
  {
    id: "gr-yield",
    name: "Crop yield",
    pilot: "Greece",
    description: "Yield per field per season.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "field_id" }, { name: "crop" }, { name: "yield", unit: "t/ha" }],
  },
];

const DAY = 86_400_000;

function day(offset: number) {
  const d = new Date(Date.now() + offset * DAY);
  d.setUTCHours(6, 0, 0, 0);
  return d.toISOString();
}

// Field 1 is fine, field 2 is fine with rain coming, field 3 is drying out.
const moisture: Record<string, number[]> = {
  "1": [36, 35, 34, 34, 33, 33, 32],
  "2": [35, 34, 33, 33, 32, 31, 31],
  "3": [29, 27, 26, 24, 23, 22, 21],
};

function soilRows(): Row[] {
  const rows: Row[] = [];
  for (const [field, values] of Object.entries(moisture)) {
    values.forEach((v, i) =>
      rows.push({ time: day(i - 6), field_id: field, crop: "tomato", soil_moisture: v, soil_temp: 13 + (i % 3) }),
    );
  }
  return rows;
}

function weatherRows(): Row[] {
  const rain = [0, 0, 1.2, 0, 0, 0, 0, 6.5, 3.0];
  return rain.map((r, i) => ({ time: day(i - 6), rain: r, temp_max: 16 + (i % 4), forecast: i > 6 ? 1 : 0 }));
}

function irrigationRows(): Row[] {
  const rows: Row[] = [];
  for (const field of ["1", "2", "3"]) {
    for (let i = -6; i <= 0; i += 3) rows.push({ time: day(i), field_id: field, water: field === "3" ? 8 : 12 });
  }
  return rows;
}

function yieldRows(): Row[] {
  return [
    { time: "2025-09-30T00:00:00Z", field_id: "1", crop: "tomato", yield: 82 },
    { time: "2025-09-30T00:00:00Z", field_id: "2", crop: "tomato", yield: 79 },
    { time: "2025-09-30T00:00:00Z", field_id: "3", crop: "tomato", yield: 61 },
  ];
}

export function sampleRows(datasetId: string): Row[] {
  switch (datasetId) {
    case "gr-soil":
      return soilRows();
    case "gr-weather":
      return weatherRows();
    case "gr-irrigation":
      return irrigationRows();
    case "gr-yield":
      return yieldRows();
    default:
      return [];
  }
}
