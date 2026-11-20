import type { HistoryResponse } from "../types";
import type { Row } from "../components/history/TimeChart";
import { projectColors } from "./colors";

/** Pivot the response onto one evenly spaced timeline so every chart shares an x-axis and shows the same gaps. */
export function prepare(data: HistoryResponse) {
  const { host, gpus, bucket, totals, now } = data;
  const times: number[] = [];
  // Run to "now", so a stalled sampler shows as a trailing gap.
  const end = host.length ? Math.max(host[host.length - 1].t, Math.floor(now / bucket) * bucket) : 0;
  if (host.length) for (let t = host[0].t; t <= end; t += bucket) times.push(t);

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

  // The projects that get their own stack band (the rest are "Other"), and their colors.
  const rank = (k: "gpu_hours" | "cpu_core_hours") =>
    [...totals].filter((p) => (p[k] ?? 0) > 0).sort((a, b) => (b[k] ?? 0) - (a[k] ?? 0)).slice(0, 6).map((p) => p.project);
  const top = { gpu_util_avg: rank("gpu_hours"), cpu_avg: rank("cpu_core_hours") };
  const colors = projectColors([...new Set([...top.gpu_util_avg, ...top.cpu_avg])]);

  return { times, hostRows, gpuIds, gpuRows, gpuMean, cpuHost, top, colors };
}
