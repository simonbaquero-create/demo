import { agentEnv } from "../request-keys";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

/**
 * A second, independent web check of one gap, run when the consultant opens "Close the gaps".
 * Each gap gets its own fresh run (no shared context), so a gap the proposal agent missed data
 * for is looked at again from scratch before we propose spending on expert insights.
 */
export const GapCheck = z.object({
  verdict: z.enum(["still_open", "partly_answered", "answered_online"]),
  findings: z.string().describe("2-3 sentences: what public sources say about this gap, or that nothing usable was found"),
  sources: z.array(z.object({ title: z.string(), url: z.string() })).max(4).describe("Pages you actually read; empty if none"),
  online_data: z.enum(["none", "thin", "some"]).describe("How much usable public data exists"),
});
export type GapCheck = z.infer<typeof GapCheck>;
const gapCheckJsonSchema = z.toJSONSchema(GapCheck, { target: "draft-7" });

const SYSTEM = `You independently verify one research gap from a consultant's proposal, using web search.
- Search 1-3 times with different wording, and read the most promising page(s). Prefer official statistics, regulators, company filings and reputable research.
- verdict: answered_online if public sources answer the gap well enough for a proposal; partly_answered if they give a proxy, a range or old data; still_open if nothing usable exists.
- Only cite pages you actually read. Never invent figures or sources. Be brief.`;

export async function runGapCheck(opts: {
  gap: { gap: string; why_it_matters: string };
  context: string;
  model?: string;
  signal?: AbortSignal;
}): Promise<GapCheck | null> {
  const abortController = new AbortController();
  opts.signal?.addEventListener("abort", () => abortController.abort());
  try {
    for await (const message of query({
      prompt: `Context: ${opts.context}\n\nGap to verify: ${opts.gap.gap}\nWhy it matters: ${opts.gap.why_it_matters}\nToday is ${new Date().toISOString().slice(0, 10)}.`,
      options: {
        systemPrompt: SYSTEM,
        model: opts.model || undefined,
        tools: ["WebSearch", "WebFetch"],
        allowedTools: ["WebSearch", "WebFetch"],
        settingSources: [],
        effort: "low",
        maxTurns: 8,
        outputFormat: { type: "json_schema", schema: gapCheckJsonSchema },
        abortController,
        env: agentEnv(),
      },
    })) {
      if (message.type !== "result") continue;
      if (message.subtype === "success" && !message.is_error && message.structured_output) {
        const parsed = GapCheck.safeParse(message.structured_output);
        return parsed.success ? parsed.data : null;
      }
      return null;
    }
  } catch (err) {
    if (!abortController.signal.aborted) console.error("gap check failed", err);
  }
  return null;
}

/** Runs checks for all gaps, a few at a time, reporting each as it starts. */
export async function checkAllGaps(
  gaps: { gap: string; why_it_matters: string }[],
  context: string,
  opts: { model?: string; signal?: AbortSignal; onStart?: (i: number) => void; concurrency?: number } = {},
): Promise<(GapCheck | null)[]> {
  const results: (GapCheck | null)[] = new Array(gaps.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < gaps.length) {
      const i = next++;
      opts.onStart?.(i);
      results[i] = await runGapCheck({ gap: gaps[i], context, model: opts.model, signal: opts.signal });
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? 3, gaps.length) }, worker));
  return results;
}
