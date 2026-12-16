import { agentEnv } from "../request-keys";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { Exhibit, type Proposal } from "../schemas/proposal";
import { projectFigures, verifyExhibit } from "../verify-exhibit";

const SERVER = "proposal";

const ExhibitResult = z.object({
  exhibit: Exhibit,
  rationale: z.string().describe("2-3 plain sentences to the consultant: why this chart fits the section's message and which key point it supports; say if a point still needs expert validation"),
  unsupported: z.array(z.string()).describe("Parts of the request the data can't support; empty if none"),
});
const exhibitJsonSchema = z.toJSONSchema(ExhibitResult, { target: "draft-7" });

export type ExhibitEvent =
  | { type: "progress"; label: string }
  | { type: "exhibit"; exhibit: Exhibit; rationale: string; unsupported: string[]; problems: string[]; newFigures: number[] }
  | { type: "error"; message: string };

const SYSTEM_PROMPT = `You redraw one exhibit in a consultant's proposal to their client, inside Arches Research Desk.
The consultant writes what they want directly on the exhibit. Rebuild it to match.

Rules:
- Start with get_exhibit_context: the question and hypothesis this exhibit supports, the current exhibit, and every figure already in the proposal with its source.
- The exhibit's job is to support (or test) that hypothesis. Its title states what it shows the client.
- Prefer figures already in the proposal. If the request needs data the proposal doesn't have, you may search the web and read pages, but only use a figure you found on a page you read, and set source (publisher, document, URL) and accessed (today's date, YYYY-MM-DD).
- Never estimate or invent numbers. Never mix bases (units vs value, different years) in one chart without saying so in note.
- One message per chart. State unit and year. If the data only partly supports the hypothesis, say so in note rather than overstating.
- If part of the request can't be supported, list it in unsupported and build the closest honest exhibit.
- rationale: two or three plain sentences explaining why this exhibit suits the section's message.
- Follow the chart and table rules below (from the ES Toolkit). The result is checked against them.`;

function chartRules(): string {
  try {
    return readFileSync(path.join(process.cwd(), ".claude/skills/research-desk-proposal/references/chart-rules.md"), "utf8");
  } catch {
    return "";
  }
}

/** Redraws exhibit `index` of question `q` from the consultant's request. */
export async function* runExhibitAgent(opts: {
  proposal: Proposal;
  q: number;
  index: number;
  request: string;
  model?: string;
  signal?: AbortSignal;
}): AsyncGenerator<ExhibitEvent> {
  const { proposal, q, index, request } = opts;
  const question = proposal.hypotheses.questions[q];
  const current = question?.exhibits[index];
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());

  const server = createSdkMcpServer({
    name: SERVER,
    version: "0.1.0",
    tools: [
      tool(
        "get_exhibit_context",
        "The question and hypothesis this exhibit supports, the current exhibit, and every figure already in the proposal with its source.",
        {},
        async () => ({
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                today: new Date().toISOString().slice(0, 10),
                question: { id: question?.id, question: question?.question, hypothesis: question?.hypothesis, issue_type: question?.issue_type, confidence: question?.confidence, to_validate: question?.to_validate },
                current_exhibit: current,
                other_exhibits_for_this_question: question?.exhibits.filter((_, i) => i !== index),
                estimates: question?.estimates,
                background_facts: proposal.background.facts,
                figures_in_proposal: projectFigures(proposal),
              }),
            },
          ],
        }),
        { annotations: { readOnlyHint: true } },
      ),
    ],
  });

  try {
    for await (const message of query({
      prompt: `The consultant wrote this on the exhibit "${current?.title ?? ""}":\n"""${request}"""`,
      options: {
        systemPrompt: `${SYSTEM_PROMPT}\n\n${chartRules()}`,
        model: opts.model || undefined,
        tools: ["WebSearch", "WebFetch"],
        mcpServers: { [SERVER]: server },
        allowedTools: ["WebSearch", "WebFetch", `mcp__${SERVER}__*`],
        settingSources: [],
        maxTurns: 16,
        outputFormat: { type: "json_schema", schema: exhibitJsonSchema },
        abortController,
        env: agentEnv(),
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type !== "tool_use" || block.name === "StructuredOutput") continue;
          const input = (block.input ?? {}) as { query?: string; url?: string };
          if (block.name === "WebSearch") yield { type: "progress", label: `Searching: ${input.query ?? ""}` };
          else if (block.name === "WebFetch") yield { type: "progress", label: `Reading: ${(input.url ?? "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}` };
          else yield { type: "progress", label: "Reading the section and its figures" };
        }
      }
      if (message.type !== "result") continue;
      if (message.subtype === "success" && !message.is_error && message.structured_output) {
        const parsed = ExhibitResult.safeParse(message.structured_output);
        if (!parsed.success) {
          yield { type: "error", message: "The exhibit came back in an unexpected shape. Try again." };
          return;
        }
        const { problems, newFigures } = verifyExhibit(parsed.data.exhibit, proposal);
        yield { type: "exhibit", ...parsed.data, problems, newFigures };
      } else {
        yield { type: "error", message: "Couldn't redraw that. Try describing it differently." };
      }
      return;
    }
  } catch (err) {
    if (abortController.signal.aborted) return;
    console.error("exhibit agent failed", err);
    yield { type: "error", message: "The redraw failed. Check the server log." };
  }
}
