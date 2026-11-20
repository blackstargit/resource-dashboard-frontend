import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useGetHistoryProcessesQuery } from "../../store/api";
import type { HistoryRange, ProjectTotal } from "../../types";
import { fmtAgo, fmtMb } from "../../lib/format";

const fmtHours = (h: number | null) =>
  h == null ? "—" : h > 0 && h < 0.05 ? "<0.1 h" : `${h.toFixed(1)} h`;
const fmtMbOrDash = (mb: number | null) => (mb ? fmtMb(mb) : "—");

const th = "px-4 py-2.5 text-xs font-medium text-[var(--text-faint)] text-left whitespace-nowrap";
const thNum = `${th} !text-right`;
const td = "px-4 py-2.5 whitespace-nowrap";
const tdNum = `${td} mono text-right text-[var(--text-muted)]`;

function ProjectProcesses({ range, project }: { range: HistoryRange; project: string }) {
  const { data, isLoading, error } = useGetHistoryProcessesQuery({ range, project });
  if (isLoading) return <p className="text-xs text-[var(--text-faint)]">Loading processes…</p>;
  if (error) return <p className="text-xs text-[var(--crit)]">Could not load processes.</p>;
  if (!data?.processes.length)
    return <p className="text-xs text-[var(--text-faint)]">No process samples for this project in range.</p>;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr>
          <th className={`${th} !py-1.5`}>Top processes</th>
          <th className={`${thNum} !py-1.5`}>Core-hours</th>
          <th className={`${thNum} !py-1.5`}>Avg RAM</th>
          <th className={`${thNum} !py-1.5`}>Peak VRAM</th>
        </tr>
      </thead>
      <tbody>
        {data.processes.map((p) => (
          <tr key={p.name} className="border-t border-[var(--border)]">
            <td className="px-4 py-1.5 mono truncate max-w-[320px]">{p.name}</td>
            <td className="px-4 py-1.5 mono text-right text-[var(--text-muted)]">{fmtHours(p.cpu_core_hours)}</td>
            <td className="px-4 py-1.5 mono text-right text-[var(--text-muted)]">{fmtMbOrDash(p.ram_avg_mb)}</td>
            <td className="px-4 py-1.5 mono text-right text-[var(--text-muted)]">{fmtMbOrDash(p.gpu_mem_peak_mb)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Per-project totals over the range; a row opens that project's top processes. */
export function ProjectTable({
  totals,
  range,
  now,
  colorFor,
}: {
  totals: ProjectTotal[];
  range: HistoryRange;
  /** Server time (epoch s) the totals were computed at, for "last active". */
  now: number;
  /** Swatch color, matching the charts (gray for projects folded into "Other"). */
  colorFor: (project: string) => string;
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="card overflow-hidden" aria-label="Projects">
      <div className="px-5 py-4 border-b border-[var(--border)] flex items-baseline gap-2">
        <h3 className="font-semibold">Projects</h3>
        <span className="mono text-xs text-[var(--text-faint)]">{totals.length}</span>
      </div>
      {totals.length === 0 ? (
        <p className="px-5 py-6 text-sm text-[var(--text-faint)]">No project activity in this range.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className={th}>Project</th>
                <th className={thNum}>GPU-hours</th>
                <th className={thNum}>Core-hours</th>
                <th className={thNum}>Peak VRAM</th>
                <th className={thNum}>Avg RAM</th>
                <th className={thNum}>Active</th>
                <th className={thNum}>Last active</th>
              </tr>
            </thead>
            <tbody>
              {totals.map((p) => {
                const expanded = open === p.project;
                const panelId = `procs-${p.project}`;
                return (
                  <Fragment key={p.project}>
                    <tr
                      onClick={() => setOpen(expanded ? null : p.project)}
                      className="border-b border-[var(--border)] cursor-pointer hover:bg-[var(--surface-2)] transition-colors"
                    >
                      <td className={td}>
                        {/* The button is the keyboard target; its click bubbles to the row. */}
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={panelId}
                          className="flex items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[4px]"
                        >
                          <ChevronRight
                            size={14}
                            aria-hidden
                            className={`text-[var(--text-faint)] transition-transform ${expanded ? "rotate-90" : ""}`}
                          />
                          <span
                            aria-hidden
                            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                            style={{ background: colorFor(p.project) }}
                          />
                          <span className="mono">{p.project}</span>
                        </button>
                      </td>
                      <td className={tdNum}>{fmtHours(p.gpu_hours)}</td>
                      <td className={tdNum}>{fmtHours(p.cpu_core_hours)}</td>
                      <td className={tdNum}>{fmtMbOrDash(p.gpu_mem_peak_mb)}</td>
                      <td className={tdNum}>{fmtMbOrDash(p.ram_avg_mb)}</td>
                      <td className={tdNum}>{fmtHours(p.active_hours)}</td>
                      <td className={tdNum}>{p.last_active == null ? "—" : fmtAgo(now - p.last_active)}</td>
                    </tr>
                    {expanded && (
                      <tr id={panelId} className="border-b border-[var(--border)] bg-[var(--bg)]/40">
                        <td colSpan={7} className="px-6 py-3">
                          <ProjectProcesses range={range} project={p.project} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
