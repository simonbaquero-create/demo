import { withUserKeys } from "@/lib/request-keys";
import { z } from "zod";
import { runProposalAgent } from "@/lib/agent/proposal-agent";
import { userEdits } from "@/lib/edits";
import { sortGaps } from "@/lib/gap-priority";
import { checkProposal } from "@/lib/proposal-checks";
import { Proposal } from "@/lib/schemas/proposal";
import { projectStore } from "@/lib/store/projects";

export const runtime = "nodejs";
export const maxDuration = 800;
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ projectId: string }> };

/** GET → the saved proposal state (Arches' draft, the user's current version, checks, history). */
export async function GET(_req: Request, { params }: Ctx) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project?.proposal) return Response.json({ error: "No proposal yet" }, { status: 404 });
  return Response.json({ proposal: project.proposal });
}

const RunBody = z.object({ mode: z.enum(["build", "rework", "answers"]), instructions: z.string().max(4000).optional() });

/**
 * POST { mode: "build" | "rework", instructions? } → server-sent events: progress, then { type: "saved", checks }, or error.
 * "rework" sends the user's edits back to the skill as decisions and saves the new draft.
 * "answers" is the second iteration: the consultant's answers to the side-chat questions are folded into the challenge, hypotheses and gaps.
 */
export const POST = withUserKeys(async (req: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const body = RunBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) return Response.json({ error: "Project not found" }, { status: 404 });
  if (body.data.mode !== "build" && !project.proposal) return Response.json({ error: "No draft to rework yet" }, { status: 409 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      for await (const ev of runProposalAgent({ project, mode: body.data.mode, instructions: body.data.instructions, model: process.env.PROPOSAL_MODEL, signal: req.signal })) {
        if (ev.type !== "proposal") {
          send(ev);
          continue;
        }
        ev.proposal.gaps = sortGaps(ev.proposal.gaps);
        // The answers run never adds questions: keep the consultant's answers as given and mark them applied.
        if (body.data.mode === "answers" && project.proposal) {
          ev.proposal.consultant_questions = { items: project.proposal.current.consultant_questions.items, applied: true };
        }
        const now = new Date().toISOString();
        const edits = project.proposal ? userEdits(project.proposal.model_version, project.proposal.current).length : 0;
        const checks = checkProposal(ev.proposal);
        try {
          await projectStore.update(project.id, {
            status: "proposal_draft",
            proposal: {
              model_version: ev.proposal,
              current: ev.proposal,
              checks,
              generated_at: now,
              edited_at: null,
              history: [
                ...(project.proposal?.history ?? []),
                body.data.mode === "build" ? { at: now, kind: "generated" } : body.data.mode === "answers" ? { at: now, kind: "answered" } : { at: now, kind: "reworked", edits },
              ],
            },
          });
          send({ type: "saved", checks });
        } catch (err) {
          console.error("saving proposal failed", err);
          send({ type: "error", message: "The draft was created but couldn't be saved." });
        }
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
});

/** PUT { proposal } → saves the user's edited version; returns the checks and how many edits differ from the model's draft. */
export async function PUT(req: Request, { params }: Ctx) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project?.proposal) return Response.json({ error: "No draft to edit" }, { status: 404 });
  const body = z.object({ proposal: Proposal }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "The edited proposal is not valid", issues: body.error.issues.slice(0, 5) }, { status: 400 });

  const now = new Date().toISOString();
  const checks = checkProposal(body.data.proposal);
  const edits = userEdits(project.proposal.model_version, body.data.proposal).length;
  const last = project.proposal.history.at(-1);
  const history = last?.kind === "edited" ? [...project.proposal.history.slice(0, -1), { at: now, kind: "edited" as const, edits }] : [...project.proposal.history, { at: now, kind: "edited" as const, edits }];
  await projectStore.update(project.id, { proposal: { ...project.proposal, current: body.data.proposal, checks, edited_at: now, history } });
  return Response.json({ checks, edits });
}
