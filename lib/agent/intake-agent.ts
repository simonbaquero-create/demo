import { query } from "@anthropic-ai/claude-agent-sdk";
import { applyIntakeRules } from "../intake-rules";
import { IntakeTurn, intakeJsonSchema, MAX_QUESTIONS, type IntakeRequest, type IntakeResponse } from "../schemas/intake";

export const INTAKE_SKILL = "client-request-intake";

export type IntakeEvent =
  | { type: "progress"; label: string }
  | { type: "turn"; turn: IntakeResponse }
  | { type: "error"; message: string };

function stageNote(req: IntakeRequest): string {
  if (req.stage === "confirming") {
    return "Step 4 (Confirm) is under way: the consultant's last message answers your playback. Apply any corrections without asking new questions or searching, set confirmation, and set next_question to null. Fill the brief.";
  }
  if (req.forceSummary) {
    return "The consultant asked to wrap up now. Do not search or ask a question: set next_question to null and write the playback summary.";
  }
  return `Questions asked so far: ${req.questionsAsked} of ${MAX_QUESTIONS}. If you understand the client's request well enough, set next_question to null and write the playback summary.`;
}

function transcript(messages: IntakeRequest["messages"]) {
  return messages.map((m) => `${m.role === "user" ? "Client" : "Arches"}: ${m.text}`).join("\n");
}

/**
 * Runs one intake turn with the client-request-intake skill, loaded from
 * .claude/skills/ and dispatched by name. The skill may web-search to sharpen
 * its question; each search is streamed as a progress event.
 */
export async function* runIntakeAgent(req: IntakeRequest, opts: { model?: string; signal?: AbortSignal } = {}): AsyncGenerator<IntakeEvent> {
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());

  const prompt = [
    `/${INTAKE_SKILL}`,
    "",
    "You are running inside the Arches Research Desk home screen. Each call is one turn of the chat.",
    stageNote(req),
    "Return the turn through the structured output: reply, next_question, summary and the brief as it stands now.",
    "",
    "Conversation so far:",
    transcript(req.messages),
  ].join("\n");

  try {
    for await (const message of query({
      prompt,
      options: {
        model: opts.model || undefined,
        cwd: process.cwd(), // repo root, where .claude/skills/ lives
        settingSources: ["project"], // load project skills only, not personal settings
        skills: [INTAKE_SKILL], // the only skill this screen may use
        tools: ["Skill", "WebSearch"], // web search to sharpen questions; no shell or files
        allowedTools: ["WebSearch"],
        maxTurns: 10,
        outputFormat: { type: "json_schema", schema: intakeJsonSchema },
        abortController,
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type === "tool_use" && block.name === "WebSearch") {
            const q = (block.input as { query?: string })?.query;
            yield { type: "progress", label: q ? `Looking up: ${q}` : "Looking something up" };
          }
        }
      }
      if (message.type !== "result") continue;
      if (message.subtype === "success" && !message.is_error && message.structured_output) {
        const parsed = IntakeTurn.safeParse(message.structured_output);
        if (!parsed.success) {
          yield { type: "error", message: "Arches replied in an unexpected shape. Please try again." };
          return;
        }
        yield { type: "turn", turn: applyIntakeRules(parsed.data, req) };
      } else {
        yield { type: "error", message: "Arches couldn't finish that turn. Please try again." };
      }
      return;
    }
  } catch (err) {
    if (abortController.signal.aborted) return;
    console.error("intake agent failed", err);
    yield { type: "error", message: "Arches couldn't process that. Please try again." };
  }
}
