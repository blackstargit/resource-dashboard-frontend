export function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/** GiB in → human string, switching to TB past 1024 GiB. */
export function fmtSize(gb: number): string {
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  if (gb < 10) return `${gb.toFixed(1)} GB`;
  return `${Math.round(gb)} GB`;
}

/** bytes/sec → adaptive {value, unit} so KB/s traffic stays visible. */
export function fmtRate(bps: number): { value: string; unit: string } {
  if (!bps || bps < 1) return { value: "0", unit: "B/s" };
  if (bps < 1024) return { value: String(Math.round(bps)), unit: "B/s" };
  if (bps < 1024 ** 2) return { value: (bps / 1024).toFixed(1), unit: "KB/s" };
  if (bps < 1024 ** 3) return { value: (bps / 1024 ** 2).toFixed(2), unit: "MB/s" };
  return { value: (bps / 1024 ** 3).toFixed(2), unit: "GB/s" };
}

export const fmtMb = (mb: number) =>
  mb >= 1000 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(0)} MB`;

/** Chart tick / tooltip label for a bucket start, coarser for longer ranges. */
export function fmtBucket(t: number, range: string): string {
  const d = new Date(t * 1000);
  if (range === "1h" || range === "24h")
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (range === "7d")
    return d.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric" });
}

/** Full bucket start for tooltips, whatever the range. */
export const fmtBucketFull = (t: number) =>
  new Date(t * 1000).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Seconds ago → "just now" / "12 min ago" / "3 h ago" / "4 d ago". */
export function fmtAgo(seconds: number): string {
  if (seconds < 120) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}

export const fmtPct = (v: number) => `${v.toFixed(1)}%`;
export const fmtPctTick = (v: number) => `${Math.round(v)}%`;

export const fmtHours = (h: number | null) =>
  h == null ? "—" : h > 0 && h < 0.05 ? "<0.1 h" : `${h.toFixed(1)} h`;
