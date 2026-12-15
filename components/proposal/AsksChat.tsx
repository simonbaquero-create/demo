"use client";

import { useEffect, useRef, useState } from "react";
import type { Proposal } from "@/lib/schemas/proposal";
import { useEd } from "./fields";

/**
 * The side chat on screen 2. Arches asks the consultant the few things only they know about their client
 * (timing, segments already chosen, constraints...), one at a time, with one-click suggestions. Every
 * question can be skipped. When the consultant is done, one quick update folds the answers into the
 * challenge, the hypotheses and the gaps. Nothing here goes into the document as a question.
 */
export function AsksChat({ onApply, running }: { onApply: () => void; running: boolean }) {
  const { draft, update, locked } = useEd();
  const cq = (draft as Proposal).consultant_questions;
  const items = cq?.items ?? [];
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  const current = items.findIndex((q) => q.status === "open");
  const answered = items.filter((q) => q.status === "answered").length;
  const done = current === -1;

  // Bring the newest question into view inside the panel.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [current, done]);

  if (!items.length) return null;

  const set = (i: number, patch: Partial<(typeof items)[number]>) => update(["consultant_questions", "items", i], { ...items[i], ...patch });
  const toggle = (o: string) => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]));
  const text = [...picked, typed.trim()].filter(Boolean).join("; ");

  function answer() {
    if (current < 0 || !text) return;
    set(current, { answer: text, status: "answered" });
    setPicked([]);
    setTyped("");
  }
  function skip() {
    if (current < 0) return;
    set(current, { answer: "", status: "skipped" });
    setPicked([]);
    setTyped("");
  }
  function change(i: number) {
    setPicked([]);
    setTyped(items[i].answer);
    set(i, { status: "open", answer: "" });
  }

  if (cq.applied) {
    return (
      <section className="asks asks-applied" aria-label="Your answers">
        <details>
          <summary>
            <strong>Your answers are in the proposal</strong>
            <span className="muted small"> · {answered} answered, {items.length - answered} skipped</span>
          </summary>
          <ul className="asks-summary">
            {items.map((q) => (
              <li key={q.id}>
                <span>{q.question}</span>
                <em>{q.status === "answered" ? q.answer : "Skipped"}</em>
              </li>
            ))}
          </ul>
        </details>
      </section>
    );
  }

  if (!open) {
    return (
      <section className="asks asks-collapsed">
        <button type="button" className="link-button" onClick={() => setOpen(true)}>
          {done ? "Your answers" : `${items.length - items.filter((q) => q.status !== "open").length} questions for you`} · open
        </button>
      </section>
    );
  }

  const q = current >= 0 ? items[current] : null;
  return (
    <section className="asks" aria-label="Questions for you">
      <header className="asks-head">
        <strong>A few quick questions</strong>
        <button type="button" className="link-button" onClick={() => setOpen(false)}>Hide</button>
      </header>
      <p className="small muted asks-intro">
        Answer what you know and skip the rest. Arches then updates your challenge, hypotheses and gaps. No deep research, just a quick check where needed.
      </p>

      <div className="asks-log">
        {items.map((it, i) =>
          it.status === "open" ? null : (
            <div key={it.id} className="asks-pair">
              <p className="bubble bubble-arches">{it.question}</p>
              <p className={`bubble bubble-you${it.status === "skipped" ? " is-skipped" : ""}`}>
                {it.status === "answered" ? it.answer : "Skipped"}
                {!locked && !running && (
                  <button type="button" className="link-button" onClick={() => change(i)}>Change</button>
                )}
              </p>
            </div>
          ),
        )}

        {q && (
          <div className="asks-current">
            <p className="bubble bubble-arches">
              {q.question}
              <span className="asks-why">{q.why}</span>
            </p>
            {q.options.length > 0 && (
              <div className="options" role="group" aria-label="Suggested answers">
                {q.options.map((o) => (
                  <button key={o} type="button" className={`chip choice${picked.includes(o) ? " is-picked" : ""}`} aria-pressed={picked.includes(o)} onClick={() => toggle(o)}>
                    {o}
                  </button>
                ))}
              </div>
            )}
            <textarea
              className="asks-input"
              rows={2}
              value={typed}
              placeholder={q.options.length ? "Or type your own. You can pick several above." : "Type your answer"}
              aria-label="Your answer"
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  answer();
                }
              }}
            />
            <div className="asks-actions">
              <button type="button" className="btn btn-accent" disabled={!text || locked} onClick={answer}>Continue</button>
              <button type="button" className="chip choice skip" disabled={locked} onClick={skip}>Skip, I&apos;m not sure</button>
            </div>
          </div>
        )}

        {done && (
          <div className="asks-done">
            <p className="bubble bubble-arches">
              {answered
                ? "Thanks. I'll update your challenge, hypotheses and gaps with your answers."
                : "No problem. Your proposal stays as drafted, on the assumptions it states."}
            </p>
            <button
              type="button"
              className="btn btn-accent"
              disabled={running || locked}
              onClick={() => (answered ? onApply() : update(["consultant_questions", "applied"], true))}
            >
              {running ? "Updating…" : answered ? "Update my proposal" : "Keep the draft as it is"}
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {!done && answered > 0 && (
        <button type="button" className="link-button asks-early" disabled={running || locked} onClick={onApply}>
          Update now with the {answered} answer{answered === 1 ? "" : "s"} so far
        </button>
      )}
    </section>
  );
}
