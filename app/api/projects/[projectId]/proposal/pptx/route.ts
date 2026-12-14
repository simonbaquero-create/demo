import { buildPptx } from "@/lib/pptx";
import { proposalToSlides } from "@/lib/slides";
import { projectStore } from "@/lib/store/projects";
import { DEFAULT_THEME, loadTheme } from "@/lib/template";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET → the current proposal (with the consultant's edits) as an editable .pptx in the firm's theme. */
export async function GET(_req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project?.proposal) return Response.json({ error: "No proposal yet" }, { status: 404 });
  const client = /unconfirmed|not disclosed/i.test(project.brief.client_and_department) ? undefined : project.brief.client_and_department;
  const slides = proposalToSlides(project.proposal.current, { client, date: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }) });
  const buf = await buildPptx(slides, (await loadTheme()) ?? DEFAULT_THEME);
  const name = `${project.proposal.current.title.replace(/[^\p{L}\p{N} _.-]+/gu, "").trim().slice(0, 80) || "Proposal"}.pptx`;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="proposal.pptx"; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}
