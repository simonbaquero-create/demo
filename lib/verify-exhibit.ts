import { checkExhibit } from "./exhibit-sanity";
import type { Exhibit, Proposal } from "./schemas/proposal";

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.005);

/** Every number already in the proposal (exhibits and estimates), with the source it came from. */
export function projectFigures(p: Proposal): { value: number; source: string }[] {
  const out: { value: number; source: string }[] = [];
  for (const e of p.hypotheses.questions.flatMap((q) => q.exhibits)) {
    for (const s of e.series) for (const v of s.values) if (v != null) out.push({ value: v, source: e.source });
    for (const r of e.rows) for (const c of r) {
      const n = Number(String(c).replace(/[,\s%]/g, ""));
      if (c.trim() && Number.isFinite(n)) out.push({ value: n, source: e.source });
    }
  }
  for (const est of p.hypotheses.questions.flatMap((q) => q.estimates)) {
    for (const v of [est.low, est.mid, est.high]) out.push({ value: v, source: `Estimate: ${est.metric}` });
    for (const a of est.approaches) for (const v of [a.low, a.high]) if (v != null) out.push({ value: v, source: `Estimate: ${est.metric} (${a.name})` });
  }
  return out;
}

/**
 * The backstop for a redrawn exhibit: numbers must already be in the proposal, or the exhibit
 * must cite a source and an access date for the new figures. Returns problems to show, plus
 * whether new figures were introduced (so the screen can flag them for checking).
 */
export function verifyExhibit(next: Exhibit, proposal: Proposal): { problems: string[]; newFigures: number[] } {
  const problems: string[] = [];
  const known = projectFigures(proposal).map((f) => f.value);
  const values =
    next.kind === "table"
      ? next.rows.flatMap((r) => r.map((c) => Number(String(c).replace(/[,\s%]/g, ""))).filter((n, i) => r[i].trim() && Number.isFinite(n)))
      : next.series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const newFigures = [...new Set(values.filter((v) => !known.some((k) => close(v, k))))];

  if (next.kind !== "table") {
    if (!next.categories.length || !next.series.length) problems.push("The chart has no data.");
    for (const s of next.series) {
      if (s.values.length !== next.categories.length) problems.push(`Series "${s.name}" doesn't match its ${next.categories.length} categories.`);
    }
  } else if (!next.rows.length) {
    problems.push("The table has no rows.");
  }
  if (newFigures.length && (!next.source.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(next.accessed))) {
    problems.push(`New figures (${newFigures.slice(0, 5).join(", ")}${newFigures.length > 5 ? "…" : ""}) have no source and access date.`);
  }
  for (const i of checkExhibit(next)) {
    if (i.severity === "fix" && !problems.some((p) => p.includes(i.message))) problems.push(`${i.rule}: ${i.message}`);
  }
  return { problems, newFigures };
}
