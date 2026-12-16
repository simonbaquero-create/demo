import { agentEnv } from "../request-keys";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { crustdataConfigured, searchPeople } from "../crustdata";
import { describeEdits, diffLeaves } from "../edits";
import { ExpertCallsPlan, expertCallsJsonSchema } from "../schemas/expert-calls";
import type { Candidate, StoredProject } from "../store/projects";
import type { GapCheck } from "./gap-check-agent";
import { gapPriority } from "../gap-priority";

export const EXPERT_CALLS_SKILL = "research-desk-expert-calls";
const SERVER = "arches";

export type ExpertCallsEvent =
  | { type: "progress"; label: string }
  | { type: "plan"; plan: ExpertCallsPlan; candidates: Record<string, Candidate> }
  | { type: "error"; message: string };

/** The consultant's client, so their staff are never proposed. */
function clientCompanies(project: StoredProject): string[] {
  const v = project.brief.client_and_department ?? "";
  return /unconfirmed|not disclosed|anonymous/i.test(v) ? [] : [v.split(/[,/(–-]/)[0]];
}

function createServer(project: StoredProject, candidates: Record<string, Candidate>, counter: { searches: number }, gapChecks: (GapCheck | null)[] = []) {
  let searchNo = 0;
  const proposal = project.proposal!.current;
  return createSdkMcpServer({
    name: SERVER,
    version: "0.1.0",
    tools: [
      tool(
        "get_proposal",
        "The consultant's current proposal to their client: key questions (with issue types), hypotheses (with evidence scores), estimates, and the numbered gaps list.",
        {},
        async () => ({
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  title: proposal.title,
                  language: proposal.language,
                  client: project.brief.client_and_department,
                  decision: project.brief.decision_to_make,
                  scope: project.brief.scope,
                  questions: proposal.hypotheses.questions.map((q) => ({
                    id: q.id, question: q.question, issue_type: q.issue_type, hypothesis: q.hypothesis, sub_questions: q.sub_questions,
                    evidence: q.evidence, evidence_score: q.evidence_score, confidence: q.confidence, cannot_say: q.cannot_say, to_validate: q.to_validate,
                    estimates: q.estimates.map((e) => ({ metric: e.metric, low: e.low, high: e.high, most_sensitive_input: e.most_sensitive_input, confidence: e.confidence })),
                  })),
                  approach_calls: proposal.approach.expert_calls_total,
                  gaps: proposal.gaps.map((g, i) => {
                    const c = gapChecks[i];
                    const online = c?.online_data ?? g.online_data;
                    return { id: i + 1, ...g, priority: c?.verdict === "answered_online" ? 0 : gapPriority({ relevance: g.relevance, online_data: online }), recheck: c ?? "not checked" };
                  }),
                },
                null,
                2,
              ),
            },
          ],
        }),
        { annotations: { readOnlyHint: true } },
      ),
      tool(
        "crustdata_search",
        "Semantic people search in Crustdata (search only, up to 50 results). Returns anonymous profiles with a ref like S1-07 to use in your picks. Never returns names or contact details.",
        { query: z.string().min(8).describe("Role + industry + geography + experience, in plain language") },
        async ({ query: q }) => {
          if (!crustdataConfigured()) {
            return { content: [{ type: "text" as const, text: "Crustdata is not connected in this environment. Return segments and queries only, with no experts." }] };
          }
          try {
            searchNo += 1;
            counter.searches += 1;
            const r = await searchPeople(q, { limit: 50, excludeCompanies: clientCompanies(project) });
            const rows = r.profiles.map((p, i) => {
              const ref = `S${searchNo}-${String(i + 1).padStart(2, "0")}`;
              const location = [p.city, p.country].filter(Boolean).join(", ");
              candidates[ref] = { crustdata_id: p.crustdata_id, segment_query: q, title: p.title, company: p.company, location, current_since: p.current_since, fit: p.fit, history: p.history };
              return { ref, title: p.title, headline: p.headline, company: p.company, location, in_role_since: p.current_since?.slice(0, 7) ?? null, fit: p.fit, work_history: p.history.slice(0, 6) };
            });
            return {
              content: [
                { type: "text" as const, text: JSON.stringify({ total_count: r.total_count, hidden_because_they_work_at_the_client: r.hidden_conflicts, profiles: rows }) },
              ],
            };
          } catch (err) {
            return { content: [{ type: "text" as const, text: `Search failed: ${(err as Error).message}` }], isError: true };
          }
        },
        { annotations: { readOnlyHint: true, openWorldHint: true } },
      ),
    ],
  });
}

function buildPrompt(project: StoredProject, mode: "build" | "rework", instructions?: string) {
  const lines = [
    `/${EXPERT_CALLS_SKILL}`,
    "",
    "You are inside Arches Research Desk. The reader is a consultant who just drafted a proposal to their own client. Call get_proposal first, then for every gap propose a method (ai_interview, b2b_survey or expert_call), draft questions and a target profile, and search Crustdata.",
    "Each gap comes with an independent web re-check (recheck) and a priority (relevance × scarcity of online data). Order gap_plans by priority, highest first. For a gap the re-check found answered online, say so in why_method and propose the lightest method, or none if the public data is enough; spend searches and experts on high-priority gaps.",
    "For each profile, write 2-3 screening questions specific to this proposal that confirm a candidate has the needed experience.",
    "Group gaps into 2-5 expert profiles so one type of expert closes as many gaps as it credibly can; flag profiles with no good matches as custom_recruit. Prefer individual experts who can answer several gaps.",
    "Return the plan through the structured output. Use only refs that crustdata_search returned in this run.",
  ];
  const prev = project.expert_calls;
  if (mode === "rework" && prev) {
    const edits = diffLeaves(prev.model_version, prev.current);
    lines.push(
      "",
      "The consultant edited your previous plan. Treat their edits as decisions: keep experts they kept, drop ones they removed, respect changed methods, target profiles and questions.",
      "This is a second iteration: run crustdata_search again for every gap's target profile (use their edited profile and note to refine each query). Refs from earlier runs are no longer valid, so re-find any expert you keep and pick the best 5-10 from this run's results.",
      `Edits (${edits.length}):`,
      edits.length ? describeEdits(edits) : "(no field edits)",
      ...(instructions?.trim() ? ["", "The consultant's note:", instructions.trim()] : []),
      ...(prev.feedback && Object.keys(prev.feedback).length
        ? [
            "",
            "One-click feedback on experts (search for more people like the 'more' ones; drop the 'less' ones and avoid similar profiles):",
            ...Object.entries(prev.feedback).map(([ref, v]) => {
              const e = prev.current.experts.find((x) => x.ref === ref);
              return `- ${v === "more" ? "MORE LIKE THIS" : "NOT RELEVANT"}: ${e ? `${e.title}, ${e.company}, ${e.location}` : ref}`;
            }),
          ]
        : []),
      "",
      "Their current version (JSON):",
      JSON.stringify(prev.current),
    );
  }
  return lines.join("\n");
}

export async function* runExpertCallsAgent(opts: {
  project: StoredProject;
  gapChecks?: (GapCheck | null)[];
  mode: "build" | "rework";
  instructions?: string;
  model?: string;
  signal?: AbortSignal;
}): AsyncGenerator<ExpertCallsEvent> {
  const candidates: Record<string, Candidate> = {};
  const counter = { searches: 0 };
  const gapChecks = opts.gapChecks ?? [];
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());
  try {
    for await (const message of query({
      prompt: buildPrompt(opts.project, opts.mode, opts.instructions),
      options: {
        model: opts.model || undefined,
        cwd: process.cwd(),
        settingSources: ["project"],
        skills: [EXPERT_CALLS_SKILL],
        tools: ["Skill"], // no web, shell or files: Crustdata and the proposal only
        mcpServers: { [SERVER]: createServer(opts.project, candidates, counter, gapChecks) },
        allowedTools: [`mcp__${SERVER}__*`],
        maxTurns: 30,
        outputFormat: { type: "json_schema", schema: expertCallsJsonSchema },
        abortController,
        env: agentEnv(),
      },
    })) {
      if (message.type === "assistant") {
        for (const block of message.message.content) {
          if (block.type !== "tool_use") continue;
          const input = (block.input ?? {}) as { query?: string };
          if (block.name === `mcp__${SERVER}__crustdata_search`) yield { type: "progress", label: `Searching experts: ${input.query ?? ""}` };
          if (block.name === `mcp__${SERVER}__get_proposal`) yield { type: "progress", label: "Reading your proposal and its gaps" };
        }
      }
      if (message.type !== "result") continue;
      if (message.subtype === "success" && !message.is_error && message.structured_output) {
        const parsed = ExpertCallsPlan.safeParse(message.structured_output);
        const plannedProfiles = parsed.success ? new Set(parsed.data.gap_plans.map((g) => g.search_query.trim().toLowerCase()).filter(Boolean)).size : 0;
        if (parsed.success && crustdataConfigured() && opts.mode === "rework" && counter.searches < Math.max(1, plannedProfiles)) {
          yield { type: "error", message: `The re-plan ran ${counter.searches} of ${plannedProfiles} expert searches, so it wasn't saved. Try again.` };
        } else if (parsed.success) yield { type: "plan", plan: parsed.data, candidates };
        else yield { type: "error", message: "The expert plan came back in an unexpected shape. Please try again." };
      } else {
        yield { type: "error", message: "The expert search didn't finish. Please try again." };
      }
      return;
    }
  } catch (err) {
    if (abortController.signal.aborted) return;
    console.error("expert calls agent failed", err);
    yield { type: "error", message: "The expert search failed. Check the server log." };
  }
}
