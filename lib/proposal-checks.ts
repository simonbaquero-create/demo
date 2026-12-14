import type { Proposal } from "./schemas/proposal";

export interface CheckResult {
  ok: boolean;
  problems: string[];
}

const CONTACT = /(https?:\/\/|www\.|linkedin\.com|@[a-z0-9-]+\.[a-z]{2,}|\+?\d[\d\s().-]{8,}\d)/i;
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.001);

/**
 * The skill's "Final check", in code: call counts match between the approach and the
 * fees, fees add up, team and fees are marked SAMPLE, every hypothesis has an expert
 * validation point, every exhibit is sourced and dated, and every Low/Med hypothesis
 * appears in the gaps list handed to the expert-calls screen.
 */
export function checkProposal(p: Proposal): CheckResult {
  const problems: string[] = [];

  // Call counts: approach = fees
  const feeCalls = p.team_fees.fees.filter((f) => f.kind === "expert_calls").reduce((s, f) => s + f.quantity, 0);
  if (p.approach.expert_calls_total !== feeCalls) {
    problems.push(`Expert call counts don't match: approach ${p.approach.expert_calls_total}, fees ${feeCalls}.`);
  }

  // Fees add up
  for (const f of p.team_fees.fees) {
    if (!close(f.quantity * f.unit_price, f.amount)) problems.push(`Fee "${f.item}": ${f.quantity} × ${f.unit_price} ≠ ${f.amount}.`);
  }
  const sum = p.team_fees.fees.reduce((s, f) => s + f.amount, 0);
  if (!close(sum, p.team_fees.total)) problems.push(`Fee total ${p.team_fees.total} ≠ sum of items ${sum}.`);

  // Team & fees must be mock and visibly marked
  if (p.team_fees.tag !== "Your team") problems.push('Team & fees must be tagged "Your team".');
  if (!/sample/i.test(p.team_fees.heading + p.team_fees.so_what)) problems.push("Team & fees is not visibly marked SAMPLE.");

  // Every hypothesis has an expert validation point
  p.hypotheses.rows.forEach((h) => {
    if (!h.expert_validation.trim()) problems.push(`Hypothesis for ${h.q_id} has no expert validation point.`);
  });

  // Exhibits sourced, dated and well-formed
  p.background.exhibits.forEach((e) => {
    if (!e.source.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(e.accessed)) problems.push(`Exhibit "${e.title}" lacks a source or access date.`);
    if (e.kind !== "table") {
      for (const s of e.series) {
        if (s.values.length !== e.categories.length) problems.push(`Exhibit "${e.title}": series "${s.name}" doesn't match its categories.`);
      }
      if (!e.series.length) problems.push(`Chart "${e.title}" has no data.`);
    } else if (!e.rows.length) {
      problems.push(`Table "${e.title}" has no rows.`);
    }
  });

  // Gaps: every uncertain hypothesis is handed to the expert-calls screen; no named people
  const gapText = p.gaps.map((g) => `${g.gap} ${g.why_it_matters}`).join(" ").toLowerCase();
  p.hypotheses.rows.forEach((h) => {
    if (h.confidence !== "High" && !gapText.includes(h.q_id.toLowerCase())) {
      problems.push(`Hypothesis for ${h.q_id} is ${h.confidence} confidence but isn't in the gaps list.`);
    }
  });
  p.gaps.forEach((g, i) => {
    if (CONTACT.test(g.who_could_answer)) problems.push(`Gap ${i + 1}: "who could answer" contains a link or contact detail.`);
  });

  // Key questions referenced by hypotheses exist
  const qIds = new Set(p.key_questions.questions.flatMap((q) => [q.id, ...q.sub_questions.map((s) => s.id)]));
  p.hypotheses.rows.forEach((h) => {
    if (!qIds.has(h.q_id)) problems.push(`Hypothesis refers to unknown question ${h.q_id}.`);
  });

  return { ok: problems.length === 0, problems };
}
