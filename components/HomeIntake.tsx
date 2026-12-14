"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { IntakeEvent } from "@/lib/agent/intake-agent";
import { MAX_QUESTIONS, type IntakeResponse, type Stage } from "@/lib/schemas/intake";
import { readEvents } from "@/lib/stream-events";
import { IntakeBriefView } from "./IntakeBriefView";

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
  const [items, setItems] = useState<Item[]>([]);
  const [turn, setTurn] = useState<IntakeResponse | null>(null);
  const [stage, setStage] = useState<Stage>("asking");
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setHello(greeting()), []);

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
      if (t.stage === "done") router.refresh(); // new project appears in the sidebar
    } catch (err) {
      setError((err as Error).message);
      setItems(before); // let the consultant retry the same message
      setDraft(text);
    } finally {
      setBusy(false);
    }
  }

  if (!items.length) {
    return (
      <div className="home">
        <p className="eyebrow">{hello}</p>
        <h1 className="home-title">What is your client asking for?</h1>
        <p className="home-sub">
          Tell us what your client needs, even in one sentence. Arches asks a few questions, drafts your proposal, then shows which
          expert calls would close its gaps before you send it.
        </p>
        <form className="home-box" onSubmit={(e) => { e.preventDefault(); send(draft.trim()); }}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Describe your client's request: what they need to decide, and for which market. Arches drafts your proposal from it."
            aria-label="Your client's request"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(draft.trim()); }}
          />
          <div className="home-actions">
            <span className="tag tag-public_source">Proposal draft</span>
            <span className="tag tag-needs_expert_validation">Ways to close the gaps</span>
            <span className="spacer" />
            <button type="submit" className="primary" disabled={busy || draft.trim().length < 5}>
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
            <div key={i} className={`msg ${it.role}`}>
              <span className="who">{it.role === "user" ? "You" : "ARCHES"}</span>
              <p style={{ whiteSpace: "pre-line" }}>{it.text}</p>
            </div>
          ),
        )}

        {!busy && stage === "asking" && turn?.next_question?.options.length ? (
          <div className="choices">
            <p className="choices-hint">{turn.next_question.multi_select ? "Pick all that apply, or type your own below" : "Pick one, or type your own below"}</p>
            <div className="options">
              {turn.next_question.options.map((o) =>
                turn.next_question?.multi_select ? (
                  <button
                    key={o}
                    type="button"
                    className={`chip choice ${picked.includes(o) ? "is-picked" : ""}`}
                    aria-pressed={picked.includes(o)}
                    onClick={() => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]))}
                  >
                    {o}
                  </button>
                ) : (
                  <button key={o} type="button" className="chip choice" onClick={() => send(o)}>{o}</button>
                ),
              )}
            </div>
            {turn.next_question.multi_select ? (
              <button
                type="button"
                className="primary"
                disabled={!picked.length && !draft.trim()}
                onClick={() => send([...picked, draft.trim()].filter(Boolean).join("; "))}
              >
                Send{picked.length ? ` (${picked.length})` : ""}
              </button>
            ) : null}
          </div>
        ) : null}
        {!busy && stage === "confirming" ? (
          <div className="choices">
            <div className="options">
              <button type="button" className="primary" onClick={() => send("Yes, that's right.")}>Looks right</button>
              {(turn?.correction_options ?? []).map((c) => (
                <button key={c} type="button" className="chip choice" onClick={() => send(`Correction: ${c}`)}>{c}</button>
              ))}
            </div>
          </div>
        ) : null}
        {busy && <p className="meta">Arches is thinking…</p>}
        {error && <p className="note">{error}</p>}

        {stage === "done" && turn?.brief ? (
          <section className="intake-brief">
            <p className="eyebrow">Intake brief · confirmed</p>
            <IntakeBriefView brief={turn.brief} />
            <div className="ready">
              <p>Brief saved. Next, Arches drafts your proposal to your client.</p>
              {turn.project_id ? <Link href={`/projects/${turn.project_id}`} className="primary">Draft my proposal</Link> : null}
            </div>
          </section>
        ) : null}
      </div>

      {stage !== "done" ? (
        <div className="intake-composer">
          <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send(draft.trim()); }}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={stage === "confirming" ? "Or type a correction" : turn?.next_question?.multi_select ? "Add something else (optional)" : "Or type your own answer"}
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
