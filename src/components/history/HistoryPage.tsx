import { useCallback, useMemo, useState } from "react";
import { Area, Line } from "recharts";
import { useGetHistoryQuery } from "../../store/api";
import type { HistoryRange, HistoryResponse } from "../../types";
import { OTHER_COLOR, SERIES, projectColors } from "../../lib/colors";
import { fmtPct, fmtPctTick, fmtRate } from "../../lib/format";
import { ChartCard, TimeChart, type Row } from "./TimeChart";
import { ProjectStack } from "./ProjectStack";
import { ProjectTable } from "./ProjectTable";

const RANGES: HistoryRange[] = ["1h", "24h", "7d", "30d", "90d"];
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

/** Pivot the response onto one evenly spaced timeline so every chart shares an x-axis and shows the same gaps. */
function prepare(data: HistoryResponse) {
  const { host, gpus, bucket, totals } = data;
  const times: number[] = [];
  if (host.length)
    for (let t = host[0].t; t <= host[host.length - 1].t; t += bucket) times.push(t);

  const hostBy = new Map(host.map((h) => [h.t, h]));
  const hostRows: Row[] = times.map((t) => {
    const h = hostBy.get(t);
    return h ? { ...h } : { t };
  });

  const gpuIds = [...new Set(gpus.map((g) => g.gpu))].sort((a, b) => a - b);
  const gpuBy = new Map<number, Row>();
  const gpuMean = new Map<number, number>();
  for (const g of gpus) {
    const row = gpuBy.get(g.t) ?? { t: g.t };
    row[`g${g.gpu}`] = g.util_avg;
    row[`g${g.gpu}max`] = g.util_max;
    gpuBy.set(g.t, row);
    gpuMean.set(g.t, (gpuMean.get(g.t) ?? 0) + g.util_avg / gpuIds.length);
  }
  const gpuRows = times.map((t) => gpuBy.get(t) ?? { t });
  const cpuHost = new Map(host.map((h) => [h.t, h.cpu_avg]));

  // Colors for the projects that get their own stack band; the rest are "Other".
  const top = (k: "gpu_hours" | "cpu_core_hours") =>
    [...totals].filter((p) => (p[k] ?? 0) > 0).sort((a, b) => (b[k] ?? 0) - (a[k] ?? 0)).slice(0, 6).map((p) => p.project);
  const colors = projectColors([...new Set([...top("gpu_hours"), ...top("cpu_core_hours")])]);

  return { times, hostRows, gpuIds, gpuRows, gpuMean, cpuHost, colors };
}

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
  const { data, isLoading, isFetching, error } = useGetHistoryQuery(range, { pollingInterval: 60_000 });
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
            </span>
          )}
        </div>
        <div role="group" aria-label="Time range" className="flex gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className="mono text-xs font-medium px-3 py-1 rounded-[6px] transition-colors"
              style={{
                color: range === r ? "var(--text)" : "var(--text-faint)",
                background: range === r ? "var(--accent)" : "transparent",
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="card p-6 text-sm text-[var(--crit)]">Could not load history.</div>
      ) : isLoading || !data || !view ? (
        <div className="card p-6 text-sm text-[var(--text-muted)] animate-pulse">Loading history…</div>
      ) : view.times.length === 0 ? (
        <div className="card p-6 text-sm text-[var(--text-muted)]">
          No history in this range yet. The sampler records one point per minute.
        </div>
      ) : (
        <div className={`flex flex-col gap-5 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          <div className={`grid gap-5 ${view.gpuIds.length ? "lg:grid-cols-2" : ""}`}>
            {view.gpuIds.length > 0 && (
              <ChartCard
                title="GPU utilization"
                note="avg line, peak band"
                legend={view.gpuIds.map((id, i) => ({ name: `GPU ${id}`, color: SERIES[i % SERIES.length], kind: "line" }))}
              >
                <TimeChart rows={view.gpuRows} range={range} yTick={fmtPctTick} tipFmt={fmtPct} yDomain={[0, 100]}>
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
              <TimeChart rows={view.hostRows} range={range} yTick={fmtPctTick} tipFmt={fmtPct} yDomain={[0, 100]}>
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
              colorFor={colorFor}
              times={view.times}
              host={view.gpuMean}
              range={range}
            />
          )}
          <ProjectStack
            title="Who used the CPU"
            series={data.projects}
            metric="cpu_avg"
            colorFor={colorFor}
            times={view.times}
            host={view.cpuHost}
            range={range}
          />

          <ChartCard
            title="Network"
            note="average throughput"
            legend={[
              { name: "RX", color: SERIES[0], kind: "line" },
              { name: "TX", color: SERIES[1], kind: "line" },
            ]}
          >
            <TimeChart rows={view.hostRows} range={range} yTick={fmtRateStr} tipFmt={fmtRateStr} yWidth={72}>
              <Line type="monotone" dataKey="rx_avg" name="RX" stroke={SERIES[0]} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="tx_avg" name="TX" stroke={SERIES[1]} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            </TimeChart>
          </ChartCard>

          <ProjectTable totals={data.totals} range={range} now={data.now} colorFor={colorFor} />
        </div>
      )}
    </main>
  );
}
