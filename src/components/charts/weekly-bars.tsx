"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; value: number; partial?: boolean };

export function WeeklyBars({ data, unit }: { data: Point[]; unit: string }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="#ece7e4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#6f6b70", fontSize: 12 }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: "#6f6b70", fontSize: 12 }} allowDecimals={false} width={44} />
          <Tooltip
            cursor={{ fill: "rgba(234,29,44,0.06)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Point;
              return (
                <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card">
                  <p className="font-semibold">{p.label}{p.partial ? " (em andamento)" : ""}</p>
                  <p className="tabular text-ink-soft">{p.value.toLocaleString("pt-BR")} {unit}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="value" fill="#EA1D2C" radius={[4, 4, 0, 0]} maxBarSize={56} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
