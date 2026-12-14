import { z } from "zod";

/**
 * Screen 3: Arches proposes expert calls to the consultant so they can close the gaps in their
 * proposal before sending it. Built by the research-desk-expert-calls skill from Crustdata search.
 */

export const SegmentRole = z.enum(["customer", "buyer", "maker", "supplier", "distributor", "competitor", "regulator", "other"]);

export const ExpertCallsPlan = z.object({
  headline: z.string().describe("So-what for the consultant: what these calls let them say in the proposal"),
  pitch: z.string().describe("2-3 sentences on why a few calls now make the proposal stronger; specific to their gaps, not generic"),
  segments: z.array(
    z.object({
      name: z.string().describe("e.g. 'Food packaging plant managers (customer)'"),
      role: SegmentRole,
      why: z.string().describe("Which gaps this vantage point answers and why"),
      search_query: z.string().describe("The plain-language query sent to Crustdata"),
      matches_found: z.number().int().describe("total_count Crustdata reported, 0 if unknown"),
      gap_ids: z.array(z.number().int()).describe("1-based numbers of the gaps this segment covers"),
    }),
  ),
  experts: z
    .array(
      z.object({
        ref: z.string().describe("The ref crustdata_search returned, e.g. 'S1-07'. Never invent one"),
        segment: z.string().describe("Segment name, as above"),
        title: z.string(),
        company: z.string(),
        location: z.string(),
        tenure: z.string().describe("e.g. 'in role since 2019'"),
        fit: z.string().describe("Crustdata fit: strong / possible / weak"),
        why_relevant: z.string().describe("One or two lines tied to specific gaps"),
        gap_ids: z.array(z.number().int()),
        questions: z.array(z.string()).describe("2-3 questions this expert would answer on a call"),
      }),
    )
    .describe("The 5-10 most relevant profiles across segments, best first"),
  call_plan: z.object({
    recommended_calls: z.number().int(),
    minutes_per_call: z.number().int(),
    timing: z.string().describe("e.g. 'Calls this week, findings in your proposal by Friday'"),
  }),
  refine_suggestions: z
    .array(z.string())
    .max(4)
    .describe("3-4 one-click refinements the consultant may want, specific to this plan (e.g. 'Add a buyer from a beverage bottler'); under ~10 words each"),
  uncovered_gaps: z.array(z.string()).describe("Gaps no profile covers well, and what custom recruiting would target"),
});
export type ExpertCallsPlan = z.infer<typeof ExpertCallsPlan>;

export const expertCallsJsonSchema = z.toJSONSchema(ExpertCallsPlan, { target: "draft-7" });
