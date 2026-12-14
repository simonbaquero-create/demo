import { query } from "@anthropic-ai/claude-agent-sdk";
import { crustdataConfigured } from "../crustdata";
import { describeEdits, diffLeaves } from "../edits";
import { Proposal, proposalJsonSchema } from "../schemas/proposal";
import type { StoredProject } from "../store/projects";
import { ARCHES_SERVER, createArchesServer } from "./proposal-tools";

export const PROPOSAL_SKILL = "research-desk-proposal";

export type ProposalEvent =
  | { type: "progress"; label: string }
  | { type: "proposal"; proposal: Proposal }
  | { type: "error"; message: string };

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function progressLabel(name: string, input: Record<string, unknown>): string | null {
  if (name === "WebSearch") return `Searching: ${input.query ?? ""}`;
  if (name === "WebFetch") return `Reading: ${host(String(input.url ?? ""))}`;
  if (name === `mcp__${ARCHES_SERVER}__get_intake_brief`) return "Reading the intake brief";
  if (name === `mcp__${ARCHES_SERVER}__crustdata_search`) return `Finding experts: ${input.query ?? ""}`;
  if (name === "Skill") return "Loading the proposal skill";
  return null;
}

function buildPrompt(project: StoredProject, mode: "build" | "rework", instructions?: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    `/${PROPOSAL_SKILL}`,
    "",
    `You are running inside Arches Research Desk. Today is ${today}; use it as the access date for anything you look up.`,
    "Start by calling get_intake_brief: it is the confirmed brief from the first screen. Don't re-ask it; list anything missing as Gap.",
    "Arches primary data (EKB transcripts, past screening answers) is not connected in this app yet. Do not claim Arches data except Crustdata search results, and tag sections by the sources you actually used.",
    crustdataConfigured()
      ? "For section 6, use crustdata_search (search only). Results already exclude names and contact details."
      : "Crustdata is not connected: tag section 6 as Gap, propose the expert segments, queries and planned calls, and leave profiles empty with profiles_found 0.",
    "Return the whole proposal through the structured output.",
  ];

  if (mode === "rework" && project.proposal) {
    const { model_version, current } = project.proposal;
    const edits = diffLeaves(model_version, current);
    lines.push(
      "",
      "The user edited your previous draft. Their edits are decisions:",
      "- Keep every edited value as the user wrote it. If a source contradicts an edit, keep the edit and say so in that section's note or so-what.",
      "- Rework everything the edits affect so the proposal stays consistent: call counts across sections 5, 6 and 7; questions, hypotheses and the approach matrix; fees and totals.",
      "- Search again only where an edit needs new evidence. Leave unedited, unaffected content as it is.",
      "",
      `Edits (${edits.length}), as path: before → after:`,
      edits.length ? describeEdits(edits) : "(no field edits)",
      ...(instructions?.trim() ? ["", "The user's note for this rework (treat as an instruction):", instructions.trim()] : []),
      "",
      "Current proposal with the user's edits (JSON):",
      JSON.stringify(current),
    );
  }
  return lines.join("\n");
}

/** Builds or reworks a project's proposal with the research-desk-proposal skill. */
export async function* runProposalAgent(opts: {
  project: StoredProject;
  mode: "build" | "rework";
  instructions?: string;
  model?: string;
  signal?: AbortSignal;
}): AsyncGenerator<ProposalEvent> {
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());

  try {
    for await (const message of query({
      prompt: buildPrompt(opts.project, opts.mode, opts.instructions),
      options: {
        model: opts.model || undefined,
        cwd: process.cwd(),
        settingSources: ["project"],
        skills: [PROPOSAL_SKILL],
        tools: ["Skill", "WebSearch", "WebFetch"], // research tools; no shell or files
        mcpServers: { [ARCHES_SERVER]: createArchesServer(opts.project) },
        allowedTools: ["WebSearch", "WebFetch", `mcp__${ARCHES_SERVER}__*`],
        maxTurns: 60,
        outputFormat: { type: "json_schema", schema: proposalJsonSchema },
        abortController,
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type !== "tool_use" || block.name === "StructuredOutput") continue;
          const label = progressLabel(block.name, (block.input ?? {}) as Record<string, unknown>);
          if (label) yield { type: "progress", label };
        }
      }
      if (message.type !== "result") continue;
      if (message.subtype === "success" && !message.is_error && message.structured_output) {
        const parsed = Proposal.safeParse(message.structured_output);
        if (parsed.success) yield { type: "proposal", proposal: parsed.data };
        else yield { type: "error", message: "The proposal came back in an unexpected shape. Please try again." };
      } else {
        yield { type: "error", message: "The proposal run didn't finish. Please try again." };
      }
      return;
    }
  } catch (err) {
    if (abortController.signal.aborted) return;
    console.error("proposal agent failed", err);
    yield { type: "error", message: "The proposal run failed. Check the server log." };
  }
}
