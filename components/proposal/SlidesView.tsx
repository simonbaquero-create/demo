"use client";

import type { Proposal } from "@/lib/schemas/proposal";
import { proposalToSlides, type Slide, type SlideTable } from "@/lib/slides";
import { ExhibitChart } from "./ExhibitEditor";

function Table({ t }: { t: SlideTable }) {
  const header = t.columns.some((c) => c.trim());
  return (
    <table className="sl-table">
      {header && (
        <thead>
          <tr>{t.columns.map((c, i) => <th key={i}>{c}</th>)}</tr>
        </thead>
      )}
      <tbody>
        {t.rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => <td key={j} className={/^[-+]?[\d.,]+%?$/.test(c.trim()) ? "num" : ""}>{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

function SlideFrame({ s, n }: { s: Slide; n: number }) {
  if (s.id === "title") {
    return (
      <div className="sl sl-title">
        <div className="sl-bar" />
        <h3>{s.title}</h3>
        {s.subtitle && <p>{s.subtitle}</p>}
      </div>
    );
  }
  const split = Boolean(s.exhibit || s.callout || s.placeholder);
  return (
    <div className="sl">
      <div className="sl-top">
        <span className="sl-section">{s.section}</span>
        {s.sample && <span className="sl-sample">SAMPLE</span>}
      </div>
      <h3 className="sl-h">{s.title}</h3>
      {s.subtitle && <p className="sl-sub">{s.subtitle}</p>}
      <div className={`sl-body ${split ? "split" : s.left && (s.right || s.table) ? "two" : ""}`}>
        {split ? (
          <>
            <div className="sl-col">
              {s.callout && (
                <div className={`sl-callout t-${s.callout.tone}`}>
                  <span>{s.callout.label}</span>
                  <strong>{s.callout.value}</strong>
                  <span>{s.callout.note}</span>
                </div>
              )}
              {s.bullets && <ul className="sl-bullets">{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
            </div>
            <div className="sl-col">
              {s.exhibit ? (
                <div className="sl-chart">
                  <p className="sl-chart-title">{s.exhibit.title}{s.exhibit.unit ? ` (${s.exhibit.unit}${s.exhibit.year ? `, ${s.exhibit.year}` : ""})` : ""}</p>
                  {s.exhibit.kind === "table" ? <Table t={{ columns: s.exhibit.columns, rows: s.exhibit.rows.map((r) => r.map((c) => c || "From experts")) }} /> : <ExhibitChart e={s.exhibit} />}
                </div>
              ) : s.placeholder ? (
                <div className="sl-placeholder">
                  <span>Exhibit to come</span>
                  <strong>{s.placeholder.title}</strong>
                  {s.placeholder.missing && <span>Needs: {s.placeholder.missing}</span>}
                </div>
              ) : null}
            </div>
          </>
        ) : s.left && (s.right || s.table) ? (
          <>
            <div className="sl-col">
              <p className="sl-block-h">{s.left.heading}</p>
              {s.left.table && <Table t={s.left.table} />}
              {s.left.bullets && <ul className="sl-bullets">{s.left.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
            </div>
            <div className={`sl-col ${s.right ? "sl-aside" : ""}`}>
              {s.right ? (
                <>
                  <p className="sl-block-h">{s.right.heading}</p>
                  <ul className="sl-bullets">{(s.right.bullets ?? []).map((b, i) => <li key={i}>{b}</li>)}</ul>
                </>
              ) : (
                <>
                  {s.table && <Table t={s.table} />}
                  {s.bullets && <ul className="sl-bullets small">{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
                </>
              )}
            </div>
          </>
        ) : (
          <div className="sl-col">
            {s.lead && <p className="sl-lead">{s.lead}</p>}
            {s.table && <Table t={s.table} />}
            {s.bullets && <ul className={`sl-bullets ${s.id === "summary" ? "big" : ""}`}>{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
          </div>
        )}
      </div>
      <div className="sl-foot">
        <span>{s.sources?.length ? `Source: ${s.sources.join("; ")}` : ""}</span>
        <span>{n}</span>
      </div>
    </div>
  );
}

/** The proposal as slides: the same slide model the PowerPoint export uses. Edits show here live. */
export function SlidesView({ proposal }: { proposal: Proposal }) {
  const slides = proposalToSlides(proposal);
  return (
    <div className="slides">
      <p className="muted small">This is how the PowerPoint export lays out your proposal. Edit in Document view; slides update as you type.</p>
      {slides.map((s, i) => (
        <div key={s.id} className="sl-wrap reveal" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
          <SlideFrame s={s} n={i + 1} />
        </div>
      ))}
    </div>
  );
}
