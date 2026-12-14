import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ExpertCallsWorkspace } from "@/components/experts/ExpertCallsWorkspace";
import { fmtDate, ProjectSteps } from "@/components/ProjectSteps";
import { crustdataConfigured } from "@/lib/crustdata";
import { projectStore, publicExpertCalls } from "@/lib/store/projects";

export const dynamic = "force-dynamic";

/** Screen 3: how to close each gap in the consultant's proposal. */
export default async function ExpertsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) notFound();

  return (
    <AppShell activeId={project.id}>
      <div className="project-head">
        <p className="breadcrumb">{project.title} · started {fmtDate(project.created_at)}</p>
        <ProjectSteps project={project} current="gaps" />
      </div>
      {project.proposal ? (
        <ExpertCallsWorkspace
          projectId={project.id}
          gaps={project.proposal.current.gaps}
          initial={project.expert_calls ? publicExpertCalls(project.expert_calls) : null}
          crustdataReady={crustdataConfigured()}
        />
      ) : (
        <div className="empty">
          <h1 className="page-title">Draft your proposal first</h1>
          <p className="lede">The ways to close gaps are planned from your proposal&apos;s open gaps.</p>
          <Link href={`/projects/${project.id}`} className="btn btn-accent">Go to your proposal</Link>
        </div>
      )}
    </AppShell>
  );
}
