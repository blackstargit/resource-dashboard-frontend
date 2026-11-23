import { useId, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { useAddRuleMutation, useDeleteRuleMutation, useGetRulesQuery } from "../../store/api";
import type { ProjectRule, ProjectTotal } from "../../types";
import { knownProjects, ruleError } from "../../lib/rules";

const field =
  "text-sm px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--border-strong)]";

/** Lists project rules and lets the user add or remove them. `colorFor` is the History charts' palette. */
export function ProjectRules({ totals, colorFor }: { totals: ProjectTotal[]; colorFor: (project: string) => string }) {
  const id = useId();
  const { data: rules = [], isLoading, error } = useGetRulesQuery();
  const [addRule, add] = useAddRuleMutation();
  const [deleteRule, del] = useDeleteRuleMutation();
  const [kind, setKind] = useState<ProjectRule["kind"]>("group");
  const [match, setMatch] = useState("");
  const [project, setProject] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await addRule({ kind, match: match.trim(), project: project.trim() }).unwrap();
      setMatch("");
      setProject("");
    } catch {
      /* shown from add.error */
    }
  };
  const blank = !match.trim() || !project.trim();
  const mutationError = add.isError ? ruleError(add.error) : del.isError ? ruleError(del.error) : null;

  return (
    <section className="card overflow-hidden" aria-label="Project rules">
      <div className="px-5 py-4 border-b border-[var(--border)]">
        <h3 className="font-semibold">Project rules</h3>
        <p className="text-xs text-[var(--text-faint)] mt-1">
          A group rule relabels that whole group across all history and can be undone by deleting it. A command rule
          applies to processes whose command line contains the text, from now on only.
        </p>
      </div>

      {isLoading ? (
        <p className="px-5 py-4 text-sm text-[var(--text-muted)]">Loading rules…</p>
      ) : error ? (
        <p role="alert" className="px-5 py-4 text-sm text-[var(--crit)]">Could not load rules.</p>
      ) : rules.length === 0 ? (
        <p className="px-5 py-4 text-sm text-[var(--text-faint)]">No rules yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--text-faint)]">
                <th className="px-5 py-2 font-medium">Kind</th>
                <th className="px-5 py-2 font-medium">Match → project</th>
                <th className="px-5 py-2 w-10"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="px-5 py-2 text-[var(--text-muted)]">{r.kind}</td>
                  <td className="px-5 py-2 min-w-0">
                    <span className="mono">{r.match}</span> <span aria-hidden>→</span>
                    <span className="sr-only"> assigned to </span>{" "}
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: colorFor(r.project) }} aria-hidden />
                      {r.project}
                    </span>
                  </td>
                  <td className="px-5 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        add.reset();
                        deleteRule(r.id);
                      }}
                      disabled={del.isLoading}
                      aria-label={`Delete ${r.kind} rule ${r.match}`}
                      className="p-1 rounded text-[var(--text-faint)] hover:text-[var(--crit)] disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={submit} className="px-5 py-4 border-t border-[var(--border)] flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-kind`} className="text-xs text-[var(--text-faint)]">Kind</label>
          <select id={`${id}-kind`} value={kind} onChange={(e) => setKind(e.target.value as ProjectRule["kind"])} className={field}>
            <option value="group">group</option>
            <option value="command">command</option>
          </select>
        </div>
        <div className="flex flex-col gap-1 flex-1 min-w-48">
          <label htmlFor={`${id}-match`} className="text-xs text-[var(--text-faint)]">
            {kind === "group" ? "Group name" : "Command line contains"}
          </label>
          <input id={`${id}-match`} required maxLength={200} value={match} onChange={(e) => {
              add.reset();
              setMatch(e.target.value);
            }} className={`${field} mono`} />
        </div>
        <div className="flex flex-col gap-1 flex-1 min-w-48">
          <label htmlFor={`${id}-project`} className="text-xs text-[var(--text-faint)]">Project</label>
          <input id={`${id}-project`} required maxLength={64} list={`${id}-projects`} value={project} onChange={(e) => {
              add.reset();
              setProject(e.target.value);
            }} className={field} />
          <datalist id={`${id}-projects`}>
            {knownProjects(totals, rules).map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>
        <button
          type="submit"
          disabled={add.isLoading || blank}
          className="text-sm font-medium px-4 py-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--text)] disabled:opacity-50"
        >
          {add.isLoading ? "Adding…" : "Add rule"}
        </button>
        {mutationError && <p role="alert" className="basis-full text-sm text-[var(--crit)]">{mutationError}</p>}
      </form>
    </section>
  );
}
