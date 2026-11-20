import { useMemo } from "react";
import { Area, Line } from "recharts";
import type { HistoryProjectPoint, HistoryRange } from "../../types";
import { OTHER_COLOR } from "../../lib/colors";
import { fmtPct, fmtPctTick } from "../../lib/format";
import { ChartCard, TimeChart, type LegendItem, type Row } from "./TimeChart";

/**
 * Stacked area of each project's share of host capacity, with the host total
 * drawn on top. The gap between the stack and the line is usage no project
 * claimed (kernel, unattributed processes). Projects outside `top` (the same
 * ranking that picks the colors) fold into "Other".
 */
export function ProjectStack({
  title,
  series,
  metric,
  top,
  colorFor,
  times,
  host,
  range,
}: {
  title: string;
  series: HistoryProjectPoint[];
  metric: "cpu_avg" | "gpu_util_avg";
  /** Projects that get their own band, in stack order. */
  top: string[];
  colorFor: (project: string) => string;
  /** Every bucket start on the shared timeline, gaps included. */
  times: number[];
  /** Host total per measured bucket; a bucket absent here is a gap. */
  host: Map<number, number>;
  range: HistoryRange;
}) {
  const { rows, keys } = useMemo(() => {
    // Data keys are indexes, not names: recharts reads dotted keys as paths.
    const keys = top.map((name, i) => ({ key: `p${i}`, name, color: colorFor(name) }));
    const keyOf = new Map(top.map((name, i) => [name, `p${i}`]));
    if (series.some((p) => (p[metric] ?? 0) > 0 && !keyOf.has(p.project))) keys.push({ key: "other", name: "Other", color: OTHER_COLOR });

    const byT = new Map<number, Row>();
    for (const t of times) {
      const total = host.get(t);
      if (total === undefined) continue; // not measured: leave the row empty so it draws a gap
      const row: Row = { t, host: total };
      // Measured but absent from a project's rows means that project was idle.
      for (const k of keys) row[k.key] = 0;
      byT.set(t, row);
    }
    for (const p of series) {
      const row = byT.get(p.t);
      const v = p[metric];
      if (!row || !v) continue;
      const k = keyOf.get(p.project) ?? "other";
      if (k in row) row[k] = (row[k] ?? 0) + v;
    }
    return { rows: times.map((t) => byT.get(t) ?? { t }), keys };
  }, [series, metric, top, colorFor, times, host]);

  const legend: LegendItem[] = [
    ...keys.map((k) => ({ name: k.name, color: k.color, kind: "area" as const })),
    { name: "Host total", color: "var(--text)", kind: "line" },
  ];

  return (
    <ChartCard title={title} note="% of host capacity" legend={legend}>
      {keys.length === 0 ? (
        <p className="h-full flex items-center justify-center text-sm text-[var(--text-faint)]">
          No project used this in the selected range.
        </p>
      ) : (
        <TimeChart rows={rows} range={range} yTick={fmtPctTick} tipFmt={fmtPct}>
          {keys.map((k) => (
            <Area
              key={k.key}
              type="monotone"
              dataKey={k.key}
              name={k.name}
              stackId="projects"
              stroke={k.color}
              strokeWidth={1}
              fill={k.color}
              fillOpacity={0.45}
              connectNulls={false}
              isAnimationActive={false}
              activeDot={false}
            />
          ))}
          <Line
            type="monotone"
            dataKey="host"
            name="Host total"
            stroke="var(--text)"
            strokeWidth={1.5}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </TimeChart>
      )}
    </ChartCard>
  );
}
