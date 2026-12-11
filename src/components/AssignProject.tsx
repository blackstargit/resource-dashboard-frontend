import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAddRuleMutation, useGetRulesQuery } from "../store/api";
import type { ProjectRule, TopProcess } from "../types";
import { knownProjects, ruleError } from "../lib/rules";

/** Groups that collect unrelated processes, so assigning the whole group is rarely what's meant. */
const isCatchAll = (group: string) => group === "system" || group === "other" || /^user-.+/.test(group);

/** The process name if the command line contains it, else the basename of the executable (handles POSIX `/` and Windows `\` paths, including spaces). */
function commandPrefill(proc: TopProcess): string {
  if (!proc.cmdline || proc.cmdline.includes(proc.name)) return proc.name;
  const exeMatch = proc.cmdline.match(/^(.+?\.exe)(?:\s|$)/i);
  const first = exeMatch ? exeMatch[1] : proc.cmdline.split(" ")[0];
  return first.split(/[/\\]/).pop() || proc.name;
}

const field =
  "text-sm px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--border-strong)]";

/**
 * Modal to assign one process to a project, by its whole cgroup group or by a
 * command-line substring. Uses a native <dialog> (focus trap + Esc for free).
 * The parent holds a snapshot of the process and keys this by pid, so the 2 s
 * poll re-rendering the table never resets the form.
 */
export function AssignProject({
  proc,
  projects,
  onClose,
}: {
  proc: TopProcess;
  /** Project names seen in the live list, merged with those existing rules target. */
  projects: string[];
  onClose: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { data: rules = [] } = useGetRulesQuery();
  const [addRule, add] = useAddRuleMutation();
  const catchAll = isCatchAll(proc.group);
  const [kind, setKind] = useState<ProjectRule["kind"]>(catchAll ? "command" : "group");
  const [command, setCommand] = useState(() => commandPrefill(proc));
  const [project, setProject] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
    input.current?.focus();
  }, []);

  const match = kind === "group" ? proc.group : command.trim();
  const blank = !match || !project.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blank || add.isLoading) return;
    try {
      await addRule({ kind, match, project: project.trim() }).unwrap();
      dialog.current?.close(); // close event -> onClose; native close restores focus to the trigger
    } catch {
      /* shown from add.error */
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={`${id}-title`}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-0 backdrop:bg-black/60"
    >
      <form onSubmit={submit} className="p-5 flex flex-col gap-4">
        <h3 id={`${id}-title`} className="font-semibold">
          Assign <span className="mono">{proc.name}</span>{" "}
          <span className="text-xs text-[var(--text-faint)] font-normal">(pid {proc.pid})</span> to a project
        </h3>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-project`} className="text-xs text-[var(--text-faint)]">Project</label>
          <input
            id={`${id}-project`}
            ref={input}
            required
            maxLength={64}
            list={`${id}-projects`}
            placeholder="Type a new name or pick one"
            value={project}
            onChange={(e) => {
              add.reset();
              setProject(e.target.value);
            }}
            className={field}
          />
          <datalist id={`${id}-projects`}>
            {knownProjects(projects.map((p) => ({ project: p })), rules).map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </div>

        <fieldset className="flex flex-col gap-3 min-w-0">
          <legend className="sr-only">Apply to</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name={`${id}-kind`} checked={kind === "group"} onChange={() => {
                add.reset();
                setKind("group");
              }} className="mt-1" />
            <span>
              Whole group <span className="mono">{proc.group}</span>
              <span className="block text-xs text-[var(--text-faint)]">Includes past history; undo by deleting the rule.</span>
              {catchAll && (
                <span className="block text-xs text-[var(--warn)]">
                  This group also holds unrelated processes; assigning it relabels all of them.
                </span>
              )}
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name={`${id}-kind`} checked={kind === "command"} onChange={() => {
                add.reset();
                setKind("command");
              }} className="mt-1" />
            <span className="flex-1 min-w-0">
              Command contains
              <span className="block text-xs text-[var(--text-faint)]">From now on only.</span>
            </span>
          </label>
          {kind === "command" && (
            <div className="flex flex-col gap-1 pl-6">
              <label htmlFor={`${id}-command`} className="sr-only">Command line contains</label>
              <input
                id={`${id}-command`}
                required
                maxLength={200}
                value={command}
                onChange={(e) => {
                  add.reset();
                  setCommand(e.target.value);
                }}
                aria-describedby={`${id}-nomatch`}
                className={`${field} mono`}
              />
              {/* The cmdline is redacted, but a plain name rarely is; Save stays enabled for broader rules. */}
              {command.trim() && !proc.cmdline.includes(command.trim()) && (
                <p id={`${id}-nomatch`} className="text-xs text-[var(--warn)]">Doesn't match this process's command line.</p>
              )}
              {proc.cmdline && (
                <p className="mono text-xs text-[var(--text-faint)] break-all max-h-16 overflow-y-auto">{proc.cmdline}</p>
              )}
            </div>
          )}
        </fieldset>

        {add.isError && <p role="alert" className="text-sm text-[var(--crit)]">{ruleError(add.error)}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className="text-sm px-4 py-1.5 rounded-[var(--radius-sm)] bg-[var(--surface-2)] text-[var(--text-muted)]">
            Cancel
          </button>
          <button type="submit" disabled={add.isLoading || blank} className="text-sm font-medium px-4 py-1.5 rounded-[var(--radius-sm)] bg-[var(--accent)] text-[var(--text)] disabled:opacity-50">
            {add.isLoading ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
