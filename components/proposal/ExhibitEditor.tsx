"use client";

import { keyHeaders } from "@/components/ApiKeys";
import { createContext, useContext, useState } from "react";
import type { Path } from "@/lib/edits";
import { readEvents } from "@/lib/stream-events";
import { checkExhibit, fmtValue } from "@/lib/exhibit-sanity";
import type { Exhibit } from "@/lib/schemas/proposal";
import { getIn, Num, RemoveBtn, Select, Text, useEd } from "./fields";

/** Lets an exhibit reach its project and flush pending edits before asking Arches to redraw it. */
export const ProposalCtx = createContext<{ projectId: string; flush: () => Promise<boolean>; lastError: () => string } | null>(null);

type RedrawEvent =
  | { type: "progress"; label: string }
  | { type: "exhibit"; exhibit: Exhibit; rationale: string; unsupported: string[]; problems: string[]; newFigures: number[] }
  | { type: "error"; message: string };

export type RedrawResult = { exhibit: Exhibit; rationale: string; unsupported: string[]; problems: string[]; newFigures: number[] };

/** Asks Arches to rebuild exhibit `index` of question `q` in the saved proposal from a plain-language request. */
export async function requestRedraw(projectId: string, q: number, index: number, request: string, onStep: (s: string) => void): Promise<RedrawResult> {
  const res = await fetch(`/api/projects/${projectId}/proposal/exhibit`, {
    method: "POST",
    headers: { "content-type": "application/json", ...keyHeaders() },
    body: JSON.stringify({ q, index, request }),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Request failed");
  for await (const ev of readEvents<RedrawEvent>(res)) {
    if (ev.type === "progress") onStep(ev.label);
    if (ev.type === "error") throw new Error(ev.message);
    if (ev.type === "exhibit") return ev;
  }
  throw new Error("The redraw ended without a result.");
}

/** "Describe the chart you want": Arches rebuilds this exhibit from the proposal's figures (or sourced new ones) and says why. */
function RedrawBox({ p, q, index }: { p: Path; q: number; index: number }) {
  const ctx = useContext(ProposalCtx);
  const { update, locked } = useEd();
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [result, setResult] = useState<{ rationale: string; unsupported: string[]; problems: string[]; newFigures: number[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!ctx) return null;

  async function redraw() {
    if (!ctx || !request.trim()) return;
    setBusy(true);
    setSteps([]);
    setError(null);
    setResult(null);
    try {
      if (!(await ctx.flush())) throw new Error("Your edits couldn't be saved first. Try again.");
      const r = await requestRedraw(ctx.projectId, q, index, request, (s) => setSteps((x) => [...x, s]));
      update(p, r.exhibit);
      setResult({ rationale: r.rationale, unsupported: r.unsupported, problems: r.problems, newFigures: r.newFigures });
      setRequest("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="redraw">
      <label className="redraw-box">
        <span className="sr-only">Describe the chart you want</span>
        <textarea
          rows={2}
          value={request}
          disabled={locked || busy}
          placeholder="Describe the chart you want, e.g. “Show cobot share by segment as a stacked bar for 2024”"
          onChange={(e) => setRequest(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void redraw();
          }}
        />
        <span className="redraw-actions">
          <span className="muted small">{busy ? (steps.at(-1) ?? "Reading the section…") : "Arches uses your proposal's figures, or finds sourced new ones"}</span>
          <button type="button" className="btn" disabled={locked || busy || !request.trim()} onClick={() => void redraw()}>
            {busy ? "Redrawing…" : "Redraw"}
          </button>
        </span>
      </label>
      {result && (
        <div className="redraw-why">
          <p><strong>Why this chart:</strong> {result.rationale}</p>
          {result.newFigures.length > 0 && <p className="hint">New figures from the web: check the source before sending.</p>}
          {result.unsupported.map((u) => <p key={u} className="hint">Not supported by the data: {u}</p>)}
          {result.problems.map((u) => <p key={u} className="note">{u}</p>)}
        </div>
      )}
      {error && <p className="note">{error}</p>}
    </div>
  );
}

const PALETTE = ["#0061a6", "#0b5560", "#b0670a", "#8fb8d8", "#7a8794", "#5c3d8f"];

/** Live chart preview from the exhibit's (editable) data. */
/** A draft frame with no figures yet: say plainly that data is missing, what is missing and how confident the hypothesis is. */
function EmptyExhibit({ e }: { e: Exhibit }) {
  const { draft } = useEd();
  const qs = (draft as import("@/lib/schemas/proposal").Proposal).hypotheses.questions;
  const owner = qs.find((q) => q.exhibits.includes(e));
  return (
    <div className="exhibit-empty" role="note">
      <strong>Draft frame: figures to come</strong>
      {e.note && <span>{e.note}</span>}
      {owner && <span className="muted small">Confidence in {owner.id}: {owner.confidence} (evidence {owner.evidence_score}/5). Open data gaps are listed under Gaps to close.</span>}
      <span className="muted small">Add categories and a series below to draw it, or describe the chart and press Redraw.</span>
    </div>
  );
}

export function ExhibitChart({ e }: { e: Exhibit }) {
  const W = 560, H = 220, L = 40, B = 28, T = 16;
  const n = e.categories.length;
  if (!n || !e.series.length) return <EmptyExhibit e={e} />;
  const vals = (s: Exhibit["series"][number]) => e.categories.map((_, i) => s.values[i] ?? 0);
  const stacks = e.categories.map((_, i) => e.series.reduce((t, s) => t + Math.max(0, s.values[i] ?? 0), 0));
  const max = Math.max(1, ...(e.kind === "stacked_bar" ? stacks : e.series.flatMap(vals)));
  const y = (v: number) => H - B - (v / max) * (H - B - T);
  const slot = (W - L) / n;
  const grouped = e.kind === "bar";
  const bw = grouped ? (slot * 0.7) / e.series.length : slot * 0.55;

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={e.title}>
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#d1d4db" />
        {e.categories.map((c, i) => (
          <text key={i} x={L + slot * i + slot / 2} y={H - 8} textAnchor="middle" className="axis">
            {c}
          </text>
        ))}
        {e.kind === "line" &&
          e.series.map((s, si) => (
            <g key={si}>
              <polyline
                className="line-draw"
                pathLength={1}
                fill="none"
                stroke={PALETTE[si % PALETTE.length]}
                strokeWidth={2}
                points={vals(s).map((v, i) => `${L + slot * i + slot / 2},${y(v)}`).join(" ")}
              />
              {vals(s).map((v, i) => (
                <text key={i} x={L + slot * i + slot / 2} y={y(v) - 6} textAnchor="middle" className="val val-in" style={{ animationDelay: `${400 + i * 80}ms` }}>
                  {fmtValue(s.values[i])}
                </text>
              ))}
            </g>
          ))}
        {grouped &&
          e.series.map((s, si) =>
            vals(s).map((v, i) => {
              const x = L + slot * i + slot * 0.15 + bw * si;
              return (
                <g key={`${si}-${i}`}>
                  <rect className="bar-grow" x={x} width={bw - 2} style={{ y: y(v), height: H - B - y(v), animationDelay: `${(i * e.series.length + si) * 60}ms` }} fill={PALETTE[si % PALETTE.length]} />
                  <text x={x + (bw - 2) / 2} y={y(v) - 4} textAnchor="middle" className="val val-in" style={{ animationDelay: `${(i * e.series.length + si) * 60 + 300}ms` }}>
                    {fmtValue(s.values[i])}
                  </text>
                </g>
              );
            }),
          )}
        {e.kind === "stacked_bar" &&
          e.categories.map((_, i) => {
            let acc = 0;
            const x = L + slot * i + (slot - bw) / 2;
            return (
              <g key={i}>
                {e.series.map((s, si) => {
                  const v = Math.max(0, s.values[i] ?? 0);
                  const top = y(acc + v), h = y(acc) - top;
                  acc += v;
                  return <rect key={si} className="bar-grow" x={x} width={bw} style={{ y: top, height: h, animationDelay: `${i * 70}ms` }} fill={PALETTE[si % PALETTE.length]} />;
                })}
                <text x={x + bw / 2} y={y(acc) - 4} textAnchor="middle" className="val">
                  {fmtValue(acc)}
                </text>
              </g>
            );
          })}
      </svg>
      {e.series.length > 1 && (
        <ul className="legend">
          {e.series.map((s, si) => (
            <li key={si}>
              <span className="swatch" style={{ background: PALETTE[si % PALETTE.length] }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

const STATUS_LABEL = { ready: "Data ready", partial: "Partial data", needs_experts: "Needs experts" } as const;

/**
 * Exhibits Arches suggests for a more convincing pitch, including ones that depend on gaps.
 * Adding one builds it with the real figures (or the structure only) and, if it needs experts,
 * adds the missing data to the gaps list so it can be closed on the next screen.
 */
export function SuggestedExhibits({ q }: { q: number }) {
  const ctx = useContext(ProposalCtx);
  const { draft, update, locked } = useEd();
  const proposal = draft as import("@/lib/schemas/proposal").Proposal;
  const question = proposal.hypotheses.questions[q];
  const list = question.exhibit_suggestions;
  const base: Path = ["hypotheses", "questions", q];
  const [busy, setBusy] = useState<number | null>(null);
  const [step, setStep] = useState("");
  const [error, setError] = useState<string | null>(null);
  if ((!list.length && !error) || !ctx) return null;

  async function add(i: number) {
    if (!ctx) return;
    const s = list[i];
    setBusy(i);
    setError(null);
    setStep("Adding…");
    const index = question.exhibits.length;
    try {
      update([...base, "exhibits"], [
        ...question.exhibits,
        { kind: s.kind, title: s.title, unit: "", year: "", source: "", accessed: "", categories: [], series: [], columns: [], rows: [], note: s.missing ? `To confirm with experts: ${s.missing}` : "" },
      ]);
      update([...base, "exhibit_suggestions"], list.filter((_, j) => j !== i));
      if (s.data_status !== "ready" && s.missing) {
        update(["gaps"], [...proposal.gaps, {
          section: "hypotheses", q_id: question.id, sub_id: "", gap: s.missing,
          why_it_matters: `Needed to show "${s.title}" (${question.id})`, who_could_answer: "",
          relevance: s.data_status === "needs_experts" ? "High" : "Med",
          online_data: s.data_status === "needs_experts" ? "none" : "thin",
        }]);
      }
      const saved = await ctx.flush();
      if (!saved) {
        setError(`Added as a draft frame. Couldn't save it yet${ctx.lastError() ? ` (${ctx.lastError()})` : ""}; it will retry as you edit.`);
        return;
      }
      const request =
        s.data_status === "needs_experts"
          ? `Build "${s.title}" as a ${s.kind} to support ${question.id} (${question.hypothesis}). It argues: ${s.argues}. Build the structure only (labels, columns, series names) with empty values; don't invent numbers. In note, say what experts must fill: ${s.missing}.`
          : `Build "${s.title}" as a ${s.kind} to support ${question.id} (${question.hypothesis}). It argues: ${s.argues}. Use: ${s.uses}.${s.missing ? ` Some data is missing (${s.missing}): use what exists, show ranges where sources give them, and say what's missing in note.` : ""}`;
      const r = await requestRedraw(ctx.projectId, q, index, request, setStep);
      update([...base, "exhibits", index], r.exhibit);
    } catch (err) {
      // The frame is already in the draft, so a failed build never loses it: a draft with its gaps and confidence shown is fine.
      setError(`Added as a draft frame; the automatic build didn't finish (${(err as Error).message}). Fill it in, or describe the chart below and press Redraw.`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="suggested">
      {list.length > 0 && <h4 className="sub-title">More exhibits that could prove it</h4>}
      {list.length > 0 && <p className="muted small">Pick what will convince your client. Exhibits that need experts are added as a frame and listed as gaps.</p>}
      <ul className="suggested-list">
        {list.map((s, i) => (
          <li key={`${s.title}-${i}`} className="suggested-item reveal" style={{ "--i": i } as React.CSSProperties}>
            <span className={`kind-icon k-${s.kind}`} aria-hidden="true" />
            <span className="suggested-text">
              <span className="suggested-title">{s.title}</span>
              <span className="muted small">{s.argues} · {s.uses}</span>
              {s.missing && <span className="small hint">Missing: {s.missing}</span>}
            </span>
            <span className={`ds ds-${s.data_status}`}>{STATUS_LABEL[s.data_status]}</span>
            <button type="button" className="btn" disabled={locked || busy !== null} onClick={() => void add(i)}>
              {busy === i ? step || "Building…" : "Add"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="note">{error}</p>}
    </div>
  );
}

/** One exhibit: chart or table preview plus its data and sourcing, all editable. */
export function ExhibitEditor({ p, onRemove }: { p: Path; onRemove: () => void }) {
  const index = Number(p[p.length - 1]);
  const q = Number(p[2]);
  const { draft, update, locked } = useEd();
  const e = getIn(draft, p) as Exhibit;
  const isTable = e.kind === "table";
  const issues = checkExhibit(e);
  // Right-align columns that are mostly numbers (ES table rule: numbers right, text left).
  const numericCols = new Set(
    e.columns.map((_, c) => c).filter((c) => {
      const cells = e.rows.map((r) => (r[c] ?? "").trim()).filter(Boolean);
      return cells.length > 0 && cells.filter((x) => /^[-+]?[\d.,]+\s*(%|x|×)?$/.test(x)).length >= cells.length / 2;
    }),
  );

  const setCats = (cats: string[]) => update(p, { ...e, categories: cats });
  const addCategory = () =>
    update(p, { ...e, categories: [...e.categories, ""], series: e.series.map((s) => ({ ...s, values: [...s.values, null] })) });
  const removeCategory = (i: number) =>
    update(p, {
      ...e,
      categories: e.categories.filter((_, j) => j !== i),
      series: e.series.map((s) => ({ ...s, values: s.values.filter((_, j) => j !== i) })),
    });
  const addSeries = () => update(p, { ...e, series: [...e.series, { name: "", values: e.categories.map(() => null) }] });
  const addColumn = () => update(p, { ...e, columns: [...e.columns, ""], rows: e.rows.map((r) => [...r, ""]) });
  const removeColumn = (i: number) =>
    update(p, { ...e, columns: e.columns.filter((_, j) => j !== i), rows: e.rows.map((r) => r.filter((_, j) => j !== i)) });

  return (
    <div className="exhibit">
      <div className="exhibit-head">
        <Text p={[...p, "title"]} className="exhibit-title" single placeholder="Exhibit title" />
        <Select p={[...p, "kind"]} options={["bar", "stacked_bar", "line", "table"]} labels={{ bar: "Bar chart", stacked_bar: "Stacked bar chart", line: "Line chart", table: "Table" }} tip="How this exhibit is drawn. Changing it redraws the same data." />
        {!locked && <RemoveBtn onClick={onRemove} label="Remove exhibit" />}
      </div>
      <div className="exhibit-meta">
        <label>
          Unit <Text p={[...p, "unit"]} single placeholder="e.g. USD million" />
        </label>
        <label>
          Year <Text p={[...p, "year"]} single placeholder="2025" />
        </label>
      </div>

      {!isTable && <ExhibitChart key={JSON.stringify([e.kind, e.categories, e.series.length])} e={e} />}
      <RedrawBox p={p} q={q} index={index} />

      <details className="exhibit-data" open={isTable}>
        <summary>{isTable ? "Table" : "Chart data"}</summary>
        <div className="ed-table-wrap">
          {isTable ? (
            <table className="ed-table grid">
              <thead>
                <tr>
                  <th className="col-n" aria-label="Row number">#</th>
                  {e.columns.map((_, ci) => (
                    <th key={ci}>
                      <div className="cell-row">
                        <Text p={[...p, "columns", ci]} single placeholder="Column" />
                        {!locked && <RemoveBtn onClick={() => removeColumn(ci)} label="Remove column" />}
                      </div>
                    </th>
                  ))}
                  {!locked && (
                    <th className="col-x">
                      <button className="add-btn" onClick={addColumn} title="Add column">+</button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {e.rows.map((r, ri) => (
                  <tr key={ri}>
                    <td className="col-n">{ri + 1}</td>
                    {r.map((_, ci) => (
                      <td key={ci} className={numericCols.has(ci) ? "num" : undefined}>
                        <Text p={[...p, "rows", ri, ci]} placeholder={/^to confirm with experts/i.test(e.note) ? "From experts" : "Add text"} />
                      </td>
                    ))}
                    {!locked && (
                      <td className="col-x">
                        <RemoveBtn onClick={() => update([...p, "rows"], e.rows.filter((__, j) => j !== ri))} label="Remove row" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="ed-table grid">
              <thead>
                <tr>
                  <th>Series</th>
                  {e.categories.map((_, ci) => (
                    <th key={ci}>
                      <div className="cell-row">
                        <Text p={[...p, "categories", ci]} single placeholder="Label" />
                        {!locked && <RemoveBtn onClick={() => removeCategory(ci)} label="Remove category" />}
                      </div>
                    </th>
                  ))}
                  {!locked && (
                    <th className="col-x">
                      <button className="add-btn" onClick={addCategory} title="Add category">+</button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {e.series.map((_, si) => (
                  <tr key={si}>
                    <td>
                      <Text p={[...p, "series", si, "name"]} single placeholder="Series name" />
                    </td>
                    {e.categories.map((__, ci) => (
                      <td key={ci}>
                        <Num p={[...p, "series", si, "values", ci]} />
                      </td>
                    ))}
                    {!locked && (
                      <td className="col-x">
                        <RemoveBtn onClick={() => update([...p, "series"], e.series.filter((___, j) => j !== si))} label="Remove series" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!locked && (
          <button
            className="add-btn"
            onClick={isTable ? () => update([...p, "rows"], [...e.rows, e.columns.map(() => "")]) : addSeries}
          >
            + {isTable ? "Add row" : "Add series"}
          </button>
        )}
        {!isTable && !e.categories.length && !locked && (
          <button className="add-btn" onClick={() => setCats([""])}>
            + Add category
          </button>
        )}
      </details>

      <div className="exhibit-source">
        <span>Source</span> <Text p={[...p, "source"]} placeholder="Publisher, document, URL" />
        <span>Accessed</span> <Text p={[...p, "accessed"]} single placeholder="YYYY-MM-DD" />
      </div>
      <Text p={[...p, "note"]} className="exhibit-note" placeholder="Caveats (optional)" />
      {issues.length > 0 && (
        <details className="sanity" open={issues.some((i) => i.severity === "fix")}>
          <summary>
            Chart check: {issues.filter((i) => i.severity === "fix").length} to fix, {issues.filter((i) => i.severity === "check").length} to check
          </summary>
          <ul>
            {issues.map((i, k) => (
              <li key={k} className={`sanity-${i.severity}`}>
                <strong>{i.rule}.</strong> {i.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
