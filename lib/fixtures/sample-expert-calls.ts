import type { ExpertCallsPlan } from "../schemas/expert-calls";
import type { Candidate } from "../store/projects";

/** Test and screenshot data only. Profiles are invented placeholders, not real people. */
const mk = (ref: string, segment: string, title: string, company: string, location: string, fit: string, gap_ids: number[], why: string, questions: string[]) => ({
  ref, segment, title, company, location, tenure: "in role since 2020", fit, why_relevant: why, gap_ids, questions,
});

export const sampleExpertCalls: ExpertCallsPlan = {
  headline: "Five calls turn your two open gaps into evidence your client can rely on",
  pitch: "Your entry recommendation rests on food & packaging leading cobot demand, and on a market size public data can't split out. Plant managers and integrators see the orders first-hand; a few 45-minute calls this week let you state both with confidence.",
  segments: [
    { name: "Food packaging plant managers", role: "customer", why: "See which lines get automated and why", search_query: "plant managers at food packaging factories in Vietnam who automated packing lines", matches_found: 214, gap_ids: [2] },
    { name: "Cobot integrators", role: "distributor", why: "Know cobot vs industrial robot order mix", search_query: "sales managers at robot system integrators in Vietnam", matches_found: 96, gap_ids: [1, 2] },
    { name: "Procurement leads", role: "buyer", why: "Decide budgets and supplier choice", search_query: "procurement managers buying automation equipment for factories in Vietnam", matches_found: 158, gap_ids: [2] },
  ],
  experts: [
    mk("S2-01", "Cobot integrators", "Sales Director", "Regional automation integrator", "Ho Chi Minh City, Vietnam", "strong", [1, 2], "Sells both cobots and industrial arms; can size the cobot share of installs.", ["What share of your 2024 robot orders were cobots?", "Which segments order most?"]),
    mk("S1-03", "Food packaging plant managers", "Plant Manager", "Food packaging manufacturer", "Binh Duong, Vietnam", "strong", [2], "Ran a packing-line automation project in 2024.", ["Why cobots rather than fixed automation?", "What payback did you require?"]),
    mk("S2-04", "Cobot integrators", "Head of Applications", "Japanese robot distributor", "Hanoi, Vietnam", "possible", [1], "Covers northern Vietnam installs across segments.", ["How fast is cobot demand growing in the north?"]),
    mk("S3-02", "Procurement leads", "Procurement Manager", "Beverage bottler", "Dong Nai, Vietnam", "strong", [2], "Approves automation capex across three plants.", ["Who signs off on cobot purchases?", "How do you compare suppliers?"]),
    mk("S1-07", "Food packaging plant managers", "Operations Director", "Snack food producer", "Long An, Vietnam", "possible", [2], "Evaluating cobots for palletising in 2025.", ["What's holding back adoption?"]),
  ],
  call_plan: { recommended_calls: 5, minutes_per_call: 45, timing: "Calls this week; findings in your proposal before you send it." },
  refine_suggestions: ["Add a buyer from a beverage bottler", "Only people in Ho Chi Minh City", "More integrators, fewer plant managers"],
  uncovered_gaps: [],
};

export const sampleCandidates: Record<string, Candidate> = Object.fromEntries(
  sampleExpertCalls.experts.map((e) => [e.ref, { crustdata_id: `demo-${e.ref}`, segment_query: "", title: e.title, company: e.company, location: e.location, current_since: "2020-01-01", fit: e.fit }]),
);
