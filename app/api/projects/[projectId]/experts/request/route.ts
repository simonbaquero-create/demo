import { z } from "zod";
import { projectStore } from "@/lib/store/projects";

export const runtime = "nodejs";

/**
 * POST { refs, minutes_per_call, note } → records the consultant's request for calls.
 * Arches' team picks it up (the stored Crustdata ids let them recruit the right people);
 * nothing is sent to experts automatically.
 */
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const body = z
    .object({ refs: z.array(z.string()).min(1).max(10), minutes_per_call: z.number().int().min(15).max(120), note: z.string().max(2000).default("") })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Pick at least one expert" }, { status: 400 });
  const project = await projectStore.get(projectId).catch(() => null);
  const ec = project?.expert_calls;
  if (!project || !ec) return Response.json({ error: "No expert plan" }, { status: 404 });
  const unknown = body.data.refs.filter((r) => !ec.candidates[r]);
  if (unknown.length) return Response.json({ error: `Unknown experts: ${unknown.join(", ")}` }, { status: 400 });
  const request = { at: new Date().toISOString(), ...body.data, status: "requested" as const };
  await projectStore.update(project.id, { status: "calls_requested", expert_calls: { ...ec, request } });
  return Response.json({ request });
}
