import { z } from "zod";

/**
 * Shapes for the home-screen intake. The rules themselves live in the
 * client-request-intake skill (.claude/skills/client-request-intake/SKILL.md);
 * these schemas only describe what each turn returns.
 */

/** The five things the skill sets out to understand, in its priority order. */
export const ITEM_KEYS = ["decision", "background", "want_to_know", "scope", "client_department"] as const;
export type ItemKey = (typeof ITEM_KEYS)[number];

export const ITEM_LABELS: Record<ItemKey, string> = {
  decision: "Decision to make",
  background: "Background",
  want_to_know: "What they want to know",
  scope: "Scope",
  client_department: "Client and department",
};

/** The skill's ceiling on follow-up questions. The confirmation turn doesn't count. */
export const MAX_QUESTIONS = 5;

const Item = z.object({
  value: z.string().nullable().describe("What the client said, kept close to their words; null if unknown"),
  status: z
    .enum(["stated", "unconfirmed", "not_disclosed"])
    .describe("stated = the client said it; unconfirmed = not yet said (never guess); not_disclosed = the client chose not to share"),
});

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
  language: z.string().describe("Language of the client's first message, e.g. 'en', 'ja', 'es'"),
  project_title: z.string().describe("Short project name in the client's language"),
  items: z.object({
    decision: Item,
    background: Item,
    want_to_know: Item,
    scope: Item,
    client_department: Item,
  }),
  reply: z.string().describe("One or two sentences in the client's language reacting to what they just said"),
  next_question: z
    .object({
      item: z.enum(ITEM_KEYS),
      text: z.string().describe("One short question tied to what the client just said"),
      options: z.array(z.string()).max(4).describe("0-4 example answers the client can pick; they can always write their own"),
    })
    .nullable()
    .describe("null when the five items are clear enough, or when confirming"),
  summary: z.string().describe("Short plain-language playback of your understanding, for the client to confirm or correct"),
  confirmation: z
    .enum(["yes", "with_corrections"])
    .nullable()
    .describe("Only when replying to the confirmation step: did the client confirm as-is or correct something"),
  brief: IntakeBrief.describe("The intake brief as it stands now; use 'Unconfirmed' for anything not said"),
});
export type IntakeTurn = z.infer<typeof IntakeTurn>;
export type Items = IntakeTurn["items"];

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
  items: Items;
  reply: string;
  next_question: IntakeTurn["next_question"];
  summary: string | null;
  brief: (IntakeBrief & { confirmed_by_client: "yes" | "with corrections" | "not yet" }) | null;
  questions_asked: number;
  /** Set once the brief is confirmed and saved. */
  project_id?: string;
}
