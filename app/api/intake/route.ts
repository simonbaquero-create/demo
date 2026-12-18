import { withUserKeys } from "@/lib/request-keys";
import { runIntakeAgent } from "@/lib/agent/intake-agent";
import { IntakeRequest } from "@/lib/schemas/intake";
import { projectStore } from "@/lib/store/projects";

export const runtime = "nodejs";
export const maxDuration = 800;
export const dynamic = "force-dynamic";

/**
 * POST { messages, stage, questionsAsked, forceSummary } → server-sent events:
 * progress (each web search), then the turn, or an error.
 * When the client confirms the playback, the brief is saved as a project and its id is included.
 */
export const POST = withUserKeys(async (req: Request) => {
  const body = IntakeRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      for await (const event of runIntakeAgent(body.data, { model: process.env.INTAKE_MODEL, signal: req.signal })) {
        if (event.type === "turn" && event.turn.stage === "done" && event.turn.brief) {
          try {
            const project = await projectStore.create({
              title: event.turn.project_title,
              status: "intake_confirmed",
              language: event.turn.language,
              brief: event.turn.brief,
              intake_transcript: body.data.messages,
            });
            send({ type: "turn", turn: { ...event.turn, project_id: project.id } });
          } catch (err) {
            console.error("saving project failed", err);
            send({ type: "error", message: "The brief was confirmed but couldn't be saved. Please try again." });
          }
          continue;
        }
        send(event);
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
});
