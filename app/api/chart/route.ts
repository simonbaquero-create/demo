import { runChartAgent } from "@/lib/agent/chart-agent";
import { getProject, getSlide } from "@/lib/data/projects";
import { ChartRequest } from "@/lib/schemas/chart";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { projectId, slideId, request } → server-sent events: progress, chart, error. */
export async function POST(req: Request) {
  const body = ChartRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const project = getProject(body.data.projectId);
  if (!project || !getSlide(project, body.data.slideId)) {
    return Response.json({ error: "Project or slide not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      for await (const event of runChartAgent({
        project,
        slideId: body.data.slideId,
        request: body.data.request,
        model: process.env.CHART_MODEL,
        signal: req.signal,
      })) {
        send(event);
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
