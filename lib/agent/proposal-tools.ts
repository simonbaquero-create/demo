import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { crustdataConfigured, searchPeople } from "../crustdata";
import type { StoredProject } from "../store/projects";

export const ARCHES_SERVER = "arches";

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const fail = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true });

/** Companies whose staff must not appear in the expert sample (the client and its end client). */
function excludedCompanies(project: StoredProject): string[] {
  const v = project.brief.client_and_department;
  return /unconfirmed|not disclosed/i.test(v) ? [] : [v.split(/[,/(]/)[0]];
}

/** Arches data tools for one project. Crustdata is search-only and only offered when configured. */
export function createArchesServer(project: StoredProject) {
  const tools = [
    tool(
      "get_intake_brief",
      "Get the confirmed intake brief from the first screen (client's own words). Do not ask these again.",
      {},
      async () => json({ title: project.title, language: project.language, brief: project.brief }),
      { annotations: { readOnlyHint: true } },
    ),
  ];

  if (crustdataConfigured()) {
    tools.push(
      tool(
        "crustdata_search",
        "Search Crustdata for experts matching a plain-language query (role + industry + geography). Search only: returns titles, companies, countries and tenure, never names or contact details.",
        { query: z.string().min(5), limit: z.number().int().min(1).max(15).optional() },
        async ({ query, limit }) => {
          try {
            const r = await searchPeople(query, { limit, excludeCompanies: excludedCompanies(project) });
            return json({
              total_count: r.total_count,
              hidden_because_they_work_at_the_client: r.hidden_conflicts,
              profiles: r.profiles.map(({ id: _id, ...p }) => p),
            });
          } catch (err) {
            return fail(`Crustdata search failed: ${(err as Error).message}`);
          }
        },
        { annotations: { readOnlyHint: true, openWorldHint: true } },
      ) as unknown as (typeof tools)[number],
    );
  }

  return createSdkMcpServer({ name: ARCHES_SERVER, version: "0.1.0", tools });
}
