import { query } from "@anthropic-ai/claude-agent-sdk";
import { applyIntakeRules } from "../intake-rules";
import { IntakeTurn, intakeJsonSchema, MAX_QUESTIONS, type IntakeRequest, type IntakeResponse } from "../schemas/intake";

export const INTAKE_SKILL = "client-request-intake";

function stageNote(req: IntakeRequest): string {
  if (req.stage === "confirming") {
    return "Step 4 (Confirm) is under way: the client's last message answers your playback. Apply any corrections without asking new questions, set confirmation, and set next_question to null. Fill the brief.";
  }
  if (req.forceSummary) {
    return "The client asked to wrap up now. Do not ask a question: set next_question to null and write the playback summary.";
  }
  return `Questions asked so far: ${req.questionsAsked} of ${MAX_QUESTIONS}. If the five items are clear enough, set next_question to null and write the playback summary.`;
}

function transcript(messages: IntakeRequest["messages"]) {
  return messages.map((m) => `${m.role === "user" ? "Client" : "Arches"}: ${m.text}`).join("\n");
}

/**
 * Runs one intake turn with the client-request-intake skill.
 * The skill is loaded from .claude/skills/ in the project and dispatched by name,
 * so editing SKILL.md changes the screen's behaviour without code changes.
 */
export async function runIntakeAgent(req: IntakeRequest, model?: string): Promise<IntakeResponse> {
  const prompt = [
    `/${INTAKE_SKILL}`,
    "",
    "You are running inside the Arches Research Desk home screen. Each call is one turn of the chat.",
    stageNote(req),
    "Return the turn through the structured output: reply, next_question, summary, items and the brief as it stands now.",
    "",
    "Conversation so far:",
    transcript(req.messages),
  ].join("\n");

  for await (const message of query({
    prompt,
    options: {
      model: model || undefined,
      cwd: process.cwd(), // repo root, where .claude/skills/ lives
      settingSources: ["project"], // load project skills only, not personal settings
      skills: [INTAKE_SKILL], // the only skill this screen may use
      tools: ["Skill"], // no shell, files or web
      maxTurns: 6,
      outputFormat: { type: "json_schema", schema: intakeJsonSchema },
    },
  })) {
    if (message.type !== "result") continue;
    if (message.subtype === "success" && !message.is_error && message.structured_output) {
      const parsed = IntakeTurn.safeParse(message.structured_output);
      if (!parsed.success) throw new Error("Intake output had an unexpected shape");
      return applyIntakeRules(parsed.data, req);
    }
    throw new Error(`Intake run failed (${message.subtype})`);
  }
  throw new Error("Intake run ended without a result");
}
