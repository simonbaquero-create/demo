import { z } from "zod";

/**
 * The consultant's proposal to their client, as the research-desk-proposal skill defines it:
 * 6 sections plus the list of gaps that the next screen turns into proposed expert calls.
 */

export const SourceTag = z.enum(["Public", "Arches", "Public + Arches", "Gap", "Your team"]);
export type SourceTag = z.infer<typeof SourceTag>;

const SectionBase = {
  tag: SourceTag,
  heading: z.string(),
  so_what: z.string().describe("1-2 line conclusion with the client's benefit as subject, not a topic label"),
};

export const Exhibit = z.object({
  kind: z.enum(["bar", "line", "stacked_bar", "table"]),
  title: z.string(),
  unit: z.string().describe("e.g. 'USD million', 'units', '% of total'; empty for tables without numbers"),
  year: z.string().describe("Year or period the figures refer to"),
  source: z.string().describe("Publisher and document; a URL if available"),
  accessed: z.string().describe("Access date, YYYY-MM-DD"),
  categories: z.array(z.string()).describe("Charts: x-axis labels. Tables: leave empty"),
  series: z
    .array(z.object({ name: z.string(), values: z.array(z.number().nullable()) }))
    .describe("Charts: one entry per series, one value per category. Tables: leave empty"),
  columns: z.array(z.string()).describe("Tables: column headers. Charts: leave empty"),
  rows: z.array(z.array(z.string())).describe("Tables: rows of cells. Charts: leave empty"),
  note: z.string().describe("Caveats: ranges when sources disagree, figures older than ~2 years; empty if none"),
});
export type Exhibit = z.infer<typeof Exhibit>;

export const Estimate = z.object({
  metric: z.string().describe("e.g. 'Cobot installations, Vietnam'"),
  definition: z.string().describe("Basis (units/value, shipments/retail, tax), year, scope, what is in and out"),
  unit: z.string(),
  approaches: z.array(
    z.object({
      name: z.string().describe("top-down / bottom-up / ratio / …"),
      method: z.string().describe("The calculation in words, with conversion factors"),
      inputs: z.string().describe("Inputs with their sources"),
      buildable: z.boolean().describe("false if inputs are missing; say which in inputs"),
      low: z.number().nullable(),
      high: z.number().nullable(),
    }),
  ),
  low: z.number(),
  mid: z.number(),
  high: z.number(),
  independence: z.enum(["high", "low"]).describe("low if approaches share the same input"),
  divergence_note: z.string().describe("Why approaches differ; required when they diverge by more than 1.5x"),
  most_sensitive_input: z.string(),
  confidence: z.enum(["High", "Med", "Low"]),
  cannot_say: z.string().describe("What we can't say yet"),
});
export type Estimate = z.infer<typeof Estimate>;

export const Proposal = z.object({
  title: z.string(),
  language: z.string().describe("Client language, e.g. 'en'"),
  executive_summary: z
    .array(z.string())
    .describe("4-7 lines telling the story in order (question → answer → evidence → implication); Low-confidence lines worded as hypotheses"),
  background: z.object({
    ...SectionBase,
    mece_cut: z.string().describe("The single cut used across all charts, e.g. 'value chain stages'"),
    exhibits: z.array(Exhibit),
    exhibit_suggestions: z
      .array(
        z.object({
          title: z.string().describe("A so-what title for the exhibit, e.g. 'Food & packaging takes most cobot orders'"),
          kind: z.enum(["bar", "stacked_bar", "line", "table"]),
          argues: z.string().describe("What it would convince the client of, in one line"),
          data_status: z.enum(["ready", "partial", "needs_experts"]).describe("ready: figures found; partial: some figures or a range; needs_experts: structure only until experts fill it"),
          uses: z.string().describe("Which figures or sources it would draw on"),
          missing: z.string().describe("What's missing for a complete version; empty if ready"),
        }),
      )
      .describe("3-5 exhibits the consultant could add to make the pitch more convincing, including ones that depend on gaps"),
    estimates: z.array(Estimate).describe("Triangulated estimates (synthesis methods §4); empty if official sources give the figures directly"),
    to_confirm_with_experts: z.array(z.string()),
  }),
  client_situation: z.object({
    ...SectionBase,
    rows: z.array(
      z.object({
        label: z.string(),
        value: z.string(),
        status: z.enum(["from_intake", "public", "gap"]),
      }),
    ),
  }),
  key_questions: z.object({
    ...SectionBase,
    questions: z.array(
      z.object({
        id: z.string().describe("Q1, Q2…"),
        text: z.string(),
        sub_questions: z.array(
          z.object({
            id: z.string().describe("Q1.1, Q1.2…"),
            text: z.string(),
            issue_type: z.enum(["numbers", "regulation", "judgement"]),
            answer_criterion: z.string().describe("What would answer it, starting with the first source: 'Interview: …' / 'Desk: …'"),
            main_source: z.enum(["desk", "expert interview", "both"]),
          }),
        ),
      }),
    ),
  }),
  hypotheses: z.object({
    ...SectionBase,
    rows: z.array(
      z.object({
        q_id: z.string(),
        hypothesis: z.string(),
        evidence: z.string(),
        evidence_source: z.string(),
        evidence_score: z.number().int().min(0).max(5).describe("Synthesis methods §2 table: strongest item per evidence kind; cap 2 if sources conflict"),
        confidence: z.enum(["High", "Med", "Low"]).describe("4-5 High, 3 Med, 1-2 Low unless explained in cannot_say"),
        cannot_say: z.string().describe("What we can't say yet; never empty"),
        expert_validation: z.string().describe("What an expert must validate"),
      }),
    ),
  }),
  approach: z.object({
    ...SectionBase,
    matrix: z.array(
      z.object({
        q_id: z.string(),
        desk: z.boolean(),
        expert_calls: z.boolean(),
        survey: z.boolean(),
        site_visits: z.boolean(),
      }),
    ),
    phases: z.array(z.string()).describe("In order, shown as chevrons"),
    schedule: z.array(
      z.object({
        week: z.string().describe("e.g. 'Week 1 (Jan 5)'"),
        activities: z.string(),
        milestone: z.string().describe("Kickoff, interim, final, or empty"),
      }),
    ),
    expert_calls_total: z.number().int(),
    to_confirm: z.array(z.string()).describe("Dates or scope the client must confirm"),
  }),
  team_fees: z.object({
    ...SectionBase,
    team: z.array(z.object({ role: z.string(), description: z.string() })),
    currency: z.string(),
    fees: z.array(
      z.object({
        item: z.string(),
        kind: z.enum(["expert_calls", "other"]),
        description: z.string(),
        quantity: z.number(),
        unit_price: z.number(),
        amount: z.number(),
      }),
    ),
    total: z.number(),
    conditions: z.array(z.string()),
  }),
  rework_suggestions: z
    .array(z.string())
    .max(4)
    .describe("3-4 one-click changes the consultant is likely to want, specific to this draft (e.g. 'Focus the hypotheses on footwear'); under ~10 words each"),
  gaps: z
    .array(
      z.object({
        section: z.enum(["background", "client_situation", "key_questions", "hypotheses", "approach", "team_fees"]),
        gap: z.string().describe("What is missing or unverified, stated precisely"),
        why_it_matters: z.string().describe("What the proposal can't say until this is closed"),
        who_could_answer: z.string().describe("Kind of person, by role and industry; never a named person"),
      }),
    )
    .describe("Every gap expert calls could close; the next screen proposes calls from this list"),
});
export type Proposal = z.infer<typeof Proposal>;

export const proposalJsonSchema = z.toJSONSchema(Proposal, { target: "draft-7" });

export const SECTION_ORDER = [
  ["background", "1. Background & market"],
  ["client_situation", "2. Client situation"],
  ["key_questions", "3. Key questions"],
  ["hypotheses", "4. Initial hypotheses"],
  ["approach", "5. Approach & workplan"],
  ["team_fees", "6. Team & fees"],
] as const;
