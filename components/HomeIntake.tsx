"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ITEM_KEYS, ITEM_LABELS, MAX_QUESTIONS, type IntakeResponse, type Stage } from "@/lib/schemas/intake";
import { IntakeBriefView } from "./IntakeBriefView";

type Msg = { role: "user" | "arches"; text: string };

const STATUS_TEXT = { stated: "From you", unconfirmed: "Unconfirmed", not_disclosed: "Not disclosed" } as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/**
 * Home screen: the client proposes a project in their own words, then the
 * client-request-intake skill asks up to 5 follow-ups, plays back a summary
 * to confirm, and the confirmed brief is saved as a project.
 */
export function HomeIntake() {
  const router = useRouter();
  const [hello, setHello] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [turn, setTurn] = useState<IntakeResponse | null>(null);
  const [stage, setStage] = useState<Stage>("asking");
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setHello(greeting()), []);

  async function send(text: string, opts: { forceSummary?: boolean } = {}) {
    if (busy) return;
    const next: Msg[] = text ? [...messages, { role: "user", text }] : messages;
    if (!next.length) return;
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, stage: stage === "done" ? "asking" : stage, questionsAsked: asked, forceSummary: !!opts.forceSummary }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      const t = data as IntakeResponse;
      setTurn(t);
      setStage(t.stage);
      setAsked(t.questions_asked);
      const lines = [t.reply];
      if (t.stage === "asking" && t.next_question) lines.push(`${t.questions_asked}/${MAX_QUESTIONS} · ${t.next_question.text}`);
      if (t.stage === "confirming" && t.summary) lines.push(`Here's my understanding:\n${t.summary}\n\nIs this right? Correct anything that's off.`);
      setMessages([...next, { role: "arches", text: lines.filter(Boolean).join("\n\n") }]);
      if (t.stage === "done") router.refresh(); // new project appears in the sidebar
    } catch (err) {
      setError((err as Error).message);
      setMessages(messages); // let the client retry the same message
      setDraft(text);
    } finally {
      setBusy(false);
    }
  }

  // Opening request
  if (!messages.length) {
    return (
      <div className="home">
        <p className="eyebrow">{hello}</p>
        <h1 className="home-title">What would you like to research?</h1>
        <p className="home-sub">
          Describe your project in your own words, even in one sentence. Arches will ask a few questions to understand what you need,
          then confirm a brief with you.
        </p>
        <form className="home-box" onSubmit={(e) => { e.preventDefault(); send(draft.trim()); }}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="What do you need to find out, and for which market?"
            aria-label="Your research request"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(draft.trim()); }}
          />
          <div className="home-actions">
            <span className="tag tag-public_source">Desk research</span>
            <span className="tag tag-needs_expert_validation">Expert interviews</span>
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
    <div className="workspace">
      <section className="section">
        <p className="breadcrumb">New research</p>
        <h1>{turn?.project_title ?? "Understanding your request"}</h1>
        {stage === "done" && turn?.brief ? (
          <>
            <p className="eyebrow">Intake brief · confirmed</p>
            <IntakeBriefView brief={turn.brief} />
            <div className="ready">
              <p>Brief saved. The team will follow up with next steps.</p>
              {turn.project_id ? <Link href={`/projects/${turn.project_id}`} className="primary">Open project</Link> : null}
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">What Arches understands so far</p>
            <ul className="brief-slots">
              {ITEM_KEYS.map((k) => {
                const it = turn?.items[k];
                const status = it?.status ?? "unconfirmed";
                return (
                  <li key={k} className={`slot slot-${status}`}>
                    <span className="slot-label">{ITEM_LABELS[k]}</span>
                    <span className="slot-value">{it?.value ?? "—"}</span>
                    <span className={`tag slot-tag-${status}`}>{STATUS_TEXT[status]}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <aside className="chat">
        <div className="chat-header">
          <strong>Working with ARCHES</strong>
          <span className="meta">
            {busy ? "Reading your answer" : stage === "confirming" ? "Confirming the brief" : stage === "done" ? "Brief confirmed" : "Understanding your request"}
          </span>
        </div>
        <div className="chat-log">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              <span className="who">{m.role === "user" ? "You" : "ARCHES"}</span>
              <p style={{ whiteSpace: "pre-line" }}>{m.text}</p>
            </div>
          ))}
          {!busy && stage === "asking" && turn?.next_question?.options.length ? (
            <div className="options">
              {turn.next_question.options.map((o) => (
                <button key={o} type="button" className="chip" onClick={() => send(o)}>{o}</button>
              ))}
            </div>
          ) : null}
          {!busy && stage === "confirming" ? (
            <div className="options">
              <button type="button" className="primary" onClick={() => send("Yes, that's right.")}>Looks right</button>
            </div>
          ) : null}
          {busy && <p className="meta">Arches is reading…</p>}
          {error && <p className="note">{error}</p>}
        </div>
        {stage !== "done" ? (
          <div className="composer">
            <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send(draft.trim()); }}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={stage === "confirming" ? "Correct anything that's off" : "Answer in your own words"}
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
      </aside>
    </div>
  );
}
