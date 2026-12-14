import type { Proposal } from "../schemas/proposal";

/** A small valid proposal used only by tests and screenshots. Not shown in the app. */
export const sampleProposal: Proposal = {
  title: "Cobot market entry in Vietnam: where to play",
  language: "en",
  executive_summary: [
    "Your client must choose where to enter Vietnam's cobot market first.",
    "Robot installations reached about 3,800 units in 2023 [IFR]; cobots are an estimated 10–20% of them.",
    "Food & packaging likely leads cobot demand, but this rests on export trends only (hypothesis).",
    "Integrators, not price, appear to decide wins, so channel choice comes before pricing.",
    "We propose four weeks: desk research to frame the market, then expert calls to test the hypotheses.",
  ],
  background: {
    tag: "Public", heading: "Vietnam's cobot demand is concentrated in two export segments",
    so_what: "Food & packaging and footwear & garments account for most early cobot demand, so entry should start there.",
    mece_cut: "end-user segment",
    exhibits: [{
      kind: "bar", title: "Industrial robot installations, Vietnam", unit: "units", year: "2021–2023",
      source: "IFR World Robotics 2024", accessed: "2026-12-14", categories: ["2021", "2022", "2023"],
      series: [{ name: "Installations", values: [3100, 3500, 3800] }], columns: [], rows: [], note: "",
    }],
    exhibit_suggestions: [
      { title: "Food & packaging takes most cobot orders", kind: "bar", argues: "Where to enter first", data_status: "partial", uses: "IFR installations by end user", missing: "Cobot share by segment" },
      { title: "Integrators decide which brand wins", kind: "table", argues: "Channel before price", data_status: "needs_experts", uses: "Player × channel structure", missing: "Integrator brand mix from interviews" },
      { title: "Robot installations keep rising", kind: "line", argues: "The market is growing", data_status: "ready", uses: "IFR 2021–2023", missing: "" },
    ],
    estimates: [{
      metric: "Cobot installations, Vietnam", definition: "New cobot units installed, 2023, all end users", unit: "units",
      approaches: [
        { name: "top-down", method: "All robot installs × cobot share", inputs: "3,800 installs [IFR 2024] × 10–20% share [research-firm estimate]", buildable: true, low: 380, high: 760 },
        { name: "bottom-up", method: "Sum of top brands' Vietnam shipments", inputs: "Brand shipments not public", buildable: false, low: null, high: null },
      ],
      low: 380, mid: 570, high: 760, independence: "high", divergence_note: "",
      most_sensitive_input: "Cobot share of installations", confidence: "Low",
      cannot_say: "Only one approach can be built; the cobot share rests on one research-firm estimate.",
    }],
    to_confirm_with_experts: ["Share of cobots within installations"],
  },
  client_situation: { tag: "Gap", heading: "What we know about the client", so_what: "The client sells via one partner today.",
    rows: [{ label: "Current channel", value: "Partner sales", status: "from_intake" }, { label: "Revenue in Vietnam", value: "Not shared", status: "gap" }] },
  key_questions: { tag: "Public + Arches", heading: "Three questions decide the entry", so_what: "Answering these tells the client where and how to play.",
    questions: [{ id: "Q1", text: "Which segments buy cobots?", sub_questions: [{ id: "Q1.1", text: "How big is each segment?", issue_type: "numbers", answer_criterion: "Desk: installation statistics by end user; Interview: cobot share by segment", main_source: "both" }] }] },
  hypotheses: { tag: "Arches", heading: "Starting hypotheses", so_what: "Integrators, not price, decide wins.",
    rows: [{ q_id: "Q1", hypothesis: "Food & packaging leads demand", evidence: "Export growth", evidence_source: "Public", evidence_score: 3, confidence: "Med", cannot_say: "Export growth is a proxy; no data on cobot orders by segment.", expert_validation: "Order volumes by segment" }] },
  approach: { tag: "Gap", heading: "Four weeks, desk then experts", so_what: "Desk research frames the market; 6 expert calls test the hypotheses.",
    matrix: [{ q_id: "Q1", desk: true, expert_calls: true, survey: false, site_visits: false }], phases: ["Desk", "Expert calls", "Synthesis"],
    schedule: [{ week: "Week 1", activities: "Desk research", milestone: "Kickoff" }], expert_calls_total: 6, to_confirm: ["Start date"] },
  team_fees: { tag: "Your team", heading: "Team & fees (SAMPLE)", so_what: "SAMPLE: placeholder team and fees.",
    team: [{ role: "Project lead", description: "Owns the storyline" }], currency: "USD",
    fees: [{ item: "Expert calls", kind: "expert_calls", description: "60-min calls", quantity: 6, unit_price: 800, amount: 4800 },
      { item: "Desk research", kind: "other", description: "Market model", quantity: 1, unit_price: 6000, amount: 6000 }],
    total: 10800, conditions: ["Valid 30 days"] },
  rework_suggestions: ["Focus the hypotheses on footwear", "Shorten the workplan to 3 weeks", "Add a competitor landscape table"],
  gaps: [
    { section: "background", gap: "Share of cobots within robot installations", why_it_matters: "Market size can't be stated for cobots alone", who_could_answer: "Sales manager at a cobot integrator in Vietnam" },
    { section: "hypotheses", gap: "Q1: whether food & packaging really leads cobot orders", why_it_matters: "The recommended entry segment rests on it", who_could_answer: "Plant manager at a food packaging company in southern Vietnam" },
  ],
};
