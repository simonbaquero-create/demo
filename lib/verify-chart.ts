import type { Project } from "./data/projects";
import type { ChartSpec } from "./schemas/chart";

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.005);

/**
 * Checks that every number and source in a chart exists in the project data.
 * The model is told to use only tool data; this is the backstop, so a chart with
 * an invented figure is flagged instead of shown as fact.
 */
export function verifyChart(chart: ChartSpec, project: Project): string[] {
  const problems: string[] = [];
  const sourceIds = new Set(project.sources.map((s) => s.id));
  const datasets = new Map(project.datasets.map((d) => [d.id, d]));

  for (const id of chart.source_ids) {
    if (!sourceIds.has(id)) problems.push(`Unknown source "${id}".`);
  }

  for (const s of chart.series) {
    const ds = datasets.get(s.dataset_id);
    if (!ds) {
      problems.push(`Series "${s.name}" uses unknown dataset "${s.dataset_id}".`);
      continue;
    }
    if (s.values.length !== chart.categories.length) {
      problems.push(`Series "${s.name}" has ${s.values.length} values for ${chart.categories.length} categories.`);
    }
    const allowed = ds.points.flatMap((p) => [p.value, p.low, p.high]).filter((v): v is number => v !== undefined);
    s.values.forEach((v, i) => {
      if (v !== null && !allowed.some((a) => close(v, a))) {
        problems.push(`${chart.categories[i] ?? `Value ${i + 1}`}: ${v} is not in dataset "${ds.title}".`);
      }
    });
  }

  for (const b of chart.range_bands ?? []) {
    const ds = datasets.get(b.dataset_id);
    const ok = ds?.points.some((p) => p.low !== undefined && p.high !== undefined && close(b.low, p.low) && close(b.high, p.high));
    if (!ok) problems.push(`Range ${b.low}–${b.high} for "${b.category}" is not in the project data.`);
  }

  if (chart.chart_type === "value_chain") {
    if (!chart.value_chain?.length) problems.push("Value-chain chart has no steps.");
    const known = new Set(project.value_chain.flatMap((st) => st.players.map((p) => p.name)));
    for (const st of chart.value_chain ?? []) {
      for (const p of st.players) {
        if (!known.has(p.name)) problems.push(`Player "${p.name}" is not in the project data.`);
        if (!sourceIds.has(p.source_id)) problems.push(`Player "${p.name}" has unknown source "${p.source_id}".`);
      }
    }
  }

  if (chart.scale <= 0) problems.push("Scale must be positive.");
  return problems;
}
