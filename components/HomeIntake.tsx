"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { IntakeEvent } from "@/lib/agent/intake-agent";
import { MAX_QUESTIONS, type IntakeResponse, type Stage } from "@/lib/schemas/intake";
import { readEvents } from "@/lib/stream-events";

type Item =
  | { kind: "msg"; role: "user" | "arches"; text: string }
  | { kind: "lookups"; labels: string[]; done: boolean };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/**
 * Home screen: a consultant describes their client's request, then the
 * client-request-intake skill asks up to 5 follow-ups (searching the web to make
 * them precise), plays back a summary to confirm, and the brief is saved as a project.
 */
export function HomeIntake() {
  const router = useRouter();
  const [hello, setHello] = useState("");
  const [draft, setDraft] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [openAnswers, setOpenAnswers] = useState<Record<number, string>>({});
  const [items, setItems] = useState<Item[]>([]);
  const [turn, setTurn] = useState<IntakeResponse | null>(null);
  const [stage, setStage] = useState<Stage>("asking");
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastMsg = useRef<HTMLDivElement | null>(null);

  useEffect(() => setHello(greeting()), []);

  // When a new question or playback arrives, bring it to the top of the window so the whole
  // question and every option are in view (the text box is pinned to the bottom and used to cover them).
  useEffect(() => {
    if (busy || !turn) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastMsg.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [turn, busy]);

  const toggle = (o: string) => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
  const typed = draft.trim();

  /** Sends what the consultant picked plus anything typed. Nothing is sent by clicking an option alone. */
  function submitAnswer() {
    const text = [...picked, typed].filter(Boolean).join("; ");
    if (text) send(text);
  }

  /** Playback step: picked corrections, typed text and answered open points go in one message. */
  function submitConfirmation() {
    const fixes = [...picked, typed].filter(Boolean);
    const answered = (turn?.open_points ?? [])
      .map((op, i) => (openAnswers[i] && openAnswers[i] !== "skip" ? `${op.point} ${openAnswers[i]}` : null))
      .filter(Boolean);
    const parts = [fixes.length ? `Correction: ${fixes.join("; ")}.` : "Yes, that's right."];
    if (answered.length) parts.push(`Answers to the open points: ${answered.join("; ")}`);
    send(parts.join(" "));
  }

  const transcript = (list: Item[]) =>
    list.flatMap((i) => (i.kind === "msg" ? [{ role: i.role, text: i.text }] : []));

  async function send(text: string, opts: { forceSummary?: boolean } = {}) {
    if (busy) return;
    const before = items;
    const withUser: Item[] = text ? [...items, { kind: "msg", role: "user", text }] : items;
    if (!transcript(withUser).length) return;
    const lookups: string[] = [];
    setItems([...withUser, { kind: "lookups", labels: [], done: false }]);
    setDraft("");
    setPicked([]);
    setOpenAnswers({});
    setBusy(true);
    setError(null);
    const showLookups = (done: boolean) =>
      setItems((cur) => cur.map((it, i) => (i === cur.length - 1 && it.kind === "lookups" ? { ...it, labels: [...lookups], done } : it)));

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: transcript(withUser), stage: stage === "done" ? "asking" : stage, questionsAsked: asked, forceSummary: !!opts.forceSummary }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Request failed (${res.status})`);

      let got: IntakeResponse | null = null;
      for await (const ev of readEvents<IntakeEvent>(res)) {
        if (ev.type === "progress") {
          lookups.push(ev.label);
          showLookups(false);
        } else if (ev.type === "turn") {
          got = ev.turn;
        } else {
          throw new Error(ev.message);
        }
      }
      if (!got) throw new Error("No reply from Arches. Please try again.");

      const t = got;
      const lines = [t.reply];
      if (t.stage === "asking" && t.next_question) lines.push(`${t.questions_asked}/${MAX_QUESTIONS} · ${t.next_question.text}`);
      if (t.stage === "confirming" && t.summary) lines.push(`Here's my understanding:\n${t.summary}\n\nIs this right? Correct anything that's off.`);
      setItems((cur) => [
        ...cur.filter((it) => !(it.kind === "lookups" && it.labels.length === 0)).map((it) => (it.kind === "lookups" ? { ...it, done: true } : it)),
        { kind: "msg", role: "arches", text: lines.filter(Boolean).join("\n\n") },
      ]);
      setTurn(t);
      setStage(t.stage);
      setAsked(t.questions_asked);
      // Brief confirmed: go straight to drafting the proposal (no brief playback in the chat).
      if (t.stage === "done" && t.project_id) router.push(`/projects/${t.project_id}?draft=1`);
    } catch (err) {
      setError((err as Error).message);
      setItems(before); // let the consultant retry the same message
      setDraft(text);
    } finally {
      setBusy(false);
    }
  }

  const lastArchesIndex = items.reduce((acc, it, i) => (it.kind === "msg" && it.role === "arches" ? i : acc), -1);

  if (!items.length) {
    return (
      <div className="home">
        <p className="eyebrow">{hello}</p>
        <h1 className="home-title">What is your client asking for?</h1>
        <p className="home-sub">
          Tell us what your client needs, even in one sentence. Arches asks a few questions, drafts your proposal, then shows which
          expert insights would close its gaps before you send it.
        </p>
        <form className="home-box" onSubmit={(e) => { e.preventDefault(); send(draft.trim()); }}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Describe your client's request: what they need to decide, and for which market. Arches drafts your proposal from it."
            aria-label="Your client's request"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (draft.trim()) send(draft.trim()); } }}
          />
          <div className="home-actions">
            <span className="muted small">Enter to start · Shift + Enter for a new line</span>
            <span className="spacer" />
            <button type="submit" className="btn btn-accent" disabled={busy || !draft.trim()}>
              {busy ? "Reading…" : "Start"}
            </button>
          </div>
        </form>
        {error && <p className="note">{error}</p>}
      </div>
    );
  }

  return (
    <div className="intake">
      <header className="intake-header">
        <p className="breadcrumb">New proposal · step 1 of 3: your client&apos;s brief</p>
        <h1 className="page-title">{turn?.project_title ?? "Understanding your client's request"}</h1>
        <p className="meta">
          {busy ? "Arches is working" : stage === "confirming" ? "Confirming the brief" : stage === "done" ? "Brief confirmed" : `Question ${Math.max(asked, 1)} of up to ${MAX_QUESTIONS}`}
        </p>
      </header>

      <div className="intake-log">
        {items.map((it, i) =>
          it.kind === "lookups" ? (
            it.labels.length ? (
              <ul key={i} className="lookups">
                {it.labels.map((l, j) => (
                  <li key={j} className={it.done || j < it.labels.length - 1 ? "done" : "active"}>{l}</li>
                ))}
              </ul>
            ) : null
          ) : (
            <div key={i} className={`msg ${it.role}`} ref={it.role === "arches" && i === lastArchesIndex ? lastMsg : undefined}>
              <span className="who">{it.role === "user" ? "You" : "ARCHES"}</span>
              <p style={{ whiteSpace: "pre-line" }}>{it.text}</p>
            </div>
          ),
        )}

        {!busy && stage === "asking" && turn?.next_question?.options.length ? (
          <div className="choices" role="group" aria-label={turn.next_question.text}>
            <p className="choices-hint">Pick any that apply, or type your own below. Nothing is sent until you press Continue.</p>
            <div className="options">
              {turn.next_question.options.map((o) => (
                <button key={o} type="button" className={`chip choice ${picked.includes(o) ? "is-picked" : ""}`} aria-pressed={picked.includes(o)} onClick={() => toggle(o)}>
                  {o}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-accent" disabled={!picked.length && !typed} onClick={submitAnswer}>
              Continue{picked.length > 1 ? ` with ${picked.length} answers` : ""}
            </button>
          </div>
        ) : null}
        {!busy && stage === "asking" && turn?.next_question && !turn.next_question.options.length ? (
          <div className="choices">
            <p className="choices-hint">Type your answer below, or skip this one.</p>
            <button type="button" className="chip choice skip" onClick={() => send("Skip this one, I'd rather not say.")}>Skip this question</button>
          </div>
        ) : null}
        {!busy && stage === "confirming" ? (
          <div className="choices confirm-step">
            {(turn?.open_points ?? []).length > 0 && (
              <div className="open-points">
                <p className="choices-hint">A few things are still open. Answer what you know; skip the rest.</p>
                {(turn?.open_points ?? []).map((op, i) => (
                  <div key={op.point} className="open-point">
                    <p className="open-point-q">{op.point}</p>
                    <div className="options">
                      {op.options.map((o) => (
                        <button
                          key={o}
                          type="button"
                          className={`chip choice ${openAnswers[i] === o ? "is-picked" : ""}`}
                          aria-pressed={openAnswers[i] === o}
                          onClick={() => setOpenAnswers((a) => ({ ...a, [i]: a[i] === o ? "" : o }))}
                        >
                          {o}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`chip choice skip ${openAnswers[i] === "skip" ? "is-picked" : ""}`}
                        aria-pressed={openAnswers[i] === "skip"}
                        onClick={() => setOpenAnswers((a) => ({ ...a, [i]: a[i] === "skip" ? "" : "skip" }))}
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {(turn?.correction_options ?? []).length > 0 && (
              <div className="open-point">
                <p className="choices-hint">Anything off? Pick what to correct, or type it below.</p>
                <div className="options">
                  {(turn?.correction_options ?? []).map((c) => (
                    <button key={c} type="button" className={`chip choice ${picked.includes(c) ? "is-picked" : ""}`} aria-pressed={picked.includes(c)} onClick={() => toggle(c)}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button type="button" className="btn btn-accent" onClick={submitConfirmation}>
              {picked.length || typed ? "Apply my corrections and draft my proposal" : "Looks right, draft my proposal"}
            </button>
          </div>
        ) : null}
        {busy && <p className="meta">Arches is thinking…</p>}
        {error && <p className="note">{error}</p>}

        {stage === "done" ? <p className="meta">Brief confirmed. Opening your proposal…</p> : null}
      </div>

      {stage !== "done" ? (
        <div className="intake-composer">
          <form onSubmit={(e) => { e.preventDefault(); if (stage === "confirming") submitConfirmation(); else submitAnswer(); }}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={stage === "confirming" ? "Or type a correction" : "Add your own answer (optional)"}
              disabled={busy}
            />
          </form>
          {stage === "asking" && turn ? (
            <button type="button" className="link-button" onClick={() => send("", { forceSummary: true })} disabled={busy}>
              That's all I have, summarize
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
