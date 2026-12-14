import { MAX_QUESTIONS, REQUIRED_SLOTS, type IntakeResponse, type IntakeTurn, type SlotKey } from "./schemas/intake";

/** Defaults used when research starts with a required slot still unknown. Shown as assumptions the user can edit. */
const DEFAULTS: Record<SlotKey, string> = {
  decision: "Understand the market before deciding next steps",
  scope: "As described in your request",
  focus: "The whole market, no single focus",
  output: "Research brief, then a proposal draft",
  timing: "Not given",
  client_context: "Not given",
};

/**
 * The server, not the model, decides whether to ask another question.
 * Start when every required slot is known, when the question cap is reached,
 * or when the user clicks "Start with what you have".
 */
export function applyIntakeRules(
  turn: IntakeTurn,
  opts: { questionsAsked: number; forceStart: boolean },
): IntakeResponse {
  const slots = structuredClone(turn.slots);
  const requiredKnown = REQUIRED_SLOTS.every((k) => slots[k].status !== "missing" && slots[k].value);
  const capReached = opts.questionsAsked >= MAX_QUESTIONS;
  const mustStart = opts.forceStart || capReached || requiredKnown || !turn.next_question;

  if (!mustStart && turn.next_question) {
    return {
      project_title: turn.project_title,
      slots,
      reply: turn.reply,
      next_question: turn.next_question,
      ready: false,
      questions_asked: opts.questionsAsked + 1,
    };
  }

  for (const k of Object.keys(slots) as SlotKey[]) {
    if (slots[k].status === "missing" || !slots[k].value) {
      slots[k] = { value: slots[k].value || DEFAULTS[k], status: REQUIRED_SLOTS.includes(k) ? "assumed" : "missing" };
    }
  }
  return {
    project_title: turn.project_title,
    slots,
    reply: turn.reply,
    next_question: null,
    ready: true,
    questions_asked: opts.questionsAsked,
  };
}
