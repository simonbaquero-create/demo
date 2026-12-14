import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ExpertCallsWorkspace } from "@/components/experts/ExpertCallsWorkspace";
import { crustdataConfigured } from "@/lib/crustdata";
import { projectStore, publicExpertCalls } from "@/lib/store/projects";

export const dynamic = "force-dynamic";

/** Screen 3: expert calls proposed to the consultant to close the gaps in their proposal. */
export default async function ExpertsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) notFound();

  return (
    <AppShell activeId={project.id}>
      <p className="breadcrumb">
        Projects / <Link href={`/projects/${project.id}`}>{project.title}</Link> / Expert calls
      </p>
      {project.proposal ? (
        <ExpertCallsWorkspace
          projectId={project.id}
          gaps={project.proposal.current.gaps}
          initial={project.expert_calls ? publicExpertCalls(project.expert_calls) : null}
          crustdataReady={crustdataConfigured()}
        />
      ) : (
        <p className="pstart-copy">
          Draft your proposal first: the expert calls are planned from its gaps. <Link href={`/projects/${project.id}`}>Go to the proposal</Link>
        </p>
      )}
    </AppShell>
  );
}
