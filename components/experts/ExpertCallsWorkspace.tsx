"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { diffLeaves, setIn, type Path } from "@/lib/edits";
import { gapPriority, PRIORITY_LABEL } from "@/lib/gap-priority";
import { leadTimeText, OFFERINGS } from "@/lib/offerings";
import type { CheckResult } from "@/lib/proposal-checks";
import { type ExpertCallsPlan, type GapChoice, Method } from "@/lib/schemas/expert-calls";
import type { PublicExpertCalls } from "@/lib/store/projects";
import { readEvents } from "@/lib/stream-events";
import { Ed, RemoveBtn, Text, TextList } from "../proposal/fields";
import { RunLog } from "../proposal/ProposalWorkspace";

type Gap = { gap: string; why_it_matters: string; who_could_answer: string; relevance: "High" | "Med" | "Low"; online_data: "none" | "thin" | "some" };
type Check = { verdict: "still_open" | "partly_answered" | "answered_online"; findings: string; sources: { title: string; url: string }[]; online_data: "none" | "thin" | "some" } | null;
const VERDICT = { still_open: "Still open", partly_answered: "Partly answered online", answered_online: "Answered online" } as const;
type RunEvent = { type: "progress"; label: string } | { type: "saved"; checks: CheckResult } | { type: "error"; message: string };

/**
 * Screen 3: "How do you want to close this gap?" For each gap in the consultant's proposal,
 * Arches recommends a method (AI interview, B2B survey, expert call), drafts the questions from
 * the hypotheses and says who it will ask, backed by Crustdata. The consultant edits, then adds
 * it to their workplan or sends it to the client portal.
 */
export function ExpertCallsWorkspace({
  projectId,
  gaps,
  initial,
  crustdataReady,
}: {
  projectId: string;
  gaps: Gap[];
  initial: PublicExpertCalls | null;
  crustdataReady: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [draft, setDraft] = useState<ExpertCallsPlan | null>(initial?.current ?? null);
  const [checks, setChecks] = useState<CheckResult | null>(initial?.checks ?? null);
  const [choices, setChoices] = useState<Record<string, GapChoice>>(initial?.choices ?? {});
  const [active, setActive] = useState(0);
  const [methods, setMethods] = useState<Record<number, Method>>({});
  const [picks, setPicks] = useState<Record<number, string[]>>({});
  const [save, setSave] = useState<"saved" | "unsaved" | "saving" | "error">("saved");
  const [running, setRunning] = useState<null | "build" | "rework">(null);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);
  const abort = useRef<AbortController | null>(null);

  const edits = useMemo(() => (state && draft ? diffLeaves(state.model_version, draft) : []), [state, draft]);
  const edited = useMemo(() => new Set(edits.map((e) => e.path)), [edits]);

  const persist = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const plan = latest.current;
    if (!plan) return true;
    setSave("saving");
    try {
      const res = await fetch(`/api/projects/${projectId}/experts`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) throw new Error();
      setChecks(((await res.json()) as { checks: CheckResult }).checks);
      if (latest.current === plan) setSave("saved");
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

  async function run(mode: "build" | "rework") {
    if (mode === "rework" && !(await persist())) return setError("Your edits couldn't be saved, so planning didn't start.");
    setRunning(mode);
    setProgress([]);
    setError(null);
    abort.current = new AbortController();
    try {
      const res = await fetch(`/api/projects/${projectId}/experts`, {
        method: "POST",
        headers: { "content-type": "application/json" },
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
          const fresh = (await fetch(`/api/projects/${projectId}/experts`).then((r) => r.json())) as { expert_calls: PublicExpertCalls };
          setState(fresh.expert_calls);
          setDraft(fresh.expert_calls.current);
          latest.current = fresh.expert_calls.current;
          setChecks(fresh.expert_calls.checks);
          setChoices(fresh.expert_calls.choices);
          setMethods({});
          setPicks({});
          setSave("saved");
          setNote("");
          router.refresh();
        }
      }
      if (!finished && !abort.current?.signal.aborted) setError("Planning ended before a new plan was ready. Try again.");
    } catch (err) {
      if (!abort.current?.signal.aborted) setError((err as Error).message);
    } finally {
      setRunning(null);
    }
  }

  async function decide(gapId: number, method: Method, action: "workplan" | "send", refs: string[]) {
    if (!(await persist())) return setError("Your edits couldn't be saved. Try again.");
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/experts/request`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ gap_id: gapId, method, action, refs: method === "expert_call" ? refs : [] }),
      });
      const data = (await res.json()) as { choice?: GapChoice; error?: string };
      if (!res.ok || !data.choice) throw new Error(data.error ?? "That didn't go through.");
      setChoices((c) => ({ ...c, [String(gapId)]: data.choice! }));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  // Empty state: the plan hasn't been made yet.
  if (!state || !draft) {
    return (
      <div className="cg">
        <h1 className="page-title">Close the gaps in your proposal</h1>
        <p className="lede">
          Your proposal has {gaps.length} open gap{gaps.length === 1 ? "" : "s"}, ranked by how much your client&apos;s decision depends on them and how little data
          exists online. Arches first checks each gap again online, then recommends the expert insight that closes it best (an AI interview, a B2B
          survey or an expert call), drafts the questions from your hypotheses and finds who to ask. You review everything before it&apos;s sent.
        </p>
        <ol className="cg-gaplist">
          {gaps.map((g, i) => (
            <li key={i}>
              <span className="cg-gaplist-gap">{g.gap}</span>
              <span className="muted">{g.why_it_matters}</span>
            </li>
          ))}
        </ol>
        {!crustdataReady && (
          <p className="hint">Expert search isn&apos;t connected (CRUSTDATA_API_KEY), so you&apos;ll get methods, questions and target profiles without named profiles.</p>
        )}
        <div>
          <button className="btn btn-accent" disabled={running !== null || !gaps.length} onClick={() => void run("build")}>
            {running ? "Planning…" : "Plan how to close these gaps"}
          </button>
        </div>
        <RunLog running={running} progress={progress} error={error} onStop={() => abort.current?.abort()} />
      </div>
    );
  }

  const locked = running !== null;
  const plans = draft.gap_plans;
  const idx = Math.min(active, Math.max(plans.length - 1, 0));
  const gp = plans[idx];
  const choice = gp ? choices[String(gp.gap_id)] : undefined;
  const method: Method = gp ? (methods[gp.gap_id] ?? choice?.method ?? gp.recommended_method) : "expert_call";
  const refs = gp ? (picks[gp.gap_id] ?? choice?.refs ?? gp.expert_refs) : [];
  const byRef = new Map(draft.experts.map((e) => [e.ref, e]));
  const decided = Object.keys(choices).length;
  const sentAsIs = choice?.status === "sent" && choice.method === method;
  const gapChecks: Check[] = (state.gap_checks ?? []) as Check[];
  const priorityOf = (gapId: number) => {
    const g = gaps[gapId - 1];
    const c = gapChecks[gapId - 1];
    if (!g) return 0;
    return c?.verdict === "answered_online" ? 0 : gapPriority({ relevance: g.relevance, online_data: c?.online_data ?? g.online_data });
  };
  const gpCheck = gp ? gapChecks[gp.gap_id - 1] : null;

  return (
    <Ed.Provider value={{ draft, update, edited, locked }}>
      <div className="cg">
        <header className="cg-head">
          <div className="cg-head-text">
            <h1 className="sr-only">Close the gaps</h1>
            <Text p={["headline"]} className="page-title-ed" single />
            <Text p={["pitch"]} className="lede-ed" />
          </div>
          <p className="cg-head-meta">
            {decided} of {plans.length} gaps decided
            <span className={`save save-${save}`}> · {{ saved: "Saved", unsaved: "Unsaved", saving: "Saving…", error: "Not saved" }[save]}</span>
          </p>
        </header>

        {checks && !checks.ok && (
          <div className="checks" role="status">
            <strong>Check before sending</strong>
            <ul>{checks.problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}

        <div className="cg-body">
          <nav className="cg-gaps" aria-label="Gaps">
            {plans
              .map((g, i) => ({ g, i }))
              .sort((a, b) => priorityOf(b.g.gap_id) - priorityOf(a.g.gap_id) || a.i - b.i)
              .map(({ g, i }) => {
              const c = choices[String(g.gap_id)];
              const pr = priorityOf(g.gap_id);
              return (
                <button key={g.gap_id} className={`cg-gap-item ${i === idx ? "is-active" : ""}`} onClick={() => setActive(i)} aria-current={i === idx}>
                  <span className="cg-gap-n">
                    Gap {g.gap_id} · <span className={`prio prio-${pr >= 6 ? "top" : pr >= 3 ? "med" : "low"}`}>{gapChecks[g.gap_id - 1]?.verdict === "answered_online" ? "Answered online" : PRIORITY_LABEL(pr)}</span>
                  </span>
                  <span className="cg-gap-label">{g.gap}</span>
                  <span className={`cg-gap-status ${c ? `st-${c.status}` : ""}`}>
                    {c ? (c.status === "sent" ? `Sent · ${OFFERINGS[c.method].label}` : `In workplan · ${OFFERINGS[c.method].label}`) : `Suggested: ${OFFERINGS[g.recommended_method].label}`}
                  </span>
                </button>
              );
            })}
          </nav>

          {gp && (
            <section className={`cg-panel panel-swap ${locked ? "is-locked" : ""}`} key={gp.gap_id} aria-labelledby="cg-q">
              <div className="cg-panel-top">
                <h2 id="cg-q" className="section-title">How do you want to close this gap?</h2>
                <p className="muted small">Pick a method. Questions and target profile are drafted from your hypotheses; you edit before anything is sent.</p>
                <Text p={["gap_plans", idx, "gap"]} className="cg-gap-text" single />
                {gpCheck && (
                  <div className={`recheck rc-${gpCheck.verdict}`}>
                    <span className="recheck-head">
                      Checked again online: <strong>{VERDICT[gpCheck.verdict]}</strong> · {gpCheck.online_data === "none" ? "no usable public data" : gpCheck.online_data === "thin" ? "thin public data" : "some public data"}
                    </span>
                    <span>{gpCheck.findings}</span>
                    {gpCheck.sources.length > 0 && (
                      <span className="recheck-src">
                        {gpCheck.sources.map((s) => (
                          <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
                        ))}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="cg-methods" role="radiogroup" aria-label="Method">
                {Method.options.map((m, mi) => {
                  const o = OFFERINGS[m];
                  const recommended = gp.recommended_method === m;
                  return (
                    <button
                      key={m}
                      role="radio"
                      aria-checked={method === m}
                      className={`cg-method reveal ${method === m ? "is-picked" : ""}`}
                      style={{ "--i": mi } as React.CSSProperties}
                      onClick={() => setMethods((x) => ({ ...x, [gp.gap_id]: m }))}
                      disabled={locked}
                    >
                      <span className="cg-method-head">
                        <span className="cg-method-name">{o.label}</span>
                        <span className={`cg-badge b-${o.badge.toLowerCase()}`}>{o.badge}</span>
                      </span>
                      <span className="cg-method-blurb">{o.blurb}</span>
                      <span className="cg-method-lead">{leadTimeText(m)}</span>
                      {recommended && <span className="cg-rec">Suggested for this gap: {gp.why_method}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="cg-detail">
                <div className="cg-questions">
                  <h3 className="sub-title">Draft questions</h3>
                  <TextList p={["gap_plans", idx, "questions"]} addLabel="Add question" />
                </div>
                <div className="cg-who">
                  <h3 className="sub-title">Who we will ask</h3>
                  <Text p={["gap_plans", idx, "target_profile"]} className="cg-profile" />
                  <div className="cg-matches">
                    {gp.matches_found > 0 ? (
                      <>
                        <span>
                          <strong>{gp.matches_found.toLocaleString("en-US")}</strong> matching profiles found
                          {method === "expert_call" && gp.expert_refs.length ? `; ${gp.expert_refs.length} hand-picked below` : ""}
                        </span>
                        <span className="cg-matches-src">Crustdata search · {gp.search_query}</span>
                      </>
                    ) : (
                      <span>{crustdataReady ? "No close matches yet. Arches will recruit to this profile." : "Arches will recruit to this profile. Expert search isn't connected here."}</span>
                    )}
                  </div>
                  {method === "expert_call" && gp.expert_refs.length > 0 && (
                    <ul className="cg-picks">
                      {gp.expert_refs.map((r) => {
                        const e = byRef.get(r);
                        if (!e) return null;
                        const on = refs.includes(r);
                        return (
                          <li key={r}>
                            <label>
                              <input
                                type="checkbox"
                                checked={on}
                                disabled={locked}
                                onChange={() => setPicks((x) => ({ ...x, [gp.gap_id]: on ? refs.filter((y) => y !== r) : [...refs, r] }))}
                              />
                              <span className="cg-pick-text">
                                <span className="cg-pick-title">{e.title}</span>
                                <span className="muted">
                                  {e.company} · {e.location} · {e.fit} fit
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              <footer className="cg-foot">
                <p className="cg-foot-text">
                  {choice
                    ? choice.status === "sent"
                      ? `Sent to the client portal as ${OFFERINGS[choice.method].label.toLowerCase()} on ${new Date(choice.at).toLocaleDateString("en-US")}. Arches confirms and launches it. `
                      : `In your workplan as ${OFFERINGS[choice.method].label.toLowerCase()}. `
                    : ""}
                  Results land back in <strong>{gp.lands_in}</strong> and update confidence.
                </p>
                <div className="cg-actions">
                  <button className="btn" disabled={sending || locked || choice?.status === "sent"} onClick={() => void decide(gp.gap_id, method, "workplan", refs)}>
                    Add to workplan only
                  </button>
                  <button
                    className="btn btn-accent"
                    disabled={sending || locked || sentAsIs || (method === "expert_call" && gp.expert_refs.length > 0 && !refs.length)}
                    onClick={() => void decide(gp.gap_id, method, "send", refs)}
                  >
                    {sentAsIs ? "Sent" : "Send to client portal"}
                  </button>
                </div>
              </footer>
              {error && <p className="note">{error}</p>}
              {idx < plans.length - 1 && choice && (
                <button className="link-button cg-next" onClick={() => setActive(idx + 1)}>
                  Next: gap {plans[idx + 1].gap_id} →
                </button>
              )}
            </section>
          )}
        </div>

        <section className="cg-lower">
          <details className="cg-all">
            <summary className="sub-title">All recommended experts ({draft.experts.length})</summary>
            {draft.experts.length ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Company</th>
                    <th>Location</th>
                    <th>Fit</th>
                    <th>Gaps</th>
                    <th>Why relevant</th>
                    <th aria-label="Remove" />
                  </tr>
                </thead>
                <tbody>
                  {draft.experts.map((e, i) => (
                    <tr key={e.ref}>
                      <td className="strong">{e.title}</td>
                      <td>{e.company}</td>
                      <td>{e.location}</td>
                      <td>{e.fit}</td>
                      <td>{e.gap_ids.join(", ")}</td>
                      <td className="wide"><Text p={["experts", i, "why_relevant"]} /></td>
                      <td>{!locked && <RemoveBtn onClick={() => update(["experts"], draft.experts.filter((_, j) => j !== i))} label="Remove expert" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted small">No profiles yet. {crustdataReady ? "Plan again with a note to widen the search." : "Connect Crustdata to search."}</p>
            )}
            {draft.uncovered_gaps.length > 0 && (
              <div className="cg-uncovered">
                <h4 className="sub-title">Not covered yet: Arches would recruit for these</h4>
                <TextList p={["uncovered_gaps"]} />
              </div>
            )}
          </details>

          <div className="cg-refine">
            <h3 className="sub-title">Not quite right?</h3>
            <div className="suggest">
              {draft.refine_suggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  className="chip"
                  disabled={locked}
                  onClick={() => setNote((n) => (n.includes(sug) ? n : n.trim() ? `${n.trim()}\n${sug}` : sug))}
                >
                  + {sug}
                </button>
              ))}
            </div>
            <textarea
              className="note-box"
              value={note}
              disabled={locked}
              aria-label="What to change"
              placeholder="Or say what to change: other profiles, another method, a different city…"
              onChange={(e) => setNote(e.target.value)}
            />
            <div>
              <button className="btn" disabled={locked || (!edits.length && !note.trim())} onClick={() => void run("rework")}>
                {running === "rework" ? "Planning again…" : "Plan again with my changes"}
              </button>
            </div>
            <RunLog running={running} progress={progress} error={null} onStop={() => abort.current?.abort()} />
          </div>
        </section>

        <p className="small">
          <Link href={`/projects/${projectId}`} className="link-button">← Back to your proposal</Link>
        </p>
      </div>
    </Ed.Provider>
  );
}
