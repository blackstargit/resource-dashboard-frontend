import type { ReactNode } from "react";
import {
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { HistoryRange } from "../../types";
import { fmtBucket, fmtBucketFull } from "../../lib/format";

/** One chart row: `t` (bucket start) plus series values; a missing key is a gap. */
export type Row = Record<string, number | null>;

export interface LegendItem {
  name: string;
  color: string;
  /** "line" draws a line key, "area" a filled swatch. */
  kind: "line" | "area";
}

/** Card with a title, an HTML legend and a fixed-height plot area. */
export function ChartCard({
  title,
  note,
  legend,
  children,
}: {
  title: string;
  note?: string;
  legend: LegendItem[];
  children: ReactNode;
}) {
  return (
    <section className="card p-5 min-w-0" aria-label={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 mb-3">
        <div className="flex items-baseline gap-2">
          <h3 className="text-sm font-medium">{title}</h3>
          {note && <span className="text-xs text-[var(--text-faint)]">{note}</span>}
        </div>
        {legend.length > 1 && (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {legend.map((l) => (
              <li key={l.name} className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <span
                  aria-hidden
                  className={l.kind === "line" ? "w-3 h-0.5 rounded-full" : "w-2.5 h-2.5 rounded-[3px]"}
                  style={{ background: l.color }}
                />
                {l.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="h-56 w-full">{children}</div>
    </section>
  );
}

type TipProps = Partial<TooltipContentProps<number | number[], string>> & {
  fmt: (v: number) => string;
};

function Tip({ active, payload, label, fmt }: TipProps) {
  if (!active || !payload?.length) return null;
  // Reversed so a stack lists top band first, matching what the eye sees.
  const items = payload.filter((p) => p.value != null).reverse();
  if (!items.length) return null;
  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs shadow-lg">
      <div className="mb-1.5 text-[var(--text-muted)]">{fmtBucketFull(Number(label))}</div>
      <ul className="flex flex-col gap-1">
        {items.map((p) => {
          // Range bands carry [avg, peak]; the tooltip reports the peak.
          const v = Array.isArray(p.value) ? p.value[1] : Number(p.value);
          return (
            <li key={String(p.name)} className="flex items-center gap-2">
              <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: p.color }} />
              <span className="text-[var(--text-muted)]">{p.name}</span>
              <span className="mono ml-auto pl-4 text-[var(--text)]">{fmt(v)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Time-series frame shared by every history chart: one y-axis, hairline grid, crosshair tooltip. */
export function TimeChart({
  rows,
  range,
  yTick,
  tipFmt,
  yDomain,
  yWidth = 44,
  children,
}: {
  rows: Row[];
  range: HistoryRange;
  yTick: (v: number) => string;
  tipFmt: (v: number) => string;
  /** Defaults to recharts' nice auto domain from 0. */
  yDomain?: [number, number];
  yWidth?: number;
  children: ReactNode;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis
          dataKey="t"
          tickFormatter={(t: number) => fmtBucket(t, range)}
          tick={{ fill: "var(--text-faint)", fontSize: 11 }}
          stroke="rgba(255,255,255,0.08)"
          tickLine={false}
          minTickGap={48}
        />
        <YAxis
          domain={yDomain}
          tickFormatter={yTick}
          tick={{ fill: "var(--text-faint)", fontSize: 11 }}
          stroke="rgba(255,255,255,0.08)"
          tickLine={false}
          allowDecimals={false}
          width={yWidth}
        />
        <Tooltip
          content={<Tip fmt={tipFmt} />}
          cursor={{ stroke: "var(--border-strong)" }}
          isAnimationActive={false}
        />
        {children}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
