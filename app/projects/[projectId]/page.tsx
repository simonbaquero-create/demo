import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { IntakeBriefView } from "@/components/IntakeBriefView";
import { fmtDate, ProjectSteps } from "@/components/ProjectSteps";
import { ProposalWorkspace } from "@/components/proposal/ProposalWorkspace";
import { projectStore } from "@/lib/store/projects";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) notFound();
  const hasProposal = Boolean(project.proposal);

  return (
    <AppShell activeId={project.id}>
      <div className="project-head">
        <div>
          <p className="breadcrumb">{project.title} · started {fmtDate(project.created_at)}</p>
          {!hasProposal && <h1 className="page-title">{project.title}</h1>}
        </div>
        <ProjectSteps project={project} current="proposal" />
      </div>
      <details className="brief-details" id="brief" open={!hasProposal}>
        <summary className="sub-title">Your client&apos;s brief</summary>
        <IntakeBriefView brief={project.brief} />
      </details>
      <ProposalWorkspace projectId={project.id} initial={project.proposal ?? null} />
    </AppShell>
  );
}
