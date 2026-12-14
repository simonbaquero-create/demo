import type { ExpertCallsPlan } from "./schemas/expert-calls";
import type { CheckResult } from "./proposal-checks";

const CONTACT = /(https?:\/\/|www\.|linkedin\.com|@[a-z0-9-]+\.[a-z]{2,}|\+?\d[\d\s().-]{8,}\d)/i;

/** Checks the plan against the skill's rules and the profiles the searches actually returned. */
export function checkExpertCalls(plan: ExpertCallsPlan, knownRefs: Set<string>, gapCount: number): CheckResult {
  const problems: string[] = [];
  const n = plan.experts.length;
  if (n && (n < 5 || n > 10)) problems.push(`Propose 5–10 experts; there are ${n}.`);
  const seen = new Set<string>();
  for (const e of plan.experts) {
    if (!knownRefs.has(e.ref)) problems.push(`Expert ${e.ref} isn't from this run's searches.`);
    if (seen.has(e.ref)) problems.push(`Expert ${e.ref} is listed twice.`);
    seen.add(e.ref);
    if (CONTACT.test([e.title, e.company, e.why_relevant, ...e.questions].join(" "))) problems.push(`Expert ${e.ref} contains a link or contact detail.`);
    for (const g of e.gap_ids) if (g < 1 || g > gapCount) problems.push(`Expert ${e.ref} refers to gap ${g}, which doesn't exist.`);
  }
  const covered = new Set([...plan.experts.flatMap((e) => e.gap_ids), ...plan.segments.flatMap((s) => s.gap_ids)]);
  if (n && plan.uncovered_gaps.length === 0) {
    for (let g = 1; g <= gapCount; g++) if (!covered.has(g)) problems.push(`Gap ${g} has no expert and isn't listed as uncovered.`);
  }
  if (plan.call_plan.recommended_calls > n && n) problems.push(`${plan.call_plan.recommended_calls} calls recommended but only ${n} experts proposed.`);
  return { ok: problems.length === 0, problems };
}
