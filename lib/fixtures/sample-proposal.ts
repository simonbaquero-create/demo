import type { Proposal } from "../schemas/proposal";

/** A small valid proposal used only by tests and screenshots. Not shown in the app. */
export const sampleProposal: Proposal = {
  title: "Cobot market entry in Vietnam: where to play",
  language: "en",
  background: {
    tag: "Public", heading: "Vietnam's cobot demand is concentrated in two export segments",
    so_what: "Food & packaging and footwear & garments account for most early cobot demand, so entry should start there.",
    mece_cut: "end-user segment",
    exhibits: [{
      kind: "bar", title: "Industrial robot installations, Vietnam", unit: "units", year: "2021–2023",
      source: "IFR World Robotics 2024", accessed: "2026-12-14", categories: ["2021", "2022", "2023"],
      series: [{ name: "Installations", values: [3100, 3500, 3800] }], columns: [], rows: [], note: "",
    }],
    to_confirm_with_experts: ["Share of cobots within installations"],
  },
  client_situation: { tag: "Gap", heading: "What we know about the client", so_what: "The client sells via one partner today.",
    rows: [{ label: "Current channel", value: "Partner sales", status: "from_intake" }, { label: "Revenue in Vietnam", value: "Not shared", status: "gap" }] },
  key_questions: { tag: "Public + Arches", heading: "Three questions decide the entry", so_what: "Answering these tells the client where and how to play.",
    questions: [{ id: "Q1", text: "Which segments buy cobots?", sub_questions: [{ id: "Q1.1", text: "How big is each segment?", main_source: "desk" }] }] },
  hypotheses: { tag: "Arches", heading: "Starting hypotheses", so_what: "Integrators, not price, decide wins.",
    rows: [{ q_id: "Q1", hypothesis: "Food & packaging leads demand", evidence: "Export growth", evidence_source: "Public", confidence: "Med", expert_validation: "Order volumes by segment" }] },
  approach: { tag: "Gap", heading: "Four weeks, desk then experts", so_what: "Desk research frames the market; 6 expert calls test the hypotheses.",
    matrix: [{ q_id: "Q1", desk: true, expert_calls: true, survey: false, site_visits: false }], phases: ["Desk", "Expert calls", "Synthesis"],
    schedule: [{ week: "Week 1", activities: "Desk research", milestone: "Kickoff" }], expert_calls_total: 6, to_confirm: ["Start date"] },
  team_fees: { tag: "Your team", heading: "Team & fees (SAMPLE)", so_what: "SAMPLE: placeholder team and fees.",
    team: [{ role: "Project lead", description: "Owns the storyline" }], currency: "USD",
    fees: [{ item: "Expert calls", kind: "expert_calls", description: "60-min calls", quantity: 6, unit_price: 800, amount: 4800 },
      { item: "Desk research", kind: "other", description: "Market model", quantity: 1, unit_price: 6000, amount: 6000 }],
    total: 10800, conditions: ["Valid 30 days"] },
  gaps: [
    { section: "background", gap: "Share of cobots within robot installations", why_it_matters: "Market size can't be stated for cobots alone", who_could_answer: "Sales manager at a cobot integrator in Vietnam" },
    { section: "hypotheses", gap: "Q1: whether food & packaging really leads cobot orders", why_it_matters: "The recommended entry segment rests on it", who_could_answer: "Plant manager at a food packaging company in southern Vietnam" },
  ],
};
