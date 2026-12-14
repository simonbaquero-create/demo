import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { IntakeBriefView } from "@/components/IntakeBriefView";
import { projectStore } from "@/lib/store/projects";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await projectStore.get(projectId).catch(() => null);
  if (!project) notFound();

  return (
    <AppShell activeId={project.id}>
      <p className="breadcrumb">Projects / {project.title}</p>
      <h1>{project.title}</h1>
      <p className="meta">Created {new Date(project.created_at).toLocaleString("en-US")} · Brief confirmed</p>
      <p className="eyebrow">Intake brief</p>
      <IntakeBriefView brief={project.brief} />
    </AppShell>
  );
}
