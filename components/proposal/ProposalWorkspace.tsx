"use client";

import { keyHeaders } from "@/components/ApiKeys";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setIn, userEdits, type Path } from "@/lib/edits";
import type { CheckResult } from "@/lib/proposal-checks";
import { type Proposal, SECTION_ORDER } from "@/lib/schemas/proposal";
import type { ProposalState } from "@/lib/store/projects";
import { readEvents } from "@/lib/stream-events";
import { ProposalCtx } from "./ExhibitEditor";
import { SlidesView } from "./SlidesView";
import { ExportPanel } from "./ExportPanel";
import { AsksChat } from "./AsksChat";
import { Ed, useAutosize } from "./fields";
import { ExecutiveSummary, GapsList, ProposalSections, tagClass } from "./Sections";

type RunEvent = { type: "progress"; label: string } | { type: "saved"; checks: CheckResult } | { type: "error"; message: string };
type SaveState = "saved" | "unsaved" | "saving" | "error";

/**
 * Screen 2. Arches drafts the consultant's proposal to their client with the research-desk-proposal
 * skill. Every field is editable in place; "Rework with my edits" sends the edits (and an optional
 * note) back to the skill as decisions. The gaps list hands off to screen 3 (ways to close them with expert insights).
 */
export function ProposalWorkspace({ projectId, initial, autoStart = false }: { projectId: string; initial: ProposalState | null; autoStart?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<ProposalState | null>(initial);
  const [draft, setDraft] = useState<Proposal | null>(initial?.current ?? null);
  const [checks, setChecks] = useState<CheckResult | null>(initial?.checks ?? null);
  const [save, setSave] = useState<SaveState>("saved");
  const [running, setRunning] = useState<null | "build" | "rework" | "answers">(null);
  const [progress, setProgress] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [view, setView] = useState<"doc" | "slides">("doc");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Proposal | null>(draft);
  const saveError = useRef("");
  const abort = useRef<AbortController | null>(null);

  const edits = useMemo(() => (state && draft ? userEdits(state.model_version, draft) : []), [state, draft]);
  const edited = useMemo(() => new Set(edits.map((e) => e.path)), [edits]);

  const persist = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const body = latest.current;
    if (!body) return true;
    setSave("saving");
    try {
      const res = await fetch(`/api/projects/${projectId}/proposal`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ proposal: body }),
      });
      if (!res.ok) {
        const info = (await res.json().catch(() => ({}))) as { error?: string; issues?: { path?: (string | number)[]; message?: string }[] };
        const first = info.issues?.[0];
        saveError.current = [info.error, first ? `${(first.path ?? []).join(".")}: ${first.message}` : ""].filter(Boolean).join(" ") || `status ${res.status}`;
        throw new Error(saveError.current);
      }
      saveError.current = "";
      const data = (await res.json()) as { checks: CheckResult };
      setChecks(data.checks);
      if (latest.current === body) setSave("saved");
      return true;
    } catch {
      setSave("error");
      return false;
    }
  }, [projectId]);

  const update = useCallback(
    (path: Path, value: unknown) => {
      if (!latest.current) return;
      const next = setIn(latest.current, path, value);
      latest.current = next;
      setDraft(next as typeof latest.current);
      setSave("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void persist(), 900);
    },
    [persist],
  );

  // Coming straight from a confirmed brief: start drafting without another click (once).
  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !started.current && !initial) {
      started.current = true;
      router.replace(`/projects/${projectId}`, { scroll: false });
      void run("build");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // Flush unsaved edits if the user leaves.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === "unsaved" || save === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  async function run(mode: "build" | "rework" | "answers") {
    if (mode !== "build" && !(await persist())) {
      setError(mode === "answers" ? "Your answers couldn't be saved, so the update didn't start. Try again." : "Your edits couldn't be saved, so the rework didn't start. Try again.");
      return;
    }
    setRunning(mode);
    setProgress([]);
    setError(null);
    abort.current = new AbortController();
    try {
      const res = await fetch(`/api/projects/${projectId}/proposal`, {
        method: "POST",
        headers: { "content-type": "application/json", ...keyHeaders() },
        body: JSON.stringify({ mode, instructions: mode === "rework" ? note : undefined }),
        signal: abort.current.signal,
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Request failed");
      let finished = false;
      for await (const ev of readEvents<RunEvent>(res)) {
        if (ev.type === "progress") setProgress((p) => [...p, ev.label]);
        if (ev.type === "error") {
          finished = true;
          setError(ev.message);
        }
        if (ev.type === "saved") {
          finished = true;
          const fresh = await fetch(`/api/projects/${projectId}/proposal`).then((r) => r.json() as Promise<{ proposal: ProposalState }>);
          setState(fresh.proposal);
          setDraft(fresh.proposal.current);
          latest.current = fresh.proposal.current;
          setChecks(fresh.proposal.checks);
          setSave("saved");
          setNote("");
          router.refresh();
        }
      }
      if (!finished && !abort.current?.signal.aborted) setError("The run ended before a new draft was ready. Your edits are kept; try again.");
    } catch (err) {
      if (!abort.current?.signal.aborted) setError((err as Error).message);
    } finally {
      setRunning(null);
    }
  }

  function revert() {
    if (!state || !window.confirm(`Discard your ${edits.length} edit${edits.length === 1 ? "" : "s"} and go back to Arches' draft?`)) return;
    latest.current = state.model_version;
    setDraft(state.model_version);
    setSave("unsaved");
    void persist();
  }

  if (!state || !draft) {
    return (
      <div className="pstart">
        <h2 className="section-title">Draft your proposal</h2>
        <p className="pstart-copy">
          Arches drafts your proposal to your client from this brief: market background, your client's challenge, key questions, hypotheses,
          approach and a sample team and fee. It&apos;s your document: every part stays editable, and you can send your edits back for a
          rework. Arches also lists the gaps your client is likely to push on, so you can close them with expert insights before you send.
        </p>
        <button className="btn btn-accent" disabled={running !== null} onClick={() => void run("build")}>
          {running ? "Drafting your proposal…" : "Draft my proposal"}
        </button>
        <RunLog running={running} progress={progress} error={error} onStop={() => abort.current?.abort()} />
      </div>
    );
  }

  const locked = running !== null;
  const last = state.history.at(-1);

  return (
    <ProposalCtx.Provider value={{ projectId, flush: persist, lastError: () => saveError.current }}>
    <Ed.Provider value={{ draft, update, edited, locked }}>
      <div className={`pwork${draft.consultant_questions.items.length && !draft.consultant_questions.applied ? " has-asks" : ""}`}>
        <div className="pleft">
        <AsksChat running={running === "answers"} onApply={() => void run("answers")} />
        <nav className="poutline" aria-label="Proposal sections">
          <a href="#sec-summary" className="poutline-item">
            <span>Executive summary</span>
          </a>
          {SECTION_ORDER.map(([k, label]) => {
            const n = edits.filter((e) => e.path === k || e.path.startsWith(`${k}.`)).length;
            return (
              <a key={k} href={`#sec-${k}`} className="poutline-item">
                <span>{label}</span>
                <span className="poutline-tags">
                  {n > 0 && <span className="edit-count" title={`${n} edits`}>{n}</span>}
                  <span className={tagClass(draft[k].tag)}>{draft[k].tag}</span>
                </span>
              </a>
            );
          })}
          <a href="#sec-gaps" className="poutline-item">
            <span>Gaps to close</span>
            <span className="poutline-tags">
              <span className="stag stag-gap">{draft.gaps.length} open</span>
            </span>
          </a>
        </nav>
        </div>

        <div className="pdoc">
          <div className="view-tabs" role="tablist" aria-label="View">
            <button role="tab" aria-selected={view === "doc"} className={view === "doc" ? "is-on" : ""} onClick={() => setView("doc")}>Document</button>
            <button role="tab" aria-selected={view === "slides"} className={view === "slides" ? "is-on" : ""} onClick={() => setView("slides")}>Slides</button>
          </div>
          <p className="meta">
            Drafted by Arches {new Date(state.generated_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            {last?.kind === "reworked" ? ` · reworked from ${last.edits} edits` : last?.kind === "answered" ? " · updated with your answers" : ""} · Click any text, cell or tag to edit it
          </p>
          <TitleField value={draft.title} disabled={locked} onChange={(v) => update(["title"], v)} />
          {checks && !checks.ok && (
            <div className="checks" role="status">
              <strong>Check before sending</strong>
              <ul>{checks.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          {view === "slides" ? (
            <SlidesView proposal={draft} />
          ) : (
            <div className={locked ? "is-locked" : ""}>
              <ExecutiveSummary />
              <ProposalSections />
              <GapsList />
            </div>
          )}
        </div>

        <aside className="prework">
          <div className="prework-status">
            <strong>{edits.length ? `${edits.length} edit${edits.length === 1 ? "" : "s"}` : "No edits yet"}</strong>
            <span className={`save save-${save}`}>
              {{ saved: "Saved", unsaved: "Unsaved", saving: "Saving…", error: "Not saved" }[save]}
            </span>
          </div>
          <p className="small muted">
            Edit anything on the page. When you rework, Arches keeps your edits as decisions and updates everything they affect: questions,
            hypotheses, workplan, fees and the gaps.
          </p>
          <label className="sub-title" htmlFor="rework-note">Rework with a note (optional)</label>
          <div className="suggest">
            {draft.rework_suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                className="chip"
                disabled={running !== null}
                onClick={() => setNote((n) => (n.includes(sug) ? n : n.trim() ? `${n.trim()}\n${sug}` : sug))}
              >
                + {sug}
              </button>
            ))}
          </div>

          <textarea
            id="rework-note"
            className="note-box"
            value={note}
            disabled={locked}
            placeholder="e.g. My client cares most about footwear; drop the survey; make the workplan 6 weeks."
            onChange={(e) => setNote(e.target.value)}
          />
          <button className="btn" disabled={locked || (!edits.length && !note.trim())} onClick={() => void run("rework")}>
            {running === "rework" ? "Reworking…" : "Rework with my edits"}
          </button>
          {edits.length > 0 && !locked && (
            <button className="link-button" onClick={revert}>
              Discard my edits
            </button>
          )}
          <RunLog running={running} progress={progress} error={error} onStop={() => abort.current?.abort()} />
          <ExportPanel projectId={projectId} flush={persist} />
          <div className="nextstep">
            <p className="sub-title">Next step</p>
            <p className="small">
              {draft.gaps.length
                ? `${draft.gaps.length} gap${draft.gaps.length === 1 ? "" : "s"} left. Expert insights (an AI interview, a B2B survey or an expert call) can close them before you send.`
                : "No open gaps listed."}
            </p>
            <a
              className={`btn btn-accent next-link ${draft.gaps.length && !locked && save === "saved" ? "" : "is-disabled"}`}
              href={`/projects/${projectId}/experts`}
              aria-disabled={!draft.gaps.length || locked || save !== "saved"}
            >
              Close the gaps →
            </a>
          </div>
          {edits.length > 0 && (
            <details className="edit-list">
              <summary>What you changed</summary>
              <ul>
                {edits.slice(0, 40).map((e) => (
                  <li key={e.path}>
                    <code>{e.path}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>
      </div>
    </Ed.Provider>
    </ProposalCtx.Provider>
  );
}

export function RunLog({ running, progress, error, onStop }: { running: string | null; progress: string[]; error: string | null; onStop: () => void }) {
  if (!running && !error) return null;
  return (
    <div className="runlog">
      {running && (
        <>
          <ul className="lookups">
            {progress.slice(-8).map((p, i) => (
              <li key={i}>{p}</li>
            ))}
            <li className="pending">Working…</li>
          </ul>
          <button className="link-button" onClick={onStop}>
            Stop
          </button>
        </>
      )}
      {error && <p className="note">{error}</p>}
    </div>
  );
}

/** The proposal title: wraps onto as many lines as it needs. */
function TitleField({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutosize(ref, value);
  return (
    <textarea
      ref={ref}
      className="ed ptitle"
      aria-label="Proposal title"
      value={value}
      rows={1}
      disabled={disabled}
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
    />
  );
}
