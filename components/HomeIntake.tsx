"use client";

import Link from "next/link";
import { useState } from "react";
import { MAX_QUESTIONS, SLOT_KEYS, SLOT_LABELS, type IntakeResponse } from "@/lib/schemas/intake";

type Msg = { role: "user" | "arches"; text: string };

const STARTERS = [
  { label: "Size a market", text: "I want to size the market for " },
  { label: "Map competitors", text: "I want to map the competitors and their strengths in " },
  { label: "Find experts to interview", text: "I need experts to interview about " },
];

const STATUS_TEXT = { confirmed: "From you", assumed: "Assumed", missing: "Not given" } as const;

/** Screen 01 (Home) → 01a (clarifying questions) → ready to start. */
export function HomeIntake({ userName }: { userName: string }) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [turn, setTurn] = useState<IntakeResponse | null>(null);
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(text: string, forceStart = false) {
    const next: Msg[] = text ? [...messages, { role: "user", text }] : messages;
    if (!next.length || busy) return;
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, questionsAsked: asked, forceStart }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      const t = data as IntakeResponse;
      setTurn(t);
      setAsked(t.questions_asked);
      const archesText = t.next_question ? `${t.reply}\n\n${t.questions_asked}/${MAX_QUESTIONS} · ${t.next_question.text}` : t.reply;
      setMessages([...next, { role: "arches", text: archesText }]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Screen 01: nothing sent yet
  if (!messages.length) {
    return (
      <div className="home">
        <p className="eyebrow">Good morning, {userName}</p>
        <h1 className="home-title">What would you like to research?</h1>
        <p className="home-sub">
          Ask a question in plain words. Arches searches its own expert data and public sources, then helps you validate the answer with
          expert interviews.
        </p>
        <form
          className="home-box"
          onSubmit={(e) => {
            e.preventDefault();
            send(draft.trim());
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="e.g. I'm looking into the Vietnam EV two-wheeler battery market. I want the supply chain and the key players at each step."
            aria-label="Your research question"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(draft.trim());
            }}
          />
          <div className="home-actions">
            <span className="tag tag-public_source">Desk research</span>
            <span className="tag tag-needs_expert_validation">Expert interviews</span>
            <span className="spacer" />
            <button type="submit" className="primary" disabled={busy || draft.trim().length < 10}>
              {busy ? "Reading…" : "Start research"}
            </button>
          </div>
        </form>
        <div className="starters">
          {STARTERS.map((s) => (
            <button key={s.label} type="button" className="chip" onClick={() => setDraft(s.text)}>
              {s.label} →
            </button>
          ))}
        </div>
        {error && <p className="note">{error}</p>}
      </div>
    );
  }

  // Screen 01a: clarifying questions, with a live checklist of what Arches knows
  return (
    <div className="workspace">
      <section className="section">
        <p className="breadcrumb">New research</p>
        <h1>{turn?.project_title ?? "Scoping your request"}</h1>
        <p className="eyebrow">What Arches knows so far</p>
        <ul className="brief-slots">
          {SLOT_KEYS.map((k) => {
            const s = turn?.slots[k];
            const status = s?.status ?? "missing";
            return (
              <li key={k} className={`slot slot-${status}`}>
                <span className="slot-label">{SLOT_LABELS[k]}</span>
                <span className="slot-value">{s?.value ?? "—"}</span>
                <span className={`tag slot-tag-${status}`}>{STATUS_TEXT[status]}</span>
              </li>
            );
          })}
        </ul>
        {turn?.ready ? (
          <div className="ready">
            <p>
              Ready to start. Assumptions are marked; you can change them in the brief at any time.
            </p>
            {/* Demo: the research flow (01b onwards) is not built yet, so this opens the Vietnam E2W project. */}
            <Link href="/projects/vietnam-e2w/proposal" className="primary">Start research</Link>
          </div>
        ) : null}
      </section>

      <aside className="chat">
        <div className="chat-header">
          <strong>Working with ARCHES</strong>
          <span className="meta">{busy ? "Reading your answer" : turn?.ready ? "Ready to research" : "Scoping"}</span>
        </div>
        <div className="chat-log">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              <span className="who">{m.role === "user" ? "You" : "ARCHES"}</span>
              <p style={{ whiteSpace: "pre-line" }}>{m.text}</p>
            </div>
          ))}
          {turn?.next_question && !busy ? (
            <div className="options">
              {turn.next_question.options.map((o) => (
                <button key={o} type="button" className="chip" onClick={() => send(o)}>
                  {o}
                </button>
              ))}
            </div>
          ) : null}
          {busy && <p className="meta">Arches is reading…</p>}
          {error && <p className="note">{error}</p>}
        </div>
        {!turn?.ready ? (
          <div className="composer">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft.trim());
              }}
            >
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Answer in your own words" disabled={busy} />
            </form>
            <button type="button" className="link-button" onClick={() => send("", true)} disabled={busy}>
              Start with what you have
            </button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
