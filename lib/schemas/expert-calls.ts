import { z } from "zod";

/**
 * Screen 3: for each gap in the consultant's proposal, Arches proposes how to close it
 * (AI interview, B2B survey or expert call), drafts the questions from the hypotheses, and says
 * who it will ask, backed by Crustdata search. Built by the research-desk-expert-calls skill.
 */

export const Method = z.enum(["ai_interview", "b2b_survey", "expert_call"]);
export type Method = z.infer<typeof Method>;

export const ExpertCallsPlan = z.object({
  headline: z.string().describe("So-what for the consultant: what closing these gaps lets them say"),
  pitch: z.string().describe("2-3 sentences on why closing the gaps now makes the proposal stronger; specific, no hype"),
  gap_plans: z.array(
    z.object({
      gap_id: z.number().int().describe("1-based number from the proposal's gaps list"),
      gap: z.string().describe("The gap, restated briefly"),
      recommended_method: Method,
      why_method: z.string().describe("One line: why this method fits this gap"),
      questions: z.array(z.string()).describe("2-4 draft questions from the hypotheses; ask for facts, don't lead"),
      target_profile: z.string().describe("Who we will ask: role + company type + geography"),
      search_query: z.string().describe("The plain-language query sent to Crustdata for this profile"),
      matches_found: z.number().int().describe("total_count Crustdata reported, 0 if not searched"),
      expert_refs: z.array(z.string()).describe("Best 1-3 refs for this gap, from the experts list (for an expert call)"),
      lands_in: z.string().describe("Where results update the proposal, e.g. 'Section 3 · Q1 hypothesis'"),
    }),
  ),
  profiles: z
    .array(
      z.object({
        label: z.string().describe("The expert type, e.g. 'Ortho-k product or marketing managers at Japanese lens makers'"),
        gap_ids: z.array(z.number().int()).describe("Every gap this type of expert can close; aim for several per profile"),
        expert_refs: z.array(z.string()).describe("Refs from the experts list who fit this profile; empty if none found"),
        matches_found: z.number().int().describe("Crustdata total_count for this profile's search, 0 if none"),
        custom_recruit: z.boolean().describe("true if search found no good fit: Arches must recruit this type"),
        why: z.string().describe("One line: why this vantage point can answer these gaps"),
        screening_questions: z
          .array(z.string())
          .max(4)
          .describe("2-3 screening questions specific to this proposal that confirm a candidate really has the needed experience (answered before booking)"),
      }),
    )
    .describe("2-5 expert profiles that together cover every gap, each covering as many gaps as it credibly can"),
  experts: z
    .array(
      z.object({
        ref: z.string().describe("The ref crustdata_search returned, e.g. 'S1-07'. Never invent one"),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        tenure: z.string().describe("e.g. 'in role since 2019'"),
        fit: z.string().describe("Crustdata fit: strong / possible / weak"),
        why_relevant: z.string().describe("One or two lines tied to specific gaps"),
        gap_ids: z.array(z.number().int()),
        work_history: z
          .array(z.object({ title: z.string(), company: z.string(), period: z.string(), current: z.boolean() }))
          .describe("Copy the roles crustdata_search returned for this ref, unchanged (the server re-applies them)"),
        highlights: z
          .array(z.string())
          .max(8)
          .describe("Short terms from this person's titles/companies that make them relevant (e.g. 'ortho-k', 'Menicon', 'product manager')"),
      }),
    )
    .describe("The 5-10 most relevant profiles across all gaps, best first"),
  refine_suggestions: z
    .array(z.string())
    .max(4)
    .describe("3-4 one-click refinements the consultant may want, specific to this plan; under ~10 words each"),
  uncovered_gaps: z.array(z.string()).describe("Gaps no profile covers well, and what custom recruiting would target"),
});
export type ExpertCallsPlan = z.infer<typeof ExpertCallsPlan>;

export const expertCallsJsonSchema = z.toJSONSchema(ExpertCallsPlan, { target: "draft-7" });

/** The consultant's decision per gap (not model output). */
export const GapChoice = z.object({
  method: Method,
  status: z.enum(["in_workplan", "sent"]),
  at: z.string(),
  refs: z.array(z.string()),
});
export type GapChoice = z.infer<typeof GapChoice>;
