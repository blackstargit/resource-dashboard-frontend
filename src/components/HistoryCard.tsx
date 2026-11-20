import { useMemo } from "react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { useGetHistoryQuery } from "../store/api";
import { SERIES, projectColor } from "../lib/colors";
import { fmtHours, fmtPct } from "../lib/format";
import { prepare } from "../lib/historyView";

function Spark({ label, color, values }: { label: string; color: string; values: (number | null)[] }) {
  const data = values.map((v) => ({ v }));
  const last = [...values].reverse().find((v) => v != null) ?? null;
  return (
    <div className="flex-1 min-w-0">
      <div className="flex justify-between text-xs">
        <span className="text-[var(--text-faint)]">{label}</span>
        <span className="mono text-[var(--text-muted)]">{last == null ? "—" : fmtPct(last)}</span>
      </div>
      <div className="h-10" role="img" aria-label={`${label} over the last 24 hours`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <YAxis hide domain={[0, 100]} />
            <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Compact 24 h summary linking to the History page; hidden until there is history. */
export function HistoryCard() {
  const { data } = useGetHistoryQuery("24h", { pollingInterval: 300_000 });
  // Re-rendered on every live tick; only re-pivot when the history itself changes.
  const view = useMemo(() => (data ? prepare(data) : null), [data]);
  if (!data || !view || data.totals.length === 0) return null;

  const top = [...data.totals]
    .sort((a, b) => (b.gpu_hours ?? 0) - (a.gpu_hours ?? 0) || b.cpu_core_hours - a.cpu_core_hours)
    .slice(0, 3);

  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Last 24 hours">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-medium text-[var(--text-muted)]">Last 24 h</h3>
        <a href="#/history" className="text-xs text-[var(--accent)] hover:underline">
          History →
        </a>
      </div>
      <div className="grid sm:grid-cols-[1fr_1fr_1.2fr] gap-5 items-end">
        {view.gpuIds.length > 0 && (
          <Spark label="GPU avg" color={SERIES[1]} values={view.times.map((t) => view.gpuMean.get(t) ?? null)} />
        )}
        <Spark label="CPU avg" color={SERIES[0]} values={view.times.map((t) => view.cpuHost.get(t) ?? null)} />
        <ul className="flex flex-col gap-1 text-xs min-w-0">
          {top.map((p) => (
            <li key={p.project} className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: view.colors.get(p.project) ?? projectColor(p.project) }} aria-hidden />
              <span className="truncate flex-1">{p.project}</span>
              <span className="mono text-[var(--text-muted)] whitespace-nowrap">
                {p.gpu_hours ? `${fmtHours(p.gpu_hours)} GPU · ` : null}
                {fmtHours(p.cpu_core_hours)} CPU
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
