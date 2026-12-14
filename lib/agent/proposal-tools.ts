import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import type { StoredProject } from "../store/projects";

export const ARCHES_SERVER = "arches";

/** Arches data tools for one project. (Expert search lives on the next screen, not here.) */
export function createArchesServer(project: StoredProject) {
  return createSdkMcpServer({
    name: ARCHES_SERVER,
    version: "0.2.0",
    tools: [
      tool(
        "get_intake_brief",
        "Get the confirmed intake brief from the first screen: what the consultant said about their client's request. Do not ask these again.",
        {},
        async () => ({
          content: [{ type: "text" as const, text: JSON.stringify({ title: project.title, language: project.language, brief: project.brief }, null, 2) }],
        }),
        { annotations: { readOnlyHint: true } },
      ),
    ],
  });
}
