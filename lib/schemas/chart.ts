import { z } from "zod";

/**
 * What the chart agent must return. The UI renders charts only from this object,
 * and every number must trace back to a dataset point (checked in verify-chart.ts).
 */
export const ChartSpec = z.object({
  chart_type: z
    .enum(["bar", "column", "line", "table", "value_chain"])
    .describe("bar = horizontal bars, column = vertical bars"),
  title: z.string().describe("Chart heading shown on the slide"),
  unit: z.string().describe("Unit label after any scaling, e.g. 'thousand units' or 'GWh per year'"),
  scale: z
    .number()
    .describe("Divide raw dataset values by this to get displayed values, e.g. 1000 for thousands; 1 for none"),
  categories: z.array(z.string()).describe("X-axis (or row) labels, in display order"),
  series: z
    .array(
      z.object({
        name: z.string(),
        dataset_id: z.string(),
        values: z
          .array(z.number().nullable())
          .describe("Raw (unscaled) dataset values, one per category; null where the dataset has no single value"),
      }),
    )
    .describe("Empty for value_chain charts"),
  range_bands: z
    .array(
      z.object({
        category: z.string(),
        dataset_id: z.string(),
        low: z.number(),
        high: z.number(),
      }),
    )
    .optional()
    .describe("Ranges (e.g. forecasts) drawn as a band instead of a single value. Raw, unscaled."),
  highlight: z
    .object({ category: z.string(), reason: z.string() })
    .optional(),
  value_chain: z
    .array(
      z.object({
        step: z.string(),
        summary: z.string(),
        players: z.array(z.object({ name: z.string(), source_id: z.string() })),
      }),
    )
    .optional()
    .describe("Only for value_chain charts"),
  source_ids: z.array(z.string()).describe("Every source the chart uses"),
  rationale: z
    .string()
    .describe("Two or three sentences to the consultant: why this chart fits the slide's argument and key points"),
  caveats: z.array(z.string()).describe("Limits a reader should know, e.g. a figure is a forecast"),
  unsupported_requests: z
    .array(z.string())
    .describe("Parts of the request the project data cannot support; never invent data for these"),
});

export type ChartSpec = z.infer<typeof ChartSpec>;

export const chartJsonSchema = z.toJSONSchema(ChartSpec, { target: "draft-7" });

export const ChartRequest = z.object({
  projectId: z.string().min(1),
  slideId: z.string().min(1),
  request: z.string().min(3).max(1000),
});

export type ChartRequest = z.infer<typeof ChartRequest>;
