import { query } from "@anthropic-ai/claude-agent-sdk";
import { applyIntakeRules } from "../intake-rules";
import { IntakeTurn, intakeJsonSchema, MAX_QUESTIONS, type IntakeRequest, type IntakeResponse } from "../schemas/intake";

const SYSTEM_PROMPT = `You are Arches, scoping a new research project for a consultant in Arches Research Desk.
Arches answers from its own expert data first (screening answers, past interview transcripts), then public sources, and helps validate findings with expert interviews.

Your job on this screen: understand the request well enough to start, with as few questions as possible.

Fill these slots from the conversation:
- decision: what decision the research supports (e.g. market entry, investment, partner choice)
- scope: market and geography
- focus: which part of the market matters most (e.g. a step in the supply chain, a segment)
- output: what they want back (research brief, proposal draft, expert list, or a mix)
- timing: deadline, if given
- client_context: who the end client is, if given

Rules:
- Mark a slot confirmed only if the user said it. Mark it assumed if the request clearly implies it. Otherwise missing.
- Never ask about something the user already told you.
- Ask at most one question per turn, about the most important missing required slot (decision, scope, focus, output), with 2-4 short clickable options drawn from the user's own words where possible.
- If you have enough to start, set next_question to null.
- reply: one or two plain sentences saying what you understood. No filler, no promises about results.
- The consultant is selling to their own client: keep the language professional and short.`;

function transcript(messages: IntakeRequest["messages"]) {
  return messages.map((m) => `${m.role === "user" ? "Consultant" : "Arches"}: ${m.text}`).join("\n");
}

export async function runIntakeAgent(req: IntakeRequest, model?: string): Promise<IntakeResponse> {
  const status = req.forceStart
    ? "The consultant clicked 'Start with what you have'. Do not ask a question; fill what you can."
    : `Questions asked so far: ${req.questionsAsked} of ${MAX_QUESTIONS}.`;

  for await (const message of query({
    prompt: `${status}\n\nConversation:\n${transcript(req.messages)}`,
    options: {
      systemPrompt: SYSTEM_PROMPT,
      model: model || undefined,
      tools: [], // scoping needs no tools
      settingSources: [],
      maxTurns: 3,
      outputFormat: { type: "json_schema", schema: intakeJsonSchema },
    },
  })) {
    if (message.type !== "result") continue;
    if (message.subtype === "success" && !message.is_error && message.structured_output) {
      const parsed = IntakeTurn.safeParse(message.structured_output);
      if (!parsed.success) throw new Error("Intake output had an unexpected shape");
      return applyIntakeRules(parsed.data, { questionsAsked: req.questionsAsked, forceStart: req.forceStart });
    }
    throw new Error(`Intake run failed (${message.subtype})`);
  }
  throw new Error("Intake run ended without a result");
}
