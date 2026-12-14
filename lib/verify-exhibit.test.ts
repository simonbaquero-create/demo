import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyExhibit } from "./verify-exhibit";
import { sampleProposal } from "./fixtures/sample-proposal";

const base = sampleProposal.hypotheses.questions[0].exhibits[0];

test("a redraw that reuses the proposal's figures passes", () => {
  const next = { ...base, kind: "line" as const, title: "Installations keep rising" };
  assert.deepEqual(verifyExhibit(next, sampleProposal), { problems: [], newFigures: [] });
});

test("new figures need a source and access date", () => {
  const next = { ...base, series: [{ name: "Cobots", values: [400, 520, 610] }], source: "", accessed: "" };
  const r = verifyExhibit(next, sampleProposal);
  assert.deepEqual(r.newFigures, [400, 520, 610]);
  assert.match(r.problems.join(), /no source and access date/);
  const sourced = verifyExhibit({ ...next, source: "Some report, https://example.org", accessed: "2026-12-14" }, sampleProposal);
  assert.deepEqual(sourced.problems, []);
});

test("a structure-only frame (no values yet) is allowed", () => {
  const frame = { ...base, categories: ["Food", "Footwear"], series: [{ name: "Cobot share", values: [null, null] }] };
  assert.deepEqual(verifyExhibit(frame, sampleProposal).problems, []);
});
