import { citationRegistry, numberCitations } from "./citations";
import type { Exhibit, Proposal } from "./schemas/proposal";

/**
 * One slide model for the proposal: the on-screen slide view and the PowerPoint export both
 * render this list, so what the consultant sees is what they download.
 * Order follows the consulting proposal format: title, summary, background, your challenge
 * (situation, complication and dilemmas | why us), one or more slides per hypothesis, what we'll validate, scope, team & fees.
 */

export type SlideTable = { columns: string[]; rows: string[][] };
export type Slide = {
  id: string;
  section: string; // e.g. "3. Initial hypotheses"
  title: string; // the so-what headline
  subtitle?: string;
  /** A short paragraph shown above the body (e.g. the product overview). */
  lead?: string;
  bullets?: string[];
  table?: SlideTable;
  /** Two-column layout: left/right blocks (e.g. client situation | why us). */
  left?: { heading: string; bullets?: string[]; table?: SlideTable };
  right?: { heading: string; bullets?: string[]; note?: string };
  exhibit?: Exhibit;
  /** No chart yet: the exhibit this slide will show once validated. */
  placeholder?: { title: string; missing: string };
  callout?: { label: string; value: string; note?: string; tone?: "high" | "med" | "low" };
  sources?: string[];
  sample?: boolean; // marked SAMPLE (team & fees)
};

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 1 : 0 });
const tone = (c: string) => (c === "High" ? "high" : c === "Med" ? "med" : "low") as "high" | "med" | "low";

export function proposalToSlides(p: Proposal, opts: { client?: string; date?: string } = {}): Slide[] {
  const slides: Slide[] = [];

  slides.push({ id: "title", section: "", title: p.title, subtitle: [opts.client, opts.date].filter(Boolean).join(" · ") || "Proposal draft" });

  if (p.executive_summary.length) {
    slides.push({ id: "summary", section: "Executive summary", title: "Executive summary", bullets: p.executive_summary.filter((l) => l.trim()) });
  }

  slides.push({
    id: "background",
    section: "1. Background",
    title: p.background.heading,
    subtitle: p.background.so_what,
    lead: p.background.overview || undefined,
    table: p.background.facts.length
      ? { columns: ["Topic", "Key fact"], rows: p.background.facts.map((f) => [f.topic, f.fact]) }
      : undefined,
    sources: [...new Set(p.background.facts.map((f) => f.source).filter(Boolean))],
  });

  const cs = p.client_situation;
  slides.push({
    id: "understanding",
    section: "2. Your challenge",
    title: cs.heading,
    subtitle: cs.so_what,
    lead: [cs.situation, cs.complication].filter(Boolean).join(" ") || undefined,
    left: {
      heading: cs.decision ? `The decision: ${cs.decision}` : "Dilemmas to settle",
      table: { columns: ["Dilemma", "What is at stake", "Tested in"], rows: cs.dilemmas.map((d) => [d.title, d.stake, d.tested_in.join(", ")]) },
    },
    right: cs.why_us?.length ? { heading: "Why us", bullets: cs.why_us } : undefined,
  });

  const reg = citationRegistry(p);
  p.hypotheses.questions.forEach((q) => {
    const est = q.estimates[0];
    const ev = numberCitations(q.evidence, reg);
    const first = q.exhibits[0];
    slides.push({
      id: `q-${q.id}`,
      section: `3. Initial hypotheses · ${q.id}`,
      title: q.hypothesis || q.question,
      subtitle: q.question,
      bullets: [ev.text, q.cannot_say ? `What we can't say yet: ${q.cannot_say}` : "", q.to_validate ? `To validate: ${q.to_validate}` : ""].filter(Boolean),
      exhibit: first,
      placeholder: !first && q.exhibit_suggestions[0] ? { title: q.exhibit_suggestions[0].title, missing: q.exhibit_suggestions[0].missing || q.to_validate } : undefined,
      callout: est
        ? { label: est.metric, value: `${fmt(est.low)}–${fmt(est.high)} ${est.unit}`, note: `Estimate · ${est.confidence} confidence`, tone: tone(est.confidence) }
        : { label: "Confidence", value: q.confidence, note: `Evidence ${q.evidence_score}/5`, tone: tone(q.confidence) },
      sources: [...new Set([...(first?.source ? [first.source] : []), ...ev.used.map((u) => `[${reg.number(u)}] ${u}`)])],
    });
    q.exhibits.slice(1).forEach((e, k) => {
      slides.push({ id: `q-${q.id}-x${k + 2}`, section: `3. Initial hypotheses · ${q.id}`, title: e.title, subtitle: q.hypothesis, exhibit: e, sources: e.source ? [e.source] : [] });
    });
  });

  const validate = p.hypotheses.questions.filter((q) => q.to_validate.trim());
  if (validate.length) {
    slides.push({
      id: "validate",
      section: "3. Initial hypotheses",
      title: "What we will validate",
      table: { columns: ["Question", "Hypothesis", "Confidence today", "What we need to show"], rows: validate.map((q) => [q.id, q.hypothesis, q.confidence, q.to_validate]) },
    });
  }

  const ap = p.approach;
  const mark = (b: boolean) => (b ? "●" : "");
  slides.push({
    id: "scope",
    section: "4. Scope of work",
    title: ap.heading,
    subtitle: ap.so_what,
    table: { columns: ["Question", "Desk", "Expert calls", "Survey", "Site visits"], rows: ap.matrix.map((m) => [m.q_id, mark(m.desk), mark(m.expert_calls), mark(m.survey), mark(m.site_visits)]) },
    left: ap.schedule.length ? { heading: "Workplan", table: { columns: ["Week", "Activities", "Milestone"], rows: ap.schedule.map((s) => [s.week, s.activities, s.milestone]) } } : undefined,
  });

  const tf = p.team_fees;
  slides.push({
    id: "team-fees",
    section: "5. Team & fees",
    title: tf.heading,
    subtitle: tf.so_what,
    sample: true,
    left: { heading: "Team", table: { columns: ["Role", "Responsibilities"], rows: tf.team.map((t) => [t.role, t.description]) } },
    table: {
      columns: ["Item", "Qty", `Unit price (${tf.currency})`, `Amount (${tf.currency})`],
      rows: [...tf.fees.map((f) => [f.item, fmt(f.quantity), fmt(f.unit_price), fmt(f.amount)]), ["Total", "", "", fmt(tf.total)]],
    },
    bullets: tf.conditions,
  });

  return slides;
}
