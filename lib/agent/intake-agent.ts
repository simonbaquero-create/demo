import { agentEnv } from "../request-keys";
import { readFileSync } from "node:fs";
import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { applyIntakeRules } from "../intake-rules";
import { IntakeTurn, intakeJsonSchema, BENCHMARK_QUESTIONS, type IntakeRequest, type IntakeResponse } from "../schemas/intake";

export const INTAKE_SKILL = "client-request-intake";

export type IntakeEvent =
  | { type: "progress"; label: string }
  | { type: "turn"; turn: IntakeResponse }
  | { type: "error"; message: string };

/**
 * The skill's instructions, read once and sent as the system prompt. Loading it through the Skill
 * tool costs a full model round-trip per turn; inlining it keeps the skill as the source of truth
 * (same file) and makes each turn noticeably faster.
 */
let skillText: string | null = null;
function intakeSkill(): string {
  if (skillText === null) {
    const raw = readFileSync(path.join(process.cwd(), ".claude/skills", INTAKE_SKILL, "SKILL.md"), "utf8");
    skillText = raw.replace(/^---[\s\S]*?---\s*/, "");
  }
  return skillText;
}

/** Fast by default: low effort, no extended thinking. Override with INTAKE_EFFORT=medium|high. */
const EFFORT = (process.env.INTAKE_EFFORT as "low" | "medium" | "high" | undefined) || "low";

function stageNote(req: IntakeRequest): string {
  if (req.stage === "confirming") {
    return "Step 4 (Confirm) is under way: the consultant's last message answers your playback. Apply any corrections without asking new questions or searching, set confirmation, and set next_question to null. Fill the brief.";
  }
  if (req.forceSummary) {
    return "The consultant asked to wrap up now. Do not search or ask a question: set next_question to null and write the playback summary.";
  }
  const search = req.questionsAsked === 0 ? "You may run one quick web search first if it sharpens the question." : "Search only if the last answer names a new company, market or term (at most one search).";
  return `Questions asked so far: ${req.questionsAsked}. Keep working toward the skill's five items, in whatever order the conversation leads. About ${BENCHMARK_QUESTIONS} questions is typical, a benchmark rather than a limit: skip items the consultant already covered, and ask more only while an important item is still unclear. ${search} Follow the conversation: build on the last answer, and when you understand the client's request well enough, set next_question to null and write the playback summary with open_points.`;
}

function transcript(messages: IntakeRequest["messages"]) {
  return messages.map((m) => `${m.role === "user" ? "Client" : "Arches"}: ${m.text}`).join("\n");
}

/**
 * Runs one intake turn with the client-request-intake skill (.claude/skills/, inlined as the
 * system prompt). It may run one web search to sharpen its question; searches stream as progress.
 */
export async function* runIntakeAgent(req: IntakeRequest, opts: { model?: string; signal?: AbortSignal } = {}): AsyncGenerator<IntakeEvent> {
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());

  const prompt = [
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
        systemPrompt: intakeSkill(), // the client-request-intake skill, inlined for speed
        settingSources: [], // nothing to load at startup
        tools: req.stage === "confirming" || req.forceSummary ? [] : ["WebSearch"], // no shell or files; no search when confirming
        allowedTools: ["WebSearch"],
        effort: EFFORT,
        thinking: { type: "disabled" },
        maxTurns: 4,
        outputFormat: { type: "json_schema", schema: intakeJsonSchema },
        abortController,
        env: agentEnv(),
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
