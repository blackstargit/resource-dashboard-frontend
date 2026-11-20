// Semantic load color: utilization 0-100 → a color that MEANS something.
// Below 70% reads as the neutral accent, 70-90% warns, 90%+ is critical.
export function levelColor(pct: number): string {
  if (pct >= 90) return "var(--crit)";
  if (pct >= 70) return "var(--warn)";
  return "var(--accent)";
}

// Categorical palette for series identity (dataviz reference palette, dark
// steps), validated against the card surface #14161d: all checks pass.
export const SERIES = [
  "#3987e5", // blue
  "#d95926", // orange
  "#199e70", // aqua
  "#c98500", // yellow
  "#d55181", // magenta
  "#0ca30c", // green
  "#9085e9", // violet
  "#e66767", // red
];

/** Neutral for the folded "other" series, distinct from every hue above. */
export const OTHER_COLOR = "#898781";

function slotOf(name: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return (h >>> 0) % SERIES.length;
}

/** Stable color for a project: the same name gets the same hue on every page and range. */
export function projectColor(name: string): string {
  return SERIES[slotOf(name)];
}

/**
 * Colors for the projects shown together: each keeps its hashed hue unless that
 * hue is already taken on screen, then probes to the next free slot. Names are
 * visited alphabetically so the result never depends on rank.
 */
export function projectColors(names: string[]): Map<string, string> {
  const taken = new Set<number>();
  const out = new Map<string, string>();
  for (const name of [...names].sort()) {
    let slot = slotOf(name);
    for (let i = 0; i < SERIES.length && taken.has(slot); i++) slot = (slot + 1) % SERIES.length;
    taken.add(slot);
    out.set(name, SERIES[slot]);
  }
  return out;
}
