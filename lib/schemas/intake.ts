import { z } from "zod";

/**
 * Shapes for the home-screen intake. The rules themselves live in the
 * client-request-intake skill (.claude/skills/client-request-intake/SKILL.md);
 * these schemas only describe what each turn returns.
 */

/** About how many follow-ups a typical intake needs. A benchmark the model may go under or over, never a target. */
export const BENCHMARK_QUESTIONS = 5;
/** Safety stop only, so a conversation can never loop. The model decides when it understands enough; the confirmation turn doesn't count. */
export const QUESTION_CAP = 8;

export const IntakeBrief = z.object({
  request_verbatim: z.string(),
  client_and_department: z.string(),
  background: z.string(),
  decision_to_make: z.string().describe("Quote the client where possible"),
  what_they_want_to_know: z.array(z.string()),
  scope: z.string(),
  intent_and_context: z.string().describe("1-3 sentences: why this matters to them and what a useful answer looks like"),
  unconfirmed: z.array(z.string()),
  other_notes: z.array(z.string()).describe("Volunteered budget, timing, deliverables, other projects"),
});
export type IntakeBrief = z.infer<typeof IntakeBrief>;

export const IntakeTurn = z.object({
  language: z.string().describe("Language of the consultant's first message, e.g. 'en', 'ja', 'es'"),
  project_title: z.string().describe("Short project name in the client's language"),
  reply: z.string().describe("One or two sentences in the consultant's language reacting to what they just said"),
  next_question: z
    .object({
      text: z.string().describe("One short question to the consultant, tied to what they just said"),
      options: z
        .array(z.string())
        .max(4)
        .describe("3-4 MECE one-click answers specific to this case (use your searches); most likely first; no 'Other' (a text box is always shown). Empty for facts only the consultant knows (company name, team, role)"),
    })
    .nullable()
    .describe("null when you understand the client's request well enough, or when confirming"),
  summary: z.string().describe("Short plain-language playback of your understanding, for the consultant to confirm or correct"),
  open_points: z
    .array(
      z.object({
        point: z.string().describe("A short question about one unconfirmed item, e.g. 'When does your client need to decide?'"),
        options: z.array(z.string()).min(2).max(3).describe("2-3 one-click answers specific to this case"),
      }),
    )
    .max(3)
    .describe("With the playback summary: up to 3 of the most useful unconfirmed items, as quick optional questions; empty otherwise"),
  correction_options: z
    .array(z.string())
    .max(3)
    .describe("With the playback summary: up to 3 one-click corrections for the parts you're least sure of; empty otherwise"),
  confirmation: z
    .enum(["yes", "with_corrections"])
    .nullable()
    .describe("Only when replying to the confirmation step: did the consultant confirm as-is or correct something"),
  brief: IntakeBrief.describe("The intake brief as it stands now; use 'Unconfirmed' for anything not said"),
});
export type IntakeTurn = z.infer<typeof IntakeTurn>;

export const intakeJsonSchema = z.toJSONSchema(IntakeTurn, { target: "draft-7" });

export const Stage = z.enum(["asking", "confirming", "done"]);
export type Stage = z.infer<typeof Stage>;

export const IntakeRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "arches"]), text: z.string().max(4000) }))
    .min(1)
    .max(16),
  stage: Stage.exclude(["done"]),
  questionsAsked: z.number().int().min(0).max(10),
  forceSummary: z.boolean().default(false),
});
export type IntakeRequest = z.infer<typeof IntakeRequest>;

/** What the browser gets back after the server applies the skill's flow. */
export interface IntakeResponse {
  stage: Stage;
  language: string;
  project_title: string;
  reply: string;
  next_question: IntakeTurn["next_question"];
  summary: string | null;
  /** One-click corrections offered with the playback. */
  correction_options: string[];
  /** Optional quick questions about unconfirmed items, offered with the playback (each can be skipped). */
  open_points: { point: string; options: string[] }[];
  brief: (IntakeBrief & { confirmed_by_client: "yes" | "with corrections" | "not yet" }) | null;
  questions_asked: number;
  /** Set once the brief is confirmed and saved. */
  project_id?: string;
}
