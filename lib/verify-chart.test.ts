import { test } from "node:test";
import assert from "node:assert/strict";
import { getProject } from "./data/projects";
import { defaultChart } from "./default-chart";
import { ChartSpec, chartJsonSchema } from "./schemas/chart";
import { verifyChart } from "./verify-chart";

const project = getProject("vietnam-e2w")!;

test("default chart passes verification and the schema", () => {
  const chart = defaultChart(project)!;
  assert.equal(ChartSpec.safeParse(chart).success, true);
  assert.deepEqual(verifyChart(chart, project), []);
});

test("an invented figure is flagged", () => {
  const chart = defaultChart(project)!;
  const bad = { ...chart, series: [{ ...chart.series[0], values: [700_000, 1_050_000, null] }] };
  const problems = verifyChart(bad, project);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /1050000 is not in dataset/);
});

test("an unknown source or player is flagged", () => {
  const chart: ChartSpec = {
    ...defaultChart(project)!,
    chart_type: "value_chain",
    series: [],
    range_bands: [],
    source_ids: ["made_up"],
    value_chain: [{ step: "Cells", summary: "x", players: [{ name: "Acme Cells", source_id: "pub_electrek" }] }],
  };
  const problems = verifyChart(chart, project);
  assert.ok(problems.some((p) => p.includes('Unknown source "made_up"')));
  assert.ok(problems.some((p) => p.includes('"Acme Cells" is not in the project data')));
});

test("JSON schema is draft-07 for the Agent SDK", () => {
  assert.equal(chartJsonSchema.$schema, "http://json-schema.org/draft-07/schema#");
});
