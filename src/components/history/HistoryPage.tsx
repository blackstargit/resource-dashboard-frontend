import { useCallback, useMemo, useState } from "react";
import { Area, Line } from "recharts";
import { useGetHistoryQuery } from "../../store/api";
import type { HistoryRange } from "../../types";
import { OTHER_COLOR, SERIES } from "../../lib/colors";
import { fmtPct, fmtPctTick, fmtRate } from "../../lib/format";
import { prepare } from "../../lib/historyView";
import { ChartCard, TimeChart, type Row } from "./TimeChart";
import { ProjectStack } from "./ProjectStack";
import { ProjectTable } from "./ProjectTable";
import { ProjectRules } from "./ProjectRules";

const RANGES: HistoryRange[] = ["1h", "24h", "7d", "30d", "all"];
const RANGE_DAYS: Partial<Record<HistoryRange, number>> = { "7d": 7, "30d": 30 };
const RANGE_KEY = "history.range";

function loadRange(): HistoryRange {
  try {
    const v = localStorage.getItem(RANGE_KEY);
    if (RANGES.includes(v as HistoryRange)) return v as HistoryRange;
  } catch {
    /* storage blocked: fall through to the default */
  }
  return "24h";
}

const fmtBucketWidth = (s: number) => (s < 3600 ? `${s / 60} min` : `${s / 3600} h`);
const fmtRateStr = (v: number) => {
  const r = fmtRate(v);
  return `${r.value} ${r.unit}`;
};

export function HistoryPage() {
  const [range, setRangeState] = useState<HistoryRange>(loadRange);
  const setRange = (r: HistoryRange) => {
    setRangeState(r);
    try {
      localStorage.setItem(RANGE_KEY, r);
    } catch {
      /* not remembered; still applied */
    }
  };
  // Retention is only known once a response arrives; until then the stored range is queried as is.
  const [retention, setRetention] = useState<number | undefined>();
  const visibleRanges = RANGES.filter((r) => retention == null || (RANGE_DAYS[r] ?? 0) <= retention);
  // A stored range hidden by retention is clamped to "all" without overwriting the stored preference.
  const eff = visibleRanges.includes(range) ? range : "all";
  // `data` keeps the last result while a new range loads or a poll fails; format it by its own range.
  const { data, isLoading, error } = useGetHistoryQuery(eff, { pollingInterval: 60_000 });
  if (data && data.retention_days !== retention) setRetention(data.retention_days);
  const view = useMemo(() => (data ? prepare(data) : null), [data]);
  const colors = view?.colors;
  const colorFor = useCallback((p: string) => colors?.get(p) ?? OTHER_COLOR, [colors]);

  return (
    <main className="max-w-[1600px] mx-auto px-6 py-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-semibold">History</h2>
          {data && (
            <span className="text-xs text-[var(--text-faint)]">
              {fmtBucketWidth(data.bucket)} buckets · {data.cpu_count} cores
              {view && view.gpuIds.length > 0 && ` · ${view.gpuIds.length} GPUs`}
              {error && <span className="text-[var(--warn)]"> · update failed, showing last data</span>}
            </span>
          )}
        </div>
        <div role="group" aria-label="Time range" className="flex gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-1">
          {visibleRanges.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={eff === r}
              onClick={() => setRange(r)}
              className="mono text-xs font-medium px-3 py-1 rounded-[6px] transition-colors"
              style={{
                color: eff === r ? "var(--text)" : "var(--text-faint)",
                background: eff === r ? "var(--accent)" : "transparent",
              }}
            >
              {r === "all" ? (retention ? `All (${retention} d)` : "All") : r}
            </button>
          ))}
        </div>
      </div>

      {error && !data ? (
        <div className="card p-6 text-sm text-[var(--crit)]">Could not load history.</div>
      ) : isLoading || !data || !view ? (
        <div className="card p-6 text-sm text-[var(--text-muted)] animate-pulse">Loading history…</div>
      ) : view.times.length === 0 ? (
        <div className="card p-6 text-sm text-[var(--text-muted)]">
          No history in this range yet. The sampler records one point per minute.
        </div>
      ) : (
        <div className={`flex flex-col gap-5 transition-opacity ${data.range !== eff ? "opacity-60" : ""}`}>
          <div className={`grid gap-5 ${view.gpuIds.length ? "lg:grid-cols-2" : ""}`}>
            {view.gpuIds.length > 0 && (
              <ChartCard
                title="GPU utilization"
                note="avg line, peak band"
                legend={view.gpuIds.map((id, i) => ({ name: `GPU ${id}`, color: SERIES[i % SERIES.length], kind: "line" }))}
              >
                <TimeChart rows={view.gpuRows} range={data.range} yTick={fmtPctTick} tipFmt={fmtPct} yDomain={[0, 100]}>
                  {view.gpuIds.map((id, i) => [
                    <Area
                      key={`band${id}`}
                      dataKey={(r: Row) => (r[`g${id}`] == null ? null : [r[`g${id}`], r[`g${id}max`]])}
                      name={`GPU ${id} peak`}
                      stroke="none"
                      fill={SERIES[i % SERIES.length]}
                      fillOpacity={0.12}
                      connectNulls={false}
                      isAnimationActive={false}
                      activeDot={false}
                    />,
                    <Line
                      key={`line${id}`}
                      type="monotone"
                      dataKey={`g${id}`}
                      name={`GPU ${id}`}
                      stroke={SERIES[i % SERIES.length]}
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                    />,
                  ])}
                </TimeChart>
              </ChartCard>
            )}
            <ChartCard
              title="CPU & RAM"
              note="avg line, peak band"
              legend={[
                { name: "CPU", color: SERIES[0], kind: "line" },
                { name: "RAM", color: SERIES[2], kind: "line" },
              ]}
            >
              <TimeChart rows={view.hostRows} range={data.range} yTick={fmtPctTick} tipFmt={fmtPct} yDomain={[0, 100]}>
                {(
                  [
                    ["cpu", "CPU", SERIES[0]],
                    ["ram", "RAM", SERIES[2]],
                  ] as const
                ).map(([k, name, color]) => [
                  <Area
                    key={`band${k}`}
                    dataKey={(r: Row) => (r[`${k}_avg`] == null ? null : [r[`${k}_avg`], r[`${k}_max`]])}
                    name={`${name} peak`}
                    stroke="none"
                    fill={color}
                    fillOpacity={0.12}
                    connectNulls={false}
                    isAnimationActive={false}
                    activeDot={false}
                  />,
                  <Line
                    key={`line${k}`}
                    type="monotone"
                    dataKey={`${k}_avg`}
                    name={name}
                    stroke={color}
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />,
                ])}
              </TimeChart>
            </ChartCard>
          </div>

          {view.gpuIds.length > 0 && (
            <ProjectStack
              title="Who used the GPU"
              series={data.projects}
              metric="gpu_util_avg"
              top={view.top.gpu_util_avg}
              colorFor={colorFor}
              times={view.times}
              host={view.gpuMean}
              range={data.range}
            />
          )}
          <ProjectStack
            title="Who used the CPU"
            series={data.projects}
            metric="cpu_avg"
            top={view.top.cpu_avg}
            colorFor={colorFor}
            times={view.times}
            host={view.cpuHost}
            range={data.range}
          />

          <ChartCard
            title="Network"
            note="average throughput"
            legend={[
              { name: "RX", color: SERIES[0], kind: "line" },
              { name: "TX", color: SERIES[1], kind: "line" },
            ]}
          >
            <TimeChart rows={view.hostRows} range={data.range} yTick={fmtRateStr} tipFmt={fmtRateStr} yWidth={72}>
              <Line type="monotone" dataKey="rx_avg" name="RX" stroke={SERIES[0]} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="tx_avg" name="TX" stroke={SERIES[1]} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            </TimeChart>
          </ChartCard>

          <ProjectTable totals={data.totals} range={data.range} now={data.now} colorFor={colorFor} />
        </div>
      )}

      <ProjectRules totals={data?.totals ?? []} colorFor={colorFor} />
    </main>
  );
}
