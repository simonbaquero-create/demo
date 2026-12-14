import { z } from "zod";
import { setIn } from "@/lib/edits";
import { OFFERINGS } from "@/lib/offerings";
import { Method } from "@/lib/schemas/expert-calls";
import { projectStore, publicExpertCalls } from "@/lib/store/projects";

export const runtime = "nodejs";

const Body = z.object({
  gap_id: z.number().int().min(1),
  method: Method,
  action: z.enum(["workplan", "send"]),
  refs: z.array(z.string()).max(10).default([]),
});

/**
 * POST { gap_id, method, action, refs } → records how the consultant will close one gap.
 * "workplan" adds it to the proposal's workplan; "send" also sends it to Arches' client portal,
 * where Arches' team recruits (using the stored Crustdata ids) and launches it. Nothing reaches
 * experts automatically.
 */
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const project = await projectStore.get(projectId).catch(() => null);
  const ec = project?.expert_calls;
  if (!project?.proposal || !ec) return Response.json({ error: "No plan for this project" }, { status: 404 });
  const { gap_id, method, action, refs } = body.data;
  const plan = ec.current.gap_plans.find((g) => g.gap_id === gap_id);
  if (!plan) return Response.json({ error: `No plan for gap ${gap_id}` }, { status: 404 });
  const unknown = refs.filter((r) => !ec.candidates[r]);
  if (unknown.length) return Response.json({ error: `Unknown experts: ${unknown.join(", ")}` }, { status: 400 });

  // Add a workplan line to the consultant's proposal (once per gap).
  let proposal = project.proposal;
  const label = `Close gap ${gap_id} (${OFFERINGS[method].label}): ${plan.target_profile}`;
  const schedule = proposal.current.approach.schedule;
  const existing = schedule.findIndex((r) => r.activities.startsWith(`Close gap ${gap_id} (`));
  const row = { week: "Before sending", activities: label, milestone: action === "send" ? "Sent to Arches" : "" };
  const nextSchedule = existing >= 0 ? schedule.map((r, i) => (i === existing ? row : r)) : [...schedule, row];
  proposal = { ...proposal, current: setIn(proposal.current, ["approach", "schedule"], nextSchedule), edited_at: new Date().toISOString() };

  const choice = { method, status: action === "send" ? ("sent" as const) : ("in_workplan" as const), at: new Date().toISOString(), refs };
  const choices = { ...ec.choices, [String(gap_id)]: choice };
  const anySent = Object.values(choices).some((c) => c.status === "sent");
  const updated = await projectStore.update(project.id, {
    status: anySent ? "calls_requested" : project.status,
    proposal,
    expert_calls: { ...ec, choices },
  });
  return Response.json({ choice, expert_calls: publicExpertCalls(updated.expert_calls!) });
}
