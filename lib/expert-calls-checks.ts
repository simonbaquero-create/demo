import type { ExpertCallsPlan } from "./schemas/expert-calls";
import type { CheckResult } from "./proposal-checks";

const CONTACT = /(https?:\/\/|www\.|linkedin\.com|@[a-z0-9-]+\.[a-z]{2,}|\+?\d[\d\s().-]{8,}\d)/i;

/** Checks the plan against the skill's rules and the profiles the searches actually returned. */
export function checkExpertCalls(plan: ExpertCallsPlan, knownRefs: Set<string>, gapCount: number): CheckResult {
  const problems: string[] = [];
  const n = plan.experts.length;
  if (n && (n < 5 || n > 10)) problems.push(`Propose 5–10 experts; there are ${n}.`);
  const listed = new Set<string>();
  for (const e of plan.experts) {
    if (!knownRefs.has(e.ref)) problems.push(`Expert ${e.ref} isn't from this run's searches.`);
    if (listed.has(e.ref)) problems.push(`Expert ${e.ref} is listed twice.`);
    listed.add(e.ref);
    if (CONTACT.test([e.title, e.company, e.why_relevant].join(" "))) problems.push(`Expert ${e.ref} contains a link or contact detail.`);
  }
  const inProfiles = new Set(plan.profiles.flatMap((p) => p.gap_ids));
  for (let g = 1; g <= gapCount; g++) if (plan.profiles.length && !inProfiles.has(g)) problems.push(`Gap ${g} isn't covered by any expert profile.`);
  for (const p of plan.profiles) for (const r of p.expert_refs) if (!listed.has(r)) problems.push(`Profile "${p.label}" names expert ${r}, who isn't in the expert list.`);
  const planned = new Set(plan.gap_plans.map((g) => g.gap_id));
  for (let g = 1; g <= gapCount; g++) if (!planned.has(g)) problems.push(`Gap ${g} has no plan.`);
  for (const g of plan.gap_plans) {
    if (g.gap_id < 1 || g.gap_id > gapCount) problems.push(`Plan refers to gap ${g.gap_id}, which doesn't exist.`);
    if (g.questions.filter((q) => q.trim()).length < 2) problems.push(`Gap ${g.gap_id}: draft at least 2 questions.`);
    if (!g.target_profile.trim()) problems.push(`Gap ${g.gap_id}: say who we will ask.`);
    for (const r of g.expert_refs) if (!listed.has(r)) problems.push(`Gap ${g.gap_id} names expert ${r}, who isn't in the expert list.`);
  }
  return { ok: problems.length === 0, problems };
}
