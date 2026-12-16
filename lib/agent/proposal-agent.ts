import { agentEnv } from "../request-keys";
import { readFileSync } from "node:fs";
import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { describeEdits, userEdits } from "../edits";
import { Proposal, proposalJsonSchema } from "../schemas/proposal";
import type { StoredProject } from "../store/projects";
import { ARCHES_SERVER, createArchesServer } from "./proposal-tools";

export const PROPOSAL_SKILL = "research-desk-proposal";

export type ProposalEvent =
  | { type: "progress"; label: string }
  | { type: "proposal"; proposal: Proposal }
  | { type: "error"; message: string };

/** The skill's references. The agent has no file tools, so they travel in the prompt. */
function reference(name: string): string {
  try {
    return readFileSync(path.join(process.cwd(), ".claude/skills", PROPOSAL_SKILL, "references", name), "utf8");
  } catch {
    return "";
  }
}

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
  if (name === "Skill") return "Loading the proposal skill";
  return null;
}

type Mode = "build" | "rework" | "answers";

function buildPrompt(project: StoredProject, mode: Mode, instructions?: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const lines = [
    `/${PROPOSAL_SKILL}`,
    "",
    `You are running inside Arches Research Desk. The user is a consultant drafting a proposal to their own client. Today is ${today}; use it as the access date for anything you look up.`,
    "Start by calling get_intake_brief: it is what the consultant told us about their client's request. Don't re-ask it; list anything missing as Gap.",
    "Arches primary data (EKB transcripts, past screening answers) is not connected in this app yet. Don't claim Arches data; tag sections by the sources you actually used.",
    "Write the proposal in the consultant's voice to their client, ready to show them with minimal edits: titles, so-whats, questions and hypotheses address the client as 'you/your' (never 'the client'), and are short and state the answer or deliverable. Each question's hypothesis is a confident one- or two-sentence so-what statement (the answer, then what it means for them), never labelled as a hypothesis and with no hedging, sources or company examples; those belong in the evidence. Don't pitch Arches or expert calls inside it; put every open question in the gaps list, which the next screen turns into proposed expert calls.",
    "Section 2 (client_situation) is a storyline, not a questionnaire: situation, complication, the decision, then 2-4 dilemmas the reader must settle, each tested by one or more key questions. Anything we still need to learn from the consultant about their client is NOT written into the document: put it in consultant_questions.items (0-5, ranked by impact, MECE suggested answers, empty options for facts only they know) and write the draft on the most reasonable working assumption. Put anything the reader must confirm in approach.to_confirm.",
    "Return the whole proposal through the structured output.",
  ];
  const methods = reference("synthesis-methods.md");
  if (methods) lines.push("", "references/synthesis-methods.md (apply it to the issue tree, evidence scores, estimates, conclusions and executive summary):", methods);
  const writing = reference("writing-standard.md");
  if (writing) lines.push("", "references/writing-standard.md (the proposal is shown to the consultant's client with minimal edits; follow it for every heading, hypothesis, citation and row):", writing);
  const charts = reference("chart-rules.md");
  if (charts) lines.push("", "references/chart-rules.md (apply it to every exhibit and suggested exhibit; exhibits are checked against it in code):", charts);

  if ((mode === "rework" || mode === "answers") && project.proposal) {
    const { model_version, current } = project.proposal;
    const edits = userEdits(model_version, current);
    lines.push(
      "",
      "The user edited your previous draft. Their edits are decisions:",
      "- Keep every edited value as the user wrote it. If a source contradicts an edit, keep the edit and say so in that section's note or so-what.",
      "- Rework everything the edits affect so the proposal stays consistent: call counts between approach and fees; questions, hypotheses and the approach matrix; fees and totals; and the gaps list.",
      "- Search again only where an edit needs new evidence. Leave unedited, unaffected content as it is.",
      "",
      `Edits (${edits.length}), as path: before → after:`,
      edits.length ? describeEdits(edits) : "(no field edits)",
      ...(instructions?.trim() ? ["", "The user's note for this rework (treat as an instruction):", instructions.trim()] : []),
      "",
      "Current proposal with the user's edits (JSON):",
      JSON.stringify(current),
    );
    if (mode === "answers") {
      const items = current.consultant_questions.items;
      const fmt = (q: (typeof items)[number]) => `- ${q.id} ${q.question} (changes: ${q.affects.join(", ") || "the proposal"}) → ${q.status === "answered" ? q.answer : q.status === "skipped" ? "SKIPPED: keep your working assumption and do not ask again" : "not answered yet: leave as is"}`;
      lines.push(
        "",
        "This is the second iteration. The consultant answered the questions Arches put in the side chat:",
        ...items.map(fmt),
        "",
        "Update the proposal to reflect the answers:",
        "- Rewrite the challenge section (situation, complication, decision, dilemmas) so it reflects what they said, and update each dilemma's tested_in.",
        "- Adjust the key questions, hypotheses, sub-questions, evidence, estimates, approach, to_confirm, fees and gaps that an answer changes; re-rank the gaps. Anything an answer settles stops being a gap or a to_confirm item.",
        "- A skipped question changes nothing: keep the working assumption, and keep it in approach.to_confirm if the reader must confirm it.",
        "- Research: keep it quick. Search only where an answer names something new (a company, segment or route you have no evidence on), at most 3 searches in total, no deep research. Leave unaffected content as it is.",
        "- Do not add new consultant questions: return consultant_questions exactly as given.",
      );
    }
  }
  return lines.join("\n");
}

/** Builds or reworks a project's proposal with the research-desk-proposal skill. */
export async function* runProposalAgent(opts: {
  project: StoredProject;
  mode: Mode;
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
        maxTurns: opts.mode === "answers" ? 30 : 60,
        outputFormat: { type: "json_schema", schema: proposalJsonSchema },
        abortController,
        env: agentEnv(),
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
