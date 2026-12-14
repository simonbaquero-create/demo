import type { ExpertCallsPlan } from "../schemas/expert-calls";
import type { Candidate } from "../store/projects";

/** Test and screenshot data only. Profiles are invented placeholders, not real people. */
const mk = (ref: string, title: string, company: string, location: string, fit: string, gap_ids: number[], why: string) => ({
  ref, title, company, location, tenure: "in role since 2020", fit, why_relevant: why, gap_ids,
  work_history: [
    { title, company, period: "2020–now", current: true },
    { title: "Application Engineer, cobots", company: "Robot distributor", period: "2016–2020", current: false },
    { title: "Maintenance Engineer", company: "Packaging plant", period: "2012–2016", current: false },
  ],
  highlights: ["cobots", "Packaging", title.split(" ").slice(-1)[0]],
});

export const sampleExpertCalls: ExpertCallsPlan = {
  headline: "Two quick checks turn your open gaps into evidence your client can rely on",
  pitch: "Your entry recommendation rests on food & packaging leading cobot demand, and on a cobot share public data can't split out. Integrators and plant managers see both first-hand.",
  gap_plans: [
    {
      gap_id: 1, gap: "Share of cobots within robot installations", recommended_method: "ai_interview",
      why_method: "A directional share from several integrators is enough for a range.",
      questions: ["Of the robots you installed in 2024, roughly what share were cobots?", "Which end-user segments ordered the most cobots?", "How has that share changed since 2022?"],
      target_profile: "Sales and application managers at robot integrators and distributors in Vietnam",
      search_query: "sales managers at robot system integrators in Vietnam", matches_found: 96, expert_refs: ["S1-01", "S1-04"],
      lands_in: "Section 3 · Q1 (estimate)",
    },
    {
      gap_id: 2, gap: "Whether food & packaging really leads cobot orders", recommended_method: "expert_call",
      why_method: "Needs depth on why plants choose cobots, not just a count.",
      questions: ["Which packing or palletising tasks have you automated, and why with cobots?", "What payback did you need to approve it?", "What stopped other lines from being automated?"],
      target_profile: "Plant and operations managers at food and beverage packaging factories in southern Vietnam",
      search_query: "plant managers at food packaging factories in Vietnam who automated packing lines", matches_found: 214, expert_refs: ["S2-03", "S2-07", "S1-01"],
      lands_in: "Section 3 · Q1 hypothesis",
    },
  ],
  profiles: [
    { label: "Sales and application managers at robot integrators in Vietnam", gap_ids: [1, 2], expert_refs: ["S1-01", "S1-04"], matches_found: 96, custom_recruit: false, why: "They see order volumes by segment and how plants choose brands.", screening_questions: ["In the last 2 years, have you sold or installed cobots in Vietnam? Roughly how many?", "Which end-user segments were your cobot customers?"] },
    { label: "Plant and operations managers at food packaging factories", gap_ids: [2], expert_refs: ["S2-03", "S2-07", "S2-09"], matches_found: 214, custom_recruit: false, why: "They decide what to automate and why.", screening_questions: ["Have you led or approved a packing or palletising automation project since 2023?"] },
  ],
  experts: [
    mk("S1-01", "Sales Director", "Regional automation integrator", "Ho Chi Minh City, Vietnam", "strong", [1, 2], "Sells both cobots and industrial arms; can size the cobot share."),
    mk("S2-03", "Plant Manager", "Food packaging manufacturer", "Binh Duong, Vietnam", "strong", [2], "Ran a packing-line automation project in 2024."),
    mk("S1-04", "Head of Applications", "Japanese robot distributor", "Hanoi, Vietnam", "possible", [1], "Covers northern Vietnam installs across segments."),
    mk("S2-07", "Operations Director", "Snack food producer", "Long An, Vietnam", "possible", [2], "Evaluating cobots for palletising in 2025."),
    mk("S2-09", "Procurement Manager", "Beverage bottler", "Dong Nai, Vietnam", "strong", [2], "Approves automation capex across three plants."),
  ],
  refine_suggestions: ["Only people in Ho Chi Minh City", "Add a buyer from a beverage bottler", "Use a B2B survey for gap 1"],
  uncovered_gaps: [],
};

export const sampleCandidates: Record<string, Candidate> = Object.fromEntries(
  sampleExpertCalls.experts.map((e) => [e.ref, { crustdata_id: `demo-${e.ref}`, segment_query: "", title: e.title, company: e.company, location: e.location, current_since: "2020-01-01", fit: e.fit, history: e.work_history }]),
);
