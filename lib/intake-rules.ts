import { QUESTION_CAP, type IntakeRequest, type IntakeResponse, type IntakeTurn } from "./schemas/intake";

/**
 * Enforces the skill's flow in code, so it holds even if the model drifts:
 * ask (one question per turn; the model decides when it understands enough, with a safety cap) → confirm (play back, doesn't count) → done (brief).
 */
export function applyIntakeRules(
  turn: IntakeTurn,
  req: Pick<IntakeRequest, "stage" | "questionsAsked" | "forceSummary">,
): IntakeResponse {
  const base = { language: turn.language, project_title: turn.project_title, questions_asked: req.questionsAsked };

  // The client has answered the playback: apply corrections and hand off. No new questions.
  if (req.stage === "confirming") {
    return {
      ...base,
      stage: "done",
      reply: turn.reply,
      next_question: null,
      summary: null,
      correction_options: [], open_points: [],
      brief: { ...turn.brief, confirmed_by_client: turn.confirmation === "with_corrections" ? "with corrections" : "yes" },
    };
  }

  const canAsk = !req.forceSummary && req.questionsAsked < QUESTION_CAP && turn.next_question !== null;
  if (canAsk) {
    return { ...base, stage: "asking", reply: turn.reply, next_question: turn.next_question, summary: null, correction_options: [], open_points: [], brief: null, questions_asked: req.questionsAsked + 1 };
  }

  // Enough asked (or the client asked to wrap up): play back the summary for confirmation.
  return { ...base, stage: "confirming", reply: turn.reply, next_question: null, summary: turn.summary, correction_options: turn.correction_options ?? [], open_points: turn.open_points ?? [], brief: null };
}
