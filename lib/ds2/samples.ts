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
    groupField: "field_id",
    cadenceHours: 24,
    limits: [{ column: "soil_moisture", below: 25, meaning: "below the 25% tomatoes need" }],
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
    cadenceHours: 24,
  },
  {
    id: "gr-irrigation",
    name: "Irrigation log",
    pilot: "Greece",
    description: "Water given to each field per day.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "field_id" }, { name: "water", unit: "m³" }],
    groupField: "field_id",
  },
  {
    id: "gr-yield",
    name: "Crop yield",
    pilot: "Greece",
    description: "Yield per field per season.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "field_id" }, { name: "crop" }, { name: "yield", unit: "t/ha" }],
    groupField: "field_id",
  },
  {
    id: "si-air",
    name: "Air quality, Murska Sobota",
    pilot: "Slovenia",
    description: "Daily average PM10 and NO2 per monitoring station.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "station" }, { name: "pm10", unit: "µg/m³" }, { name: "no2", unit: "µg/m³" }],
    normal: "The EU daily limit for PM10 is 50 µg/m³. Winter days with little wind often go above it.",
    groupField: "station",
    cadenceHours: 24,
    limits: [{ column: "pm10", above: 50, meaning: "above the EU daily limit of 50 µg/m³" }],
  },
  {
    id: "ro-air",
    name: "Air quality, Cluj-Napoca",
    pilot: "Romania",
    description: "Daily average PM10 and NO2 per monitoring station.",
    timeField: "time",
    fields: [{ name: "time" }, { name: "station" }, { name: "pm10", unit: "µg/m³" }, { name: "no2", unit: "µg/m³" }],
    normal: "The EU daily limit for PM10 is 50 µg/m³.",
    groupField: "station",
    cadenceHours: 24,
    limits: [{ column: "pm10", above: 50, meaning: "above the EU daily limit of 50 µg/m³" }],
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

// Murska Sobota: Center is high and rising. Rakičan stopped reporting 3 days ago (stale).
// Cluj: Centru is moderate. Mărăști has one impossible negative reading.
function airRows(stations: Record<string, (number | null)[]>): Row[] {
  const rows: Row[] = [];
  for (const [station, values] of Object.entries(stations)) {
    values.forEach((v, i) => {
      if (v === null) return;
      rows.push({ time: day(i - 6), station, pm10: v, no2: Math.round(Math.abs(v) * 0.6) });
    });
  }
  return rows;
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
    case "si-air":
      return airRows({ Center: [38, 41, 44, 47, 52, 56, 58], "Rakičan": [30, 33, 35, 36, null, null, null] });
    case "ro-air":
      return airRows({ Centru: [34, 31, 36, 33, 35, 32, 30], "Mărăști": [28, 27, -5, 29, 30, 28, 27] });
    default:
      return [];
  }
}
