"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { diffLeaves, setIn, type Path } from "@/lib/edits";
import type { CheckResult } from "@/lib/proposal-checks";
import { type ExpertCallsPlan, SegmentRole } from "@/lib/schemas/expert-calls";
import type { CallRequest, PublicExpertCalls } from "@/lib/store/projects";
import { readEvents } from "@/lib/stream-events";
import { Ed, Num, RemoveBtn, RowTable, Text, TextList } from "../proposal/fields";
import { RunLog } from "../proposal/ProposalWorkspace";

type Gap = { gap: string; why_it_matters: string; who_could_answer: string };
type RunEvent = { type: "progress"; label: string } | { type: "saved"; checks: CheckResult } | { type: "error"; message: string };

/**
 * Screen 3. Arches proposes expert calls to the consultant to close the gaps in their proposal:
 * segments by vantage point, the 5-10 best Crustdata profiles, and a call plan to request.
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
  const [request, setRequest] = useState<CallRequest | undefined>(initial?.request);
  const [selected, setSelected] = useState<Set<string>>(new Set(initial?.current.experts.map((e) => e.ref) ?? []));
  const [save, setSave] = useState<"saved" | "unsaved" | "saving" | "error">("saved");
  const [running, setRunning] = useState<null | "build" | "rework">(null);
  const [progress, setProgress] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [requestNote, setRequestNote] = useState("");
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
      setDraft((d) => {
        if (!d) return d;
        const next = setIn(d, path, value);
        latest.current = next;
        return next;
      });
      setSave("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void persist(), 900);
    },
    [persist],
  );

  async function run(mode: "build" | "rework") {
    if (mode === "rework" && !(await persist())) return setError("Your edits couldn't be saved, so the search didn't start.");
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
          setSelected(new Set(fresh.expert_calls.current.experts.map((e) => e.ref)));
          setRequest(fresh.expert_calls.request);
          setSave("saved");
          setNote("");
          router.refresh();
        }
      }
      if (!finished && !abort.current?.signal.aborted) setError("The search ended before a new plan was ready. Try again.");
    } catch (err) {
      if (!abort.current?.signal.aborted) setError((err as Error).message);
    } finally {
      setRunning(null);
    }
  }

  async function requestCalls() {
    if (!draft || !(await persist())) return;
    setError(null);
    const res = await fetch(`/api/projects/${projectId}/experts/request`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refs: [...selected], minutes_per_call: draft.call_plan.minutes_per_call, note: requestNote }),
    });
    const data = (await res.json()) as { request?: CallRequest; error?: string };
    if (!res.ok || !data.request) return setError(data.error ?? "The request couldn't be sent.");
    setRequest(data.request);
    router.refresh();
  }

  const toggle = (ref: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(ref)) n.delete(ref);
      else n.add(ref);
      return n;
    });

  if (!state || !draft) {
    return (
      <div className="pstart">
        <p className="eyebrow">Expert calls</p>
        <p className="pstart-copy">
          Your proposal has {gaps.length} open gap{gaps.length === 1 ? "" : "s"}. Arches looks at who would know the answers (customers, buyers,
          makers and others along the value chain), searches its expert pool and proposes the 5 to 10 people best placed to close them.
        </p>
        {!crustdataReady && <p className="note">Expert search isn&apos;t connected here yet (CRUSTDATA_API_KEY). Arches will still plan the segments.</p>}
        <GapRef gaps={gaps} />
        <button className="primary" disabled={running !== null || !gaps.length} onClick={() => void run("build")}>
          {running ? "Finding experts…" : "Find experts for these gaps"}
        </button>
        <RunLog running={running} progress={progress} error={error} onStop={() => abort.current?.abort()} />
      </div>
    );
  }

  const locked = running !== null || Boolean(request);
  const chosen = draft.experts.filter((e) => selected.has(e.ref));

  return (
    <Ed.Provider value={{ draft, update, edited, locked }}>
      <div className="xwork">
        <div className="pdoc">
          <p className="eyebrow">Proposed expert calls · from Arches</p>
          <Text p={["headline"]} className="xheadline" single />
          <Text p={["pitch"]} className="xpitch" />
          {checks && !checks.ok && (
            <div className="checks" role="status">
              <strong>Check before requesting</strong>
              <ul>{checks.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}

          <div className={running ? "is-locked" : ""}>
            <p className="eyebrow">Recommended experts ({draft.experts.length})</p>
            {!draft.experts.length && <p className="note">No profiles yet. {crustdataReady ? "Try a rework with a note." : "Connect Crustdata to search."}</p>}
            <div className="xcards">
              {draft.experts.map((e, i) => (
                <article key={e.ref} className={`xcard ${selected.has(e.ref) ? "is-selected" : ""}`}>
                  <header className="xcard-head">
                    <label className="xpick">
                      <input type="checkbox" checked={selected.has(e.ref)} disabled={locked} onChange={() => toggle(e.ref)} />
                      <span className="xtitle">{e.title || "Untitled role"}</span>
                    </label>
                    {!locked && <RemoveBtn onClick={() => update(["experts"], draft.experts.filter((_, j) => j !== i))} label="Remove expert" />}
                  </header>
                  <p className="xfacts">
                    {e.company} · {e.location}
                    {e.tenure ? ` · ${e.tenure}` : ""}
                  </p>
                  <div className="xtags">
                    <span className="stag stag-public-arches">{e.segment}</span>
                    {e.fit && <span className={`stag fit-${e.fit}`}>{e.fit} fit</span>}
                    {e.gap_ids.map((g) => (
                      <span key={g} className="stag stag-gap" title={gaps[g - 1]?.gap}>Gap {g}</span>
                    ))}
                  </div>
                  <Text p={["experts", i, "why_relevant"]} className="xwhy" />
                  <p className="eyebrow">Would answer</p>
                  <TextList p={["experts", i, "questions"]} addLabel="Add question" />
                  <p className="xref">Profile {e.ref}</p>
                </article>
              ))}
            </div>

            <p className="eyebrow">Who we looked for</p>
            <RowTable
              p={["segments"]}
              cols={[
                { key: "name", label: "Segment", kind: "text", width: "190px" },
                { key: "role", label: "Vantage point", kind: "select", options: SegmentRole.options, width: "120px" },
                { key: "why", label: "Why", kind: "text" },
                { key: "search_query", label: "Search", kind: "text" },
                { key: "matches_found", label: "Matches", kind: "num", width: "90px" },
              ]}
              blank={{ name: "", role: "customer", why: "", search_query: "", matches_found: 0, gap_ids: [] }}
              addLabel="Add segment"
            />
            {draft.uncovered_gaps.length > 0 || !locked ? (
              <div className="confirm-box">
                <p className="eyebrow">Not covered yet: Arches would recruit for these</p>
                <TextList p={["uncovered_gaps"]} />
              </div>
            ) : null}
            <GapRef gaps={gaps} />
          </div>
        </div>

        <aside className="prework">
          {request ? (
            <div className="requested">
              <p className="eyebrow">Calls requested</p>
              <p>
                <strong>{request.refs.length} call{request.refs.length === 1 ? "" : "s"}</strong>, {request.minutes_per_call} minutes each. Arches will
                confirm each expert&apos;s availability and send you times to book.
              </p>
              <p className="small muted">Requested {new Date(request.at).toLocaleString("en-US")}</p>
              <Link href={`/projects/${projectId}`} className="link-button">Back to your proposal</Link>
            </div>
          ) : (
            <>
              <p className="eyebrow">Your call plan</p>
              <div className="plan-grid">
                <span>Recommended calls</span> <Num p={["call_plan", "recommended_calls"]} />
                <span>Minutes per call</span> <Num p={["call_plan", "minutes_per_call"]} />
              </div>
              <Text p={["call_plan", "timing"]} className="small" />
              <label className="eyebrow" htmlFor="req-note">Note to Arches (optional)</label>
              <textarea id="req-note" className="note-box" value={requestNote} onChange={(e) => setRequestNote(e.target.value)} placeholder="e.g. Prefer calls in English, before Thursday." />
              <button className="primary" disabled={!chosen.length || running !== null} onClick={() => void requestCalls()}>
                Request {chosen.length} call{chosen.length === 1 ? "" : "s"}
              </button>
              <p className="small muted">Nothing is booked yet: Arches checks availability and comes back to you with times.</p>

              <div className="nextstep">
                <div className="prework-status">
                  <strong>{edits.length ? `${edits.length} edit${edits.length === 1 ? "" : "s"}` : "No edits yet"}</strong>
                  <span className={`save save-${save}`}>{{ saved: "Saved", unsaved: "Unsaved", saving: "Saving…", error: "Not saved" }[save]}</span>
                </div>
                <label className="eyebrow" htmlFor="rework-note">Not quite right?</label>
          <div className="suggest">
            {draft.refine_suggestions.map((sug) => (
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
                  disabled={running !== null}
                  placeholder="e.g. More buyers, fewer makers; only people in Ho Chi Minh City; add someone from a distributor."
                  onChange={(e) => setNote(e.target.value)}
                />
                <button className="primary ghost" disabled={running !== null || (!edits.length && !note.trim())} onClick={() => void run("rework")}>
                  {running === "rework" ? "Searching again…" : "Search again with my changes"}
                </button>
              </div>
            </>
          )}
          <RunLog running={running} progress={progress} error={error} onStop={() => abort.current?.abort()} />
        </aside>
      </div>
    </Ed.Provider>
  );
}

function GapRef({ gaps }: { gaps: Gap[] }) {
  return (
    <details className="gapref" open={false}>
      <summary className="eyebrow">Gaps in your proposal ({gaps.length})</summary>
      <ol>
        {gaps.map((g, i) => (
          <li key={i}>
            <strong>{g.gap}</strong> <span className="muted">{g.why_it_matters}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
