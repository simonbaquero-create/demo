import { z } from "zod";

/**
 * The consultant's proposal to their client, as the research-desk-proposal skill defines it:
 * a short background, the client situation, then MECE questions → hypotheses with their supporting
 * exhibits and estimates, approach, team & fees, plus the gaps the next screen closes with expert insights.
 */

export const SourceTag = z.enum(["Public", "Arches", "Public + Arches", "Gap", "Your team"]);
export type SourceTag = z.infer<typeof SourceTag>;

const SectionBase = {
  tag: SourceTag,
  heading: z.string().describe("Action title: a complete sentence stating the section's takeaway, about 15 words or fewer, written to the reader ('you/your'); never a topic label like 'Market landscape'"),
  so_what: z.string().describe("1-2 line conclusion for the client, written to them ('you/your'), never 'the client'; not a topic label"),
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
      inputs: z.string().describe("Inputs, each figure followed by its source in square brackets, e.g. 'JPY 11.7tn [IQVIA, 2025] × 18.7% [Mordor, 2025]'"),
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

/** One dilemma the reader must settle before the hypotheses can be tested: a real choice with two pulls. */
export const Dilemma = z.object({
  id: z.string().describe("D1, D2…"),
  title: z.string().describe("The dilemma as one sentence written to the reader that names both pulls, about 20 words, e.g. 'Entering through a distributor is fast but gives up control of the customer; building your own team is slow but keeps it'"),
  stake: z.string().describe("One sentence: what it costs you if this is decided without evidence"),
  tested_in: z.array(z.string()).describe("Ids of the key questions (Q1…) in the hypotheses section that resolve it"),
});
export type Dilemma = z.infer<typeof Dilemma>;

/** A question for the consultant (not for their client): shown in the side chat, answered or skipped, then folded back into the proposal. */
export const ConsultantQuestion = z.object({
  id: z.string().describe("A1, A2…"),
  question: z.string().describe("One short, plain question to the consultant about their client, e.g. 'When does the board need the recommendation?'"),
  why: z.string().describe("One short line on what the answer changes in the proposal, e.g. 'Sets the length of the workplan and which gaps are urgent'"),
  options: z.array(z.string()).max(4).describe("2-4 MECE suggested answers specific to this case, most likely first; empty for facts only the consultant knows (names, team, budget)"),
  affects: z.array(z.string()).describe("What the answer changes: key question ids (Q1…) and/or 'challenge', 'approach', 'fees'"),
  answer: z.string().default("").describe("Always empty when you write the draft"),
  status: z.enum(["open", "answered", "skipped"]).default("open").describe("Always 'open' when you write the draft"),
});
export type ConsultantQuestion = z.infer<typeof ConsultantQuestion>;

export const Proposal = z.object({
  title: z.string(),
  language: z.string().describe("Client language, e.g. 'en'"),
  executive_summary: z
    .array(z.string())
    .describe("4-7 lines telling the story in order (question → answer → evidence → implication); Low-confidence lines worded as hypotheses"),
  background: z.object({
    ...SectionBase,
    overview: z
      .string()
      .describe("2-4 sentences: what the product is and how it's used. Not specific to the client's brief"),
    facts: z
      .array(
        z.object({
          topic: z.string().describe("e.g. 'Approval status', 'How it's sold', 'Recent news'"),
          fact: z.string().describe("One sourced fact, specific to the market (dated if it's news)"),
          source: z.string(),
          accessed: z.string().describe("YYYY-MM-DD"),
        }),
      )
      .describe("4-8 key facts: approval/regulation, usage, market structure, recent news. No client-specific analysis"),
  }),
  client_situation: z.object({
    ...SectionBase,
    situation: z.string().default("").describe("Situation: 2-3 sentences written to the reader on where they stand today, in the shared context both sides already agree on"),
    complication: z.string().default("").describe("Complication: 1-3 sentences on what has changed or is in tension, so that the decision cannot wait. Never a list of things we still need to ask"),
    decision: z.string().default("").describe("The decision in one sentence, e.g. 'Whether to enter Japan first, and through which route.'"),
    dilemmas: z
      .array(Dilemma)
      .max(4)
      .default([])
      .describe("2-4 real dilemmas (a choice with two pulls) the reader must settle before the decision, MECE, each resolved by one or more key questions. Not a questionnaire and not a list of missing facts"),
    why_us: z
      .array(z.string())
      .max(4)
      .describe("Optional 'Why [the consultant's firm]': 2-4 short value-proposition points, generic and marked SAMPLE, for the consultant to rewrite; empty is fine"),
  }),
  hypotheses: z.object({
    ...SectionBase,
    mece_cut: z.string().describe("How the key questions split the client's decision without overlap, e.g. 'market size → competition → regulation → channel'"),
    questions: z.array(
      z.object({
        id: z.string().describe("Q1, Q2…"),
        question: z.string().describe("A key question tied directly to the client's decision"),
        issue_type: z.enum(["numbers", "regulation", "judgement"]),
        hypothesis: z.string().describe("A confident 1-2 sentence so-what statement written to the client ('you/your'): the answer, then what it means for them. Never labelled as a hypothesis, no 'we expect/likely', no sources, company examples or caveats (those go in evidence, cannot_say, to_validate)"),
        sub_questions: z.array(
          z.object({
            id: z.string().describe("Q1.1, Q1.2…"),
            text: z.string(),
            answer_criterion: z.string().describe("What would answer it, starting with the first source: 'Interview: …' / 'Desk: …'"),
          }),
        ),
        evidence: z.string().describe("What public data shows so far. Put each source in square brackets right after the figure it supports, source and year only, e.g. 'JPY 11.7tn [IQVIA, 2025]'; never name sources in running text"),
        evidence_score: z.number().int().min(0).max(5).describe("Synthesis methods §2 table: strongest item per evidence kind; cap 2 if sources conflict"),
        confidence: z.enum(["High", "Med", "Low"]).describe("4-5 High, 3 Med, 1-2 Low unless explained in cannot_say"),
        exhibits: z.array(Exhibit).describe("Charts/tables that support this hypothesis (0-3)"),
        estimates: z.array(Estimate).describe("Triangulated estimates this hypothesis needs (e.g. market size); empty if official sources give the figure"),
        exhibit_suggestions: z
          .array(
            z.object({
              title: z.string().describe("A so-what title, e.g. 'Food & packaging takes most cobot orders'"),
              kind: z.enum(["bar", "stacked_bar", "line", "table"]),
              argues: z.string().describe("What it would show the client, in one line"),
              data_status: z.enum(["ready", "partial", "needs_experts"]),
              uses: z.string().describe("Which figures or sources it would draw on"),
              missing: z.string().describe("What's missing for a complete version; empty if ready"),
            }),
          )
          .describe("1-3 more exhibits that would help prove this hypothesis, including ones that need experts"),
        cannot_say: z.string().describe("What we can't say yet; never empty"),
        to_validate: z.string().describe("What we must show the client to validate this hypothesis (the data or insight still needed)"),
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
  consultant_questions: z
    .object({
      items: z
        .array(ConsultantQuestion)
        .max(5)
        .describe("0-5 questions only the consultant can answer about their client (timing, segments already chosen, inbound interest, constraints, who leads), ranked by how much the answer would change the challenge, hypotheses or gaps. They are shown in the side chat, never in the document"),
      applied: z.boolean().default(false).describe("Always false when you write the draft"),
    })
    .default({ items: [], applied: false }),
  gaps: z
    .array(
      z.object({
        section: z.enum(["background", "client_situation", "hypotheses", "approach", "team_fees"]),
        q_id: z.string().describe("The question it belongs to (Q1…), or empty only for gaps that fit no question"),
        sub_id: z.string().default("").describe("The sub-question it belongs to (e.g. Q1.2) when it closes one specifically, otherwise empty"),
        gap: z.string().describe("What is missing or unverified, stated precisely"),
        why_it_matters: z.string().describe("What the proposal can't say until this is closed"),
        who_could_answer: z.string().describe("Kind of person, by role and industry; never a named person"),
        relevance: z.enum(["High", "Med", "Low"]).describe("How much the client's decision depends on closing this gap"),
        online_data: z.enum(["none", "thin", "some"]).describe("How much usable public data exists for it, from your searches"),
      }),
    )
    .describe("Every gap expert insights could close, ordered by priority (high relevance and little online data first)"),
});
export type Proposal = z.infer<typeof Proposal>;

export const proposalJsonSchema = z.toJSONSchema(Proposal, { target: "draft-7" });

export const SECTION_ORDER = [
  ["background", "1. Background"],
  ["client_situation", "2. Your challenge"],
  ["hypotheses", "3. Initial hypotheses"],
  ["approach", "4. Scope of work"],
  ["team_fees", "5. Team & fees"],
] as const;

export type ExhibitSuggestion = Proposal["hypotheses"]["questions"][number]["exhibit_suggestions"][number];
