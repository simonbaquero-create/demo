import { runIntakeAgent } from "@/lib/agent/intake-agent";
import { IntakeRequest } from "@/lib/schemas/intake";
import { projectStore } from "@/lib/store/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { messages, stage, questionsAsked, forceSummary } → the next intake turn.
 * When the client confirms the playback, the brief is saved as a new project and its id is returned.
 */
export async function POST(req: Request) {
  const body = IntakeRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  try {
    const turn = await runIntakeAgent(body.data, process.env.INTAKE_MODEL);
    if (turn.stage === "done" && turn.brief) {
      const project = await projectStore.create({
        title: turn.project_title,
        status: "intake_confirmed",
        language: turn.language,
        brief: turn.brief,
        intake_transcript: body.data.messages,
      });
      return Response.json({ ...turn, project_id: project.id });
    }
    return Response.json(turn);
  } catch (err) {
    console.error("intake failed", err);
    return Response.json({ error: "Arches couldn't process that. Please try again." }, { status: 502 });
  }
}
