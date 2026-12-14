import type { Project } from "./data/projects";
import type { ChartSpec } from "./schemas/chart";

/** The chart a slide shows before anyone edits it, built from data with no model call. */
export function defaultChart(project: Project): ChartSpec | null {
  const ds = project.datasets.find((d) => d.id === "e2w_sales");
  if (!ds) return null;
  return {
    chart_type: "column",
    title: ds.title,
    unit: "thousand units",
    scale: 1000,
    categories: ds.points.map((p) => p.label),
    series: [{ name: "Units sold", dataset_id: ds.id, values: ds.points.map((p) => p.value ?? null) }],
    range_bands: ds.points
      .filter((p) => p.low !== undefined && p.high !== undefined)
      .map((p) => ({ category: p.label, dataset_id: ds.id, low: p.low!, high: p.high! })),
    highlight: { category: "2026 forecast", reason: "Forecast shown as a range" },
    source_ids: [...new Set(ds.points.map((p) => p.source_id))],
    rationale:
      "The slide argues the market is growing fast enough to act now. Three columns of E2W sales show that at a glance, and the 2026 forecast is shaded as a range because it's an estimate.",
    caveats: ["2026 is a forecast range, not reported sales."],
    unsupported_requests: [],
  };
}
