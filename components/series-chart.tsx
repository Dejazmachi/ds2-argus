"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Series } from "@/lib/ds2/types";

// Up to 3 lines on one axis (more would not stay readable). Colours come from --series-N in globals.css.
const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];

export function SeriesChart({ series, unit, title }: { series: Series[]; unit?: string; title?: string }) {
  const shown = series.slice(0, 3);
  const names = [...new Set(shown.flatMap((s) => s.points.map((p) => p.name)))].sort();
  const data = names.map((name) => {
    const row: Record<string, string | number | null> = { name };
    for (const s of shown) row[s.label] = s.points.find((p) => p.name === name)?.value ?? null;
    return row;
  });

  return (
    <figure className="mt-4">
      {title && <figcaption className="mb-2 text-sm font-medium">{title}</figcaption>}
      <div className="h-56 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="name" fontSize={12} stroke="var(--muted-foreground)" tickLine={false} />
            <YAxis fontSize={12} stroke="var(--muted-foreground)" tickLine={false} axisLine={false} width={40} unit={unit === "%" ? "%" : undefined} />
            <Tooltip
              contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: "var(--foreground)" }}
              formatter={(v) => `${v}${unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}`}
            />
            {shown.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }} />}
            {shown.map((s, i) => (
              <Line
                key={s.label}
                dataKey={s.label}
                stroke={COLORS[i]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: COLORS[i] }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
