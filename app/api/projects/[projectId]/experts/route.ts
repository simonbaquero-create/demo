import { withUserKeys } from "@/lib/request-keys";
import { z } from "zod";
import { runExpertCallsAgent } from "@/lib/agent/expert-calls-agent";
import { checkAllGaps } from "@/lib/agent/gap-check-agent";
import { diffLeaves } from "@/lib/edits";
import { checkExpertCalls } from "@/lib/expert-calls-checks";
import { ExpertCallsPlan } from "@/lib/schemas/expert-calls";
import { type Candidate, projectStore, publicExpertCalls } from "@/lib/store/projects";

export const runtime = "nodejs";
export const maxDuration = 800;
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ projectId: string }> };

/** Profile facts always come from the search result, never from the model's wording. */
function pinFacts(plan: ExpertCallsPlan, candidates: Record<string, Candidate>): ExpertCallsPlan {
  return {
    ...plan,
    experts: plan.experts.map((e) => {
      const c = candidates[e.ref];
      return c ? { ...e, title: c.title || e.title, company: c.company || e.company, location: c.location || e.location, fit: c.fit ?? e.fit, work_history: c.history ?? [] } : e;
    }),
  };
}

export async function GET(_req: Request, { params }: Ctx) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project?.expert_calls) return Response.json({ error: "No expert plan yet" }, { status: 404 });
  return Response.json({ expert_calls: publicExpertCalls(project.expert_calls) });
}

const RunBody = z.object({ mode: z.enum(["build", "rework"]), instructions: z.string().max(4000).optional() });

/** POST { mode, instructions? } → SSE: progress, then { type: "saved" } or error. */
export const POST = withUserKeys(async (req: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const body = RunBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });
  if (!project.proposal) return Response.json({ error: "Draft the proposal first" }, { status: 409 });
  if (body.data.mode === "rework" && !project.expert_calls) return Response.json({ error: "No plan to rework yet" }, { status: 409 });
  const gapCount = project.proposal.current.gaps.length;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      const gaps = project.proposal!.current.gaps;
      // Second, independent web check of every gap before planning (reused on re-plans).
      let gapChecks = project.expert_calls?.gap_checks;
      if (body.data.mode === "build" || !gapChecks || gapChecks.length !== gaps.length) {
        const context = `${project.proposal!.current.title}. Client: ${project.brief.client_and_department}. Scope: ${project.brief.scope}.`;
        gapChecks = await checkAllGaps(gaps, context, {
          model: process.env.GAPCHECK_MODEL || process.env.EXPERTS_MODEL,
          signal: req.signal,
          onStart: (i) => send({ type: "progress", label: `Checking gap ${i + 1} online: ${gaps[i].gap}` }),
        });
        const answered = gapChecks.filter((c) => c?.verdict === "answered_online").length;
        send({ type: "progress", label: `Gap checks done${answered ? `: ${answered} answered online` : ""}` });
      }
      for await (const ev of runExpertCallsAgent({ project, gapChecks, mode: body.data.mode, instructions: body.data.instructions, model: process.env.EXPERTS_MODEL, signal: req.signal })) {
        if (ev.type !== "plan") {
          send(ev);
          continue;
        }
        const now = new Date().toISOString();
        const plan = pinFacts(ev.plan, ev.candidates);
        const checks = checkExpertCalls(plan, new Set(Object.keys(ev.candidates)), gapCount);
        const prev = project.expert_calls;
        const edits = prev ? diffLeaves(prev.model_version, prev.current).length : 0;
        try {
          await projectStore.update(project.id, {
            status: "expert_calls_proposed",
            expert_calls: {
              model_version: plan,
              current: plan,
              checks,
              candidates: ev.candidates,
              generated_at: now,
              edited_at: null,
              history: [...(prev?.history ?? []), body.data.mode === "build" ? { at: now, kind: "generated" } : { at: now, kind: "reworked", edits }],
              choices: prev?.choices ?? {},
              gap_checks: gapChecks,
            },
          });
          send({ type: "saved", checks });
        } catch (err) {
          console.error("saving expert plan failed", err);
          send({ type: "error", message: "The plan was made but couldn't be saved." });
        }
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
});

/** PUT { plan } → saves the consultant's edits. Profile facts stay pinned to the search results. */
export async function PUT(req: Request, { params }: Ctx) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  const ec = project?.expert_calls;
  if (!project || !ec) return Response.json({ error: "No plan to edit" }, { status: 404 });
  const body = z
    .object({ plan: ExpertCallsPlan, feedback: z.record(z.string(), z.enum(["more", "less"])).optional() })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "The edited plan is not valid" }, { status: 400 });
  const plan = pinFacts(body.data.plan, ec.candidates);
  const checks = checkExpertCalls(plan, new Set(Object.keys(ec.candidates)), project.proposal?.current.gaps.length ?? 0);
  const now = new Date().toISOString();
  const edits = diffLeaves(ec.model_version, plan).length;
  const last = ec.history.at(-1);
  const history = last?.kind === "edited" ? [...ec.history.slice(0, -1), { at: now, kind: "edited" as const, edits }] : [...ec.history, { at: now, kind: "edited" as const, edits }];
  await projectStore.update(project.id, { expert_calls: { ...ec, current: plan, checks, edited_at: now, history, feedback: body.data.feedback ?? ec.feedback } });
  return Response.json({ checks, edits });
}
