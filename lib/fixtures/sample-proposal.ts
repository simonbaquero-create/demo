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
    "We propose four weeks: desk research to frame the market, then expert insights to test the hypotheses.",
  ],
  background: {
    tag: "Public", heading: "Cobots in Vietnam: early, export-driven adoption",
    so_what: "Cobots are a small but growing share of Vietnam's robot installations, sold mostly through integrators.",
    overview: "Collaborative robots (cobots) work alongside people without safety cages. In Vietnam they are used mainly for packing, palletising and machine tending in export factories.",
    facts: [
      { topic: "Market size", fact: "About 3,800 industrial robots were installed in Vietnam in 2023.", source: "IFR World Robotics 2024", accessed: "2026-12-14" },
      { topic: "How it's sold", fact: "Most brands sell through local system integrators rather than direct.", source: "Trade press, 2025", accessed: "2026-12-14" },
      { topic: "Recent news", fact: "Government incentives for automation in export manufacturing were extended in 2025.", source: "Government decree, 2025", accessed: "2026-12-14" },
    ],
  },
  client_situation: {
    tag: "Public", heading: "You must pick a first segment and a route before the window closes", so_what: "Two choices decide whether Vietnam pays back: which buyers to win first and how to reach them.",
    situation: "You sell plug-and-play cobots through one partner and have no direct presence in Vietnam yet.",
    complication: "Local demand for automation is rising and rival brands are signing integrators now, so a late start means entering through someone else's channel.",
    decision: "Which segment to enter first, and through which channel.",
    dilemmas: [
      { id: "D1", title: "Winning one segment first builds a reference quickly, but spreading across segments protects you from a weak buyer base", stake: "A wrong first segment delays your reference customers by a year.", tested_in: ["Q1"] },
      { id: "D2", title: "Integrators reach buyers fast but own the relationship, while direct sales keep control at a much higher cost", stake: "The wrong channel locks in margin and customer access for years.", tested_in: ["Q2"] },
    ],
    why_us: ["SAMPLE: Market-entry work for industrial equipment makers in Southeast Asia", "SAMPLE: Access to plant managers and integrators through our network"],
  },
  hypotheses: {
    tag: "Public + Arches", heading: "Two questions decide where to enter",
    so_what: "If food & packaging leads demand and integrators decide wins, you should enter food & packaging through integrators.",
    mece_cut: "Where demand is (segment) → how buyers choose (channel)",
    questions: [
      {
        id: "Q1", question: "Which segment should you enter first?", issue_type: "numbers",
        hypothesis: "Food & packaging leads cobot demand, so you should start there.",
        sub_questions: [{ id: "Q1.1", text: "How many cobots does each segment buy?", answer_criterion: "Desk: installations by end user; Interview: cobot share by segment" }],
        evidence: "IFR shows installations rising to about 3,800 in 2023; export data points to food & packaging growth.",
        evidence_score: 3, confidence: "Med",
        exhibits: [{
          kind: "bar", title: "Robot installations keep rising in Vietnam", unit: "units", year: "2021–2023",
          source: "IFR World Robotics 2024", accessed: "2026-12-14", categories: ["2021", "2022", "2023"],
          series: [{ name: "Installations", values: [3100, 3500, 3800] }], columns: [], rows: [], note: "",
        }],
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
        exhibit_suggestions: [
          { title: "Food & packaging takes most cobot orders", kind: "bar", argues: "Where to enter first", data_status: "partial", uses: "IFR installations by end user", missing: "Cobot share by segment" },
        ],
        cannot_say: "Export growth is a proxy; no data on cobot orders by segment.",
        to_validate: "Cobot order volumes by segment from integrators.",
      },
      {
        id: "Q2", question: "Which channel wins buyers?", issue_type: "judgement",
        hypothesis: "Integrators, not price, decide which brand wins.",
        sub_questions: [{ id: "Q2.1", text: "Who chooses the cobot brand in a typical project?", answer_criterion: "Interview: integrators and plant managers" }],
        evidence: "Trade press describes integrator-led sales.", evidence_score: 1, confidence: "Low",
        exhibits: [], estimates: [],
        exhibit_suggestions: [
          { title: "Integrators decide which brand wins", kind: "table", argues: "Channel before price", data_status: "needs_experts", uses: "Player × channel structure", missing: "Integrator brand mix from interviews" },
        ],
        cannot_say: "Only trade press; no buyer evidence.",
        to_validate: "How plants pick brands and the integrators' role.",
      },
    ],
  },
  approach: {
    tag: "Gap", heading: "Four weeks, desk then experts", so_what: "Desk research frames the market; 6 expert calls test the hypotheses.",
    matrix: [{ q_id: "Q1", desk: true, expert_calls: true, survey: false, site_visits: false }, { q_id: "Q2", desk: false, expert_calls: true, survey: false, site_visits: false }],
    phases: ["Desk", "Expert calls", "Synthesis"],
    schedule: [{ week: "Week 1", activities: "Desk research", milestone: "Kickoff" }], expert_calls_total: 6, to_confirm: ["Start date"],
  },
  team_fees: {
    tag: "Your team", heading: "SAMPLE: A four-person team delivers this in six weeks for a fixed fee", so_what: "SAMPLE: placeholder team and fees.",
    team: [{ role: "Project lead", description: "Owns the storyline" }], currency: "USD",
    fees: [{ item: "Expert calls", kind: "expert_calls", description: "60-min calls", quantity: 6, unit_price: 800, amount: 4800 },
      { item: "Desk research", kind: "other", description: "Market model", quantity: 1, unit_price: 6000, amount: 6000 }],
    total: 10800, conditions: ["Valid 30 days"],
  },
  rework_suggestions: ["Focus the hypotheses on footwear", "Shorten the workplan to 3 weeks", "Add a competitor question"],
  consultant_questions: {
    items: [
      { id: "A1", question: "When does the board need the recommendation?", why: "Sets the length of the workplan and which gaps are urgent", options: ["Within 4 weeks", "Within 8 weeks", "No fixed date yet"], affects: ["approach"], answer: "", status: "open" },
      { id: "A2", question: "Which customer segments have you already chosen?", why: "Lets the hypotheses test those first", options: ["Electronics assembly", "Food and packaging", "Automotive parts", "None chosen yet"], affects: ["Q1"], answer: "", status: "open" },
    ],
    applied: false,
  },
  gaps: [
    { section: "hypotheses", q_id: "Q1", sub_id: "", gap: "Share of cobots within robot installations", why_it_matters: "Market size can't be stated for cobots alone", who_could_answer: "Sales manager at a cobot integrator in Vietnam", relevance: "High", online_data: "thin" },
    { section: "hypotheses", q_id: "Q2", sub_id: "", gap: "How plants choose a cobot brand", why_it_matters: "The channel recommendation rests on it", who_could_answer: "Plant manager at a food packaging company in southern Vietnam", relevance: "High", online_data: "none" },
  ],
};
