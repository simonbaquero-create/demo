import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { IntakeBriefView } from "@/components/IntakeBriefView";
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
      <p className="breadcrumb">Projects / {project.title}</p>
      {!hasProposal && <h1>{project.title}</h1>}
      <p className="meta">
        Created {new Date(project.created_at).toLocaleString("en-US")} · Brief confirmed
        {hasProposal ? " · Proposal draft" : ""}
      </p>
      <details className="brief-details" open={!hasProposal}>
        <summary className="eyebrow">Intake brief</summary>
        <IntakeBriefView brief={project.brief} />
      </details>
      <ProposalWorkspace projectId={project.id} initial={project.proposal ?? null} />
    </AppShell>
  );
}
