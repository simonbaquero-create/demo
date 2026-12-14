import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { Project } from "../data/projects";

export const RESEARCH_SERVER = "research";

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const notFound = (what: string) => ({ content: [{ type: "text" as const, text: `${what} not found.` }], isError: true });

/** Read-only tools over one project's data. The agent gets no other tools. */
export function createResearchServer(project: Project) {
  return createSdkMcpServer({
    name: RESEARCH_SERVER,
    version: "0.1.0",
    instructions: "Read-only access to the current research project's slides, datasets, value chain and sources.",
    tools: [
      tool(
        "get_slide_context",
        "Get a proposal slide's section, title and key points (with validation status).",
        { slide_id: z.string() },
        async ({ slide_id }) => {
          const slide = project.slides.find((s) => s.id === slide_id);
          return slide ? json({ client_context: project.client_context, ...slide }) : notFound(`Slide "${slide_id}"`);
        },
        { annotations: { readOnlyHint: true } },
      ),
      tool(
        "list_datasets",
        "List the project's datasets (id, title, unit, labels) so you can pick the right one.",
        {},
        async () =>
          json(project.datasets.map((d) => ({ id: d.id, title: d.title, unit: d.unit, labels: d.points.map((p) => p.label) }))),
        { annotations: { readOnlyHint: true } },
      ),
      tool(
        "get_dataset",
        "Get every point in a dataset with its value or range and source id. Use only these numbers.",
        { dataset_id: z.string() },
        async ({ dataset_id }) => {
          const ds = project.datasets.find((d) => d.id === dataset_id);
          return ds ? json(ds) : notFound(`Dataset "${dataset_id}"`);
        },
        { annotations: { readOnlyHint: true } },
      ),
      tool(
        "get_value_chain",
        "Get the supply-chain steps with a summary and key players, each with a source id.",
        {},
        async () => json(project.value_chain),
        { annotations: { readOnlyHint: true } },
      ),
      tool(
        "list_sources",
        "List sources with their kind: arches_interview, arches_expert or public.",
        {},
        async () => json(project.sources),
        { annotations: { readOnlyHint: true } },
      ),
    ],
  });
}

/** Human-readable progress labels for the chat panel. */
export const TOOL_PROGRESS: Record<string, string> = {
  get_slide_context: "Reading the slide and its key points",
  list_datasets: "Checking which data the project has",
  get_dataset: "Pulling the figures and their sources",
  get_value_chain: "Pulling the supply-chain map",
  list_sources: "Checking source labels",
};
