import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { proposalToSlides } from "./slides";
import { buildPptx } from "./pptx";
import { DEFAULT_THEME, parseTemplate } from "./template";
import { sampleProposal } from "./fixtures/sample-proposal";

test("slides follow the proposal story", () => {
  const ids = proposalToSlides(sampleProposal).map((s) => s.id);
  assert.deepEqual(ids, ["title", "summary", "background", "understanding", "q-Q1", "q-Q2", "validate", "scope", "team-fees"]);
  const q2 = proposalToSlides(sampleProposal).find((s) => s.id === "q-Q2")!;
  assert.equal(q2.placeholder?.title, "Integrators decide which brand wins"); // no chart yet → exhibit to come
});

test("the export is a real pptx, and a template's theme is read back from it", async () => {
  const buf = await buildPptx(proposalToSlides(sampleProposal), { ...DEFAULT_THEME, fonts: { heading: "Arial Black", body: "Verdana" } });
  assert.equal(buf.subarray(0, 2).toString(), "PK"); // zip container
  const theme = await parseTemplate(buf, "export.pptx");
  assert.ok(theme.colors.accent.length > 0);
  assert.ok(theme.size.widthIn > 13 && theme.size.widthIn < 13.5);
});

test("non-PowerPoint files are rejected", async () => {
  await assert.rejects(parseTemplate(Buffer.from(readFileSync(new URL("../package.json", import.meta.url))), "x.pptx"));
});
