import { z } from "zod";

/**
 * The 7-section Research Desk proposal, as the research-desk-proposal skill defines it.
 * The skill holds the rules; this schema is the shape the screen renders.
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

export const Proposal = z.object({
  title: z.string(),
  language: z.string().describe("Client language, e.g. 'en'"),
  background: z.object({
    ...SectionBase,
    mece_cut: z.string().describe("The single cut used across all charts, e.g. 'value chain stages'"),
    exhibits: z.array(Exhibit),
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
        confidence: z.enum(["High", "Med", "Low"]),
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
  expert_sample: z.object({
    ...SectionBase,
    segments: z.array(
      z.object({
        name: z.string(),
        search_query: z.string().describe("The plain-language query sent to Crustdata"),
        q_ids: z.array(z.string()),
        planned_calls: z.number().int(),
        profiles_found: z.number().int().describe("Total matches Crustdata reported"),
        profiles: z.array(
          z.object({
            n: z.number().int().describe("Renumbered 1, 2, 3…"),
            title: z.string(),
            company: z.string().describe("Company or company type"),
            country: z.string(),
            tenure: z.string(),
            relevance: z.string().describe("One line tied to a Q number"),
          }),
        ),
        thin_results: z.boolean().describe("True if too few profiles: needs custom recruiting"),
      }),
    ),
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
});
export type Proposal = z.infer<typeof Proposal>;

export const proposalJsonSchema = z.toJSONSchema(Proposal, { target: "draft-7" });

export const SECTION_ORDER = [
  ["background", "1. Background & market"],
  ["client_situation", "2. Client situation"],
  ["key_questions", "3. Key questions"],
  ["hypotheses", "4. Initial hypotheses"],
  ["approach", "5. Approach & workplan"],
  ["expert_sample", "6. Expert sample"],
  ["team_fees", "7. Team & fees"],
] as const;
