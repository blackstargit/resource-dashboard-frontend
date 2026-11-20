import type { ProjectRule, ProjectTotal } from "../types";

/** Project names to suggest when assigning a rule: those seen in history plus those rules already target. */
export function knownProjects(totals: ProjectTotal[], rules: ProjectRule[]): string[] {
  return [...new Set([...totals.map((t) => t.project), ...rules.map((r) => r.project)])].sort();
}

/** Readable message for a failed RTK Query mutation. */
export function ruleError(e: unknown): string {
  const err = e as { status?: number | string; data?: { detail?: unknown } } | undefined;
  const d = err?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return "Invalid rule: check the fields and their lengths.";
  return `Request failed${err?.status ? ` (${err.status})` : ""}.`;
}
