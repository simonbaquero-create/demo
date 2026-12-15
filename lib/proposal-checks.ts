import { checkExhibit } from "./exhibit-sanity";
import type { Proposal } from "./schemas/proposal";

export interface CheckResult {
  ok: boolean;
  problems: string[];
}

const CITED = /\[[^\]]*[A-Za-z][^\]]*\]/;
const CONTACT = /(https?:\/\/|www\.|linkedin\.com|@[a-z0-9-]+\.[a-z]{2,}|\+?\d[\d\s().-]{8,}\d)/i;
const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.001);

/**
 * The skill's "Final check", in code: call counts match between the approach and the fees,
 * fees add up, team and fees are marked SAMPLE, every question has a hypothesis, a
 * validation point and a confidence that matches its evidence score, exhibits are sourced
 * and pass the ES chart rules, and every Low/Med hypothesis has a gap for the next screen.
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

  // Client-ready wording: nothing the reader sees talks about "the client"; headings are action titles.
  const about = /\b(the|its|their|this) client('s)?\b/i;
  const visible = { ...p, gaps: undefined, rework_suggestions: undefined, consultant_questions: undefined } as Record<string, unknown>; // those three are for the consultant
  const seen: string[] = [];
  const walk = (v: unknown, where: string) => {
    if (typeof v === "string") {
      if (about.test(v) && seen.length < 6) seen.push(`${where}: "${v.length > 70 ? v.slice(0, 70) + "…" : v}"`);
    } else if (Array.isArray(v)) v.forEach((x, k) => walk(x, `${where}[${k + 1}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, where ? `${where}.${k}` : k);
  };
  walk(visible, "");
  for (const s of seen) problems.push(`Says "the client" (address them as "you / your"): ${s}`);
  for (const k of ["background", "client_situation", "hypotheses", "approach", "team_fees"] as const) {
    if (p[k].heading.trim().split(/\s+/).length < 5) problems.push(`Section heading "${p[k].heading}" reads like a topic label. Make it a full sentence that states the takeaway.`);
  }

  // Your challenge reads as a storyline (situation, complication, decision, dilemmas), not a questionnaire.
  const cs = p.client_situation;
  const qIds = new Set(p.hypotheses.questions.map((q) => q.id));
  if (!cs.situation.trim() || !cs.complication.trim() || !cs.decision.trim() || cs.dilemmas.length < 2) {
    problems.push("Your challenge needs a situation, a complication, the decision and 2-4 dilemmas. Rework to rebuild it.");
  }
  for (const d of cs.dilemmas) {
    if (d.title.trim().split(/\s+/).length < 6) problems.push(`Dilemma ${d.id} reads like a topic label. State the choice and its two pulls in a sentence.`);
    if (!d.tested_in.length || d.tested_in.some((id) => !qIds.has(id))) problems.push(`Dilemma ${d.id} should name the key question(s) that resolve it (${[...qIds].join(", ")}).`);
  }
  if (/\?\s*$/.test(cs.complication.trim()) || cs.dilemmas.some((d) => /\?\s*$/.test(d.title.trim()))) {
    problems.push("Your challenge asks your reader questions. Put what we still need to know in the side chat, and state the dilemmas as findings.");
  }

  // Hypotheses read as confident so-what statements: no self-labelling, hedging or sources in the sentence.
  for (const q of p.hypotheses.questions) {
    const h = q.hypothesis;
    if (/\bhypothes[ie]s\b|\bwe (expect|believe|think)\b|\bis (likely|expected) to\b/i.test(h)) {
      problems.push(`${q.id}'s headline says it is a hypothesis or hedges ("we expect", "likely"). State the answer and its so-what directly; confidence is shown separately.`);
    }
    if (CITED.test(h)) problems.push(`${q.id}'s headline contains a source. Move sources to the evidence line.`);
    if (q.issue_type === "numbers" && !CITED.test(q.evidence) && !q.exhibits.length && !q.estimates.length) {
      problems.push(`${q.id} is a numbers question but has no sourced figure, chart or estimate under it. Put the research figures and charts inside the question they prove.`);
    }
    if (h.split(/(?<=[.!?])\s+/).filter(Boolean).length > 2) problems.push(`${q.id}'s headline is longer than two sentences. Keep it to the answer and its so-what; put detail in the evidence.`);
  }

  const qs = p.hypotheses.questions;
  const fromScore = (n: number) => (n >= 4 ? "High" : n === 3 ? "Med" : "Low");

  // Questions → hypotheses: each has a hypothesis, a validation point, limits, and a confidence that matches its score
  if (qs.length < 2 || qs.length > 5) problems.push(`Use 2–5 key questions (MECE); there are ${qs.length}.`);
  if (!p.hypotheses.mece_cut.trim()) problems.push("Say how the questions split the decision (MECE cut).");
  qs.forEach((q) => {
    if (!q.hypothesis.trim()) problems.push(`${q.id} has no hypothesis.`);
    if (!q.to_validate.trim()) problems.push(`${q.id}: say what we must show the client to validate it.`);
    if (!q.cannot_say.trim()) problems.push(`${q.id}: "what we can't say yet" is empty.`);
    else if (fromScore(q.evidence_score) !== q.confidence && q.cannot_say.length < 15)
      problems.push(`${q.id}: confidence ${q.confidence} doesn't match evidence score ${q.evidence_score} (${fromScore(q.evidence_score)}); explain why.`);
    q.sub_questions.forEach((sq) => {
      if (!sq.answer_criterion.trim()) problems.push(`${sq.id} has no "what would answer it".`);
    });
  });

  // Background stays brief and sourced
  if (!p.background.overview.trim()) problems.push("Background: add a short overview of the product.");
  p.background.facts.forEach((f) => {
    if (!f.source.trim()) problems.push(`Background fact "${f.topic}" has no source.`);
  });

  // Storyline
  const lines = p.executive_summary.filter((l) => l.trim()).length;
  if (lines < 4 || lines > 7) problems.push(`The executive summary should have 4–7 lines; it has ${lines}.`);

  // Estimates: triangulation rules
  qs.flatMap((q) => q.estimates).forEach((e) => {
    const built = e.approaches.filter((a) => a.buildable && a.low != null && a.high != null);
    if (e.approaches.length < 2) problems.push(`Estimate "${e.metric}" needs at least two approaches (or a "can't build" row).`);
    if (!(e.low <= e.mid && e.mid <= e.high)) problems.push(`Estimate "${e.metric}": range must be low ≤ mid ≤ high.`);
    const mids = built.map((a) => ((a.low as number) + (a.high as number)) / 2).filter((m) => m > 0);
    if (mids.length >= 2 && Math.max(...mids) / Math.min(...mids) > 1.5 && !e.divergence_note.trim())
      problems.push(`Estimate "${e.metric}": approaches diverge by more than 1.5× with no explanation.`);
    if (e.independence === "low" && e.confidence === "High") problems.push(`Estimate "${e.metric}": approaches aren't independent, so confidence can't be High.`);
    if (!e.cannot_say.trim()) problems.push(`Estimate "${e.metric}": "what we can't say yet" is empty.`);
  });

  // Exhibits: sourced and dated, plus ES chart/table rules that must be fixed (the rest shows on the exhibit)
  qs.forEach((q) =>
    q.exhibits.forEach((e) => {
      const frame = /to confirm with experts/i.test(e.note);
      if (!frame && (!e.source.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(e.accessed))) problems.push(`${q.id} exhibit "${e.title}" lacks a source or access date.`);
      for (const i of checkExhibit(e)) if (i.severity === "fix" && !/^(Source|Access date)$/.test(i.rule)) problems.push(`${q.id} exhibit "${e.title}": ${i.message}`);
    }),
  );

  // Gaps: every uncertain hypothesis is handed to the next screen; no named people
  qs.forEach((q) => {
    if (q.confidence !== "High" && !p.gaps.some((g) => g.q_id === q.id || `${g.gap} ${g.why_it_matters}`.toLowerCase().includes(q.id.toLowerCase()))) {
      problems.push(`${q.id} is ${q.confidence} confidence but has no gap listed.`);
    }
  });
  p.gaps.forEach((g, i) => {
    if (CONTACT.test(g.who_could_answer)) problems.push(`Gap ${i + 1}: "who could answer" contains a link or contact detail.`);
  });

  return { ok: problems.length === 0, problems };
}
