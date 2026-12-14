import { query } from "@anthropic-ai/claude-agent-sdk";
import type { Project } from "../data/projects";
import { ChartSpec, chartJsonSchema } from "../schemas/chart";
import { verifyChart } from "../verify-chart";
import { createResearchServer, RESEARCH_SERVER, TOOL_PROGRESS } from "./research-tools";

export type ChartEvent =
  | { type: "progress"; label: string }
  | { type: "chart"; chart: ChartSpec; problems: string[] }
  | { type: "error"; message: string };

const SYSTEM_PROMPT = `You redraw one chart on a consulting proposal slide in Arches Research Desk.

The consultant writes what they want directly on the slide. Turn that into a chart spec.

Rules:
- Start by reading the slide with get_slide_context, then find data with list_datasets, get_dataset or get_value_chain.
- Use only numbers and players returned by the tools. Never estimate, round into new figures, or add data from memory.
- Put raw dataset values in series.values; use scale to display units such as thousands.
- A forecast or any figure given as low/high goes in range_bands, with null in series.values for that category.
- If the request asks for data the project does not have, list it in unsupported_requests and build the closest honest chart.
- Keep every source id you used in source_ids, so each number on the slide shows where it came from.
- rationale: two or three plain sentences to the consultant explaining why this chart suits the slide's argument and its key points. Mention if a key point still needs expert validation and the chart cannot settle it.
- Keep the chart simple: one message per chart.`;

/** Runs the chart agent and yields progress, then a verified chart or an error. */
export async function* runChartAgent(opts: {
  project: Project;
  slideId: string;
  request: string;
  model?: string;
  signal?: AbortSignal;
}): AsyncGenerator<ChartEvent> {
  const { project, slideId, request, model, signal } = opts;
  const abortController = new AbortController();
  signal?.addEventListener("abort", () => abortController.abort());

  const prompt = `Slide id: ${slideId}\n\nThe consultant wrote this on the slide:\n"""${request}"""`;

  try {
    for await (const message of query({
      prompt,
      options: {
        systemPrompt: SYSTEM_PROMPT,
        model: model || undefined,
        tools: [], // no built-in tools (no shell, files or web): project data only
        mcpServers: { [RESEARCH_SERVER]: createResearchServer(project) },
        allowedTools: [`mcp__${RESEARCH_SERVER}__*`],
        settingSources: [], // ignore local Claude settings on the server
        maxTurns: 12,
        outputFormat: { type: "json_schema", schema: chartJsonSchema },
        abortController,
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type !== "tool_use" || block.name === "StructuredOutput") continue;
          const short = block.name.replace(`mcp__${RESEARCH_SERVER}__`, "");
          yield { type: "progress", label: TOOL_PROGRESS[short] ?? "Working" };
        }
      }

      if (message.type === "result") {
        if (message.subtype === "success" && !message.is_error && message.structured_output) {
          const parsed = ChartSpec.safeParse(message.structured_output);
          if (!parsed.success) {
            yield { type: "error", message: "The chart came back in an unexpected shape. Try again." };
            return;
          }
          yield { type: "chart", chart: parsed.data, problems: verifyChart(parsed.data, project) };
        } else if (message.subtype === "error_max_structured_output_retries") {
          yield { type: "error", message: "Couldn't turn that request into a chart. Try describing it differently." };
        } else {
          yield { type: "error", message: "The chart run ended without a result." };
        }
        return;
      }
    }
  } catch (err) {
    if (abortController.signal.aborted) return;
    console.error("chart agent failed", err);
    yield { type: "error", message: "The chart service failed. Check the server log and ANTHROPIC_API_KEY." };
  }
}
