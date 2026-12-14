import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ProposalSlide } from "@/components/ProposalSlide";
import { getProject } from "@/lib/data/projects";
import { defaultChart } from "@/lib/default-chart";

export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ slide?: string }>;
}) {
  const { projectId } = await params;
  const { slide: slideId } = await searchParams;
  const project = getProject(projectId);
  if (!project) notFound();
  const slide = project.slides.find((s) => s.id === slideId) ?? project.slides[0];

  return (
    <AppShell active="Vietnam EV 2W batteries">
      <p className="breadcrumb">Projects / {project.name}</p>
      <h1>{project.name}</h1>
      <ProposalSlide projectId={project.id} slide={slide} sources={project.sources} initialChart={defaultChart(project)} />
    </AppShell>
  );
}
