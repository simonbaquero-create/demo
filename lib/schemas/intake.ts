import { z } from "zod";

/** What Arches needs to know before it starts researching. */
export const SLOT_KEYS = ["decision", "scope", "focus", "output", "timing", "client_context"] as const;
export type SlotKey = (typeof SLOT_KEYS)[number];

/** Must be confirmed or assumed before research starts. timing and client_context are nice to have. */
export const REQUIRED_SLOTS: SlotKey[] = ["decision", "scope", "focus", "output"];

export const SLOT_LABELS: Record<SlotKey, string> = {
  decision: "Decision it supports",
  scope: "Market and geography",
  focus: "Focus within the market",
  output: "What you want back",
  timing: "Timing",
  client_context: "Client context",
};

/** Hard cap on clarifying questions before research starts. */
export const MAX_QUESTIONS = 2;

const Slot = z.object({
  value: z.string().nullable().describe("What we know, in a few words; null if unknown"),
  status: z
    .enum(["confirmed", "assumed", "missing"])
    .describe("confirmed = the user said it; assumed = a sensible default you chose; missing = unknown"),
});

export const IntakeTurn = z.object({
  project_title: z.string().describe("Short project name, e.g. 'Vietnam EV two-wheeler battery market'"),
  slots: z.object({
    decision: Slot,
    scope: Slot,
    focus: Slot,
    output: Slot,
    timing: Slot,
    client_context: Slot,
  }),
  reply: z.string().describe("One or two sentences to the user: what you understood, before any question"),
  next_question: z
    .object({
      slot: z.enum(SLOT_KEYS),
      text: z.string().describe("One short question about the most important missing slot"),
      options: z.array(z.string()).min(2).max(4).describe("2-4 short clickable answers"),
    })
    .nullable()
    .describe("null when you have enough to start"),
});

export type IntakeTurn = z.infer<typeof IntakeTurn>;
export type Slots = IntakeTurn["slots"];

export const intakeJsonSchema = z.toJSONSchema(IntakeTurn, { target: "draft-7" });

export const IntakeRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "arches"]), text: z.string().max(4000) }))
    .min(1)
    .max(12),
  questionsAsked: z.number().int().min(0).max(10),
  forceStart: z.boolean().default(false),
});

export type IntakeRequest = z.infer<typeof IntakeRequest>;

/** What the browser gets back: the model's turn after the server applies the rules. */
export interface IntakeResponse {
  project_title: string;
  slots: Slots;
  reply: string;
  next_question: IntakeTurn["next_question"];
  ready: boolean;
  questions_asked: number;
}
