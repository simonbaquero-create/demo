import { runIntakeAgent } from "@/lib/agent/intake-agent";
import { IntakeRequest } from "@/lib/schemas/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST { messages, questionsAsked, forceStart } → the next intake turn, with the server's start/ask decision applied. */
export async function POST(req: Request) {
  const body = IntakeRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  try {
    return Response.json(await runIntakeAgent(body.data, process.env.INTAKE_MODEL));
  } catch (err) {
    console.error("intake agent failed", err);
    return Response.json({ error: "Arches couldn't read the request. Check the server log and ANTHROPIC_API_KEY." }, { status: 502 });
  }
}
