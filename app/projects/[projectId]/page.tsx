import { AppShell } from "@/components/AppShell";
import { IntakeBriefView } from "@/components/IntakeBriefView";
import { fmtDate, ProjectSteps } from "@/components/ProjectSteps";
import { ProposalWorkspace } from "@/components/proposal/ProposalWorkspace";
import { projectStore } from "@/lib/store/projects";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ draft?: string }>;
}) {
  const { projectId } = await params;
  const { draft } = await searchParams;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) {
    return (
      <AppShell activeId={projectId}>
        <div className="project-head">
          <div>
            <h1 className="page-title">We couldn&apos;t find this project</h1>
            <p className="muted">
              This server has no saved project with the id <code>{projectId}</code>. Projects are saved as files on the machine that runs the app
              (<code>.data/projects</code>, or <code>$DATA_DIR/projects</code>). That folder must be writable and must stay the same between requests: a
              hosted copy with several instances, or a read-only disk, loses the project right after the chat ends.
            </p>
            <p><a href="/">Start a new proposal</a></p>
          </div>
        </div>
      </AppShell>
    );
  }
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
      <details className="brief-details" id="brief">
        <summary className="sub-title">Your client&apos;s brief</summary>
        <IntakeBriefView brief={project.brief} />
      </details>
      <ProposalWorkspace projectId={project.id} initial={project.proposal ?? null} autoStart={draft === "1" && !hasProposal} />
    </AppShell>
  );
}
