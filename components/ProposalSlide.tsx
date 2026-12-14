"use client";

import { useRef, useState } from "react";
import type { Slide, Source } from "@/lib/data/projects";
import type { ChartSpec } from "@/lib/schemas/chart";
import { readEvents } from "@/lib/stream-events";
import { ChartView } from "./ChartView";

type Event =
  | { type: "progress"; label: string }
  | { type: "chart"; chart: ChartSpec; problems: string[] }
  | { type: "error"; message: string };

type ChatItem =
  | { role: "user"; text: string }
  | { role: "arches"; text: string; caveats?: string[]; unsupported?: string[]; problems?: string[] }
  | { role: "steps"; steps: string[]; done: boolean };

const SUGGESTIONS = [
  { label: "Value-chain map", text: "Value-chain map of players at each step, marked by source type" },
  { label: "Table by source", text: "Table of the E2W sales figures with the source for each" },
  { label: "Line chart", text: "Line chart of E2W sales from 2025 to the 2026 forecast, forecast shown as a range" },
];

const STATUS_LABEL: Record<Slide["key_points"][number]["status"], string> = {
  public_source: "Public source",
  needs_expert_validation: "Needs expert validation",
  validated: "Validated by experts",
};

export function ProposalSlide(props: {
  projectId: string;
  slide: Slide;
  sources: Source[];
  initialChart: ChartSpec | null;
}) {
  const { projectId, slide, sources } = props;
  const [chart, setChart] = useState<ChartSpec | null>(props.initialChart);
  const [request, setRequest] = useState(slide.initial_chart_request);
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState<ChatItem[]>(
    props.initialChart
      ? [{ role: "arches", text: `Why this chart: ${props.initialChart.rationale}` }]
      : [],
  );
  const abortRef = useRef<AbortController | null>(null);

  async function updateChart() {
    if (busy || request.trim().length < 3) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    const steps: string[] = [];
    setChat((c) => [...c, { role: "user", text: request }, { role: "steps", steps: [], done: false }]);
    const setSteps = (done: boolean) =>
      setChat((c) => c.map((it, i) => (i === c.length - 1 && it.role === "steps" ? { ...it, steps: [...steps], done } : it)));

    try {
      const res = await fetch("/api/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, slideId: slide.id, request }),
        signal: ac.signal,
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      for await (const ev of readEvents<Event>(res)) {
        if (ev.type === "progress") {
          if (steps[steps.length - 1] !== ev.label) steps.push(ev.label);
          setSteps(false);
        } else if (ev.type === "chart") {
          setSteps(true);
          if (ev.problems.length === 0) setChart(ev.chart);
          setChat((c) => [
            ...c,
            {
              role: "arches",
              text:
                ev.problems.length === 0
                  ? `Why this chart: ${ev.chart.rationale}`
                  : "I didn't update the slide: some figures in the new chart don't match the project data.",
              caveats: ev.chart.caveats,
              unsupported: ev.chart.unsupported_requests,
              problems: ev.problems,
            },
          ]);
        } else {
          setSteps(true);
          setChat((c) => [...c, { role: "arches", text: ev.message }]);
        }
      }
    } catch (err) {
      if (!ac.signal.aborted) setChat((c) => [...c, { role: "arches", text: `Something went wrong: ${(err as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace">
      <section className="section">
        <header className="section-header">
          <h2>{slide.section}</h2>
          <p className="meta">Click the chart box to change the chart. Arches redraws it from the same labelled sources.</p>
        </header>

        <div className="slide-preview">
          <h3 className="slide-title">{slide.title}</h3>
          {chart ? <ChartView chart={chart} sources={sources} /> : <p className="meta">No chart yet.</p>}
        </div>

        <p className="eyebrow">Key points on this slide</p>
        <ul className="key-points">
          {slide.key_points.map((k) => (
            <li key={k.text}>
              <span>{k.text}</span>
              <span className={`tag tag-${k.status}`}>{STATUS_LABEL[k.status]}</span>
            </li>
          ))}
        </ul>

        <p className="eyebrow">Chart on this slide · write what you want, then update</p>
        <div className="chart-editor">
          <textarea
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            rows={2}
            aria-label="Describe the chart you want"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) updateChart();
            }}
          />
          <div className="editor-actions">
            <span className="meta">Start from:</span>
            {SUGGESTIONS.map((s) => (
              <button key={s.label} type="button" className="chip" onClick={() => setRequest(s.text)} disabled={busy}>
                {s.label} →
              </button>
            ))}
            <span className="spacer" />
            <button type="button" className="primary" onClick={updateChart} disabled={busy}>
              {busy ? "Updating…" : "Update chart"}
            </button>
          </div>
        </div>
      </section>

      <aside className="chat">
        <div className="chat-header">
          <strong>Working with ARCHES</strong>
          <span className="meta">{busy ? "Updating the chart" : "Drafting proposal"}</span>
        </div>
        <div className="chat-log">
          {chat.map((item, i) =>
            item.role === "user" ? (
              <div key={i} className="msg user">
                <span className="who">You</span>
                <p>{item.text}</p>
              </div>
            ) : item.role === "steps" ? (
              <ul key={i} className="steps">
                {item.steps.map((s, j) => (
                  <li key={j} className={item.done || j < item.steps.length - 1 ? "done" : "active"}>{s}</li>
                ))}
              </ul>
            ) : (
              <div key={i} className="msg arches">
                <span className="who">ARCHES</span>
                <p>{item.text}</p>
                {item.unsupported?.length ? (
                  <p className="note">Not in the project data, so left out: {item.unsupported.join("; ")}</p>
                ) : null}
                {item.caveats?.length ? <p className="note">Note: {item.caveats.join(" ")}</p> : null}
                {item.problems?.length ? (
                  <ul className="note">{item.problems.map((p) => <li key={p}>{p}</li>)}</ul>
                ) : null}
              </div>
            ),
          )}
        </div>
      </aside>
    </div>
  );
}
