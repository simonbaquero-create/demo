import { withUserKeys } from "@/lib/request-keys";
import { z } from "zod";
import { runExhibitAgent } from "@/lib/agent/exhibit-agent";
import { projectStore } from "@/lib/store/projects";

export const runtime = "nodejs";
export const maxDuration = 800;
export const dynamic = "force-dynamic";

/**
 * POST { q, index, request } → SSE: progress, then { type: "exhibit", exhibit, rationale, problems, newFigures }.
 * Redraws one exhibit of the saved proposal. Nothing is stored here: the screen applies the
 * result as the consultant's edit, so it autosaves and counts as their decision on rework.
 */
export const POST = withUserKeys(async (req: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  const { projectId } = await params;
  const body = z.object({ q: z.number().int().min(0), index: z.number().int().min(0), request: z.string().min(3).max(2000) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Say what you want the exhibit to show." }, { status: 400 });
  const project = await projectStore.get(projectId).catch(() => null);
  const proposal = project?.proposal?.current;
  if (!proposal) return Response.json({ error: "No proposal yet" }, { status: 404 });
  if (!proposal.hypotheses.questions[body.data.q]?.exhibits[body.data.index]) return Response.json({ error: "That exhibit no longer exists" }, { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for await (const ev of runExhibitAgent({ proposal, q: body.data.q, index: body.data.index, request: body.data.request, model: process.env.CHART_MODEL, signal: req.signal })) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
});
