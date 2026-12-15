import { test } from "node:test";
import assert from "node:assert/strict";
import { citationRegistry, numberCitations, splitCitations } from "./citations";
import { sampleProposal } from "./fixtures/sample-proposal";

test("splits bracketed sources and ignores non-sources", () => {
  const parts = splitCitations("Sales JPY 11.7tn [IQVIA, 2025] grew [sic] 5% [1]");
  assert.deepEqual(parts.filter((p) => "cite" in p), [{ cite: "IQVIA, 2025" }]);
});

test("numbers sources in reading order and reuses numbers", () => {
  const p = structuredClone(sampleProposal);
  p.hypotheses.questions[0].evidence = "A [Trade press, 2025]. B [Government decree, 2025]. C [Trade press, 2025].";
  const reg = citationRegistry(p);
  assert.deepEqual(reg.sources.slice(0, 2), ["Trade press, 2025", "Government decree, 2025"]);
  const n = numberCitations(p.hypotheses.questions[0].evidence, reg);
  assert.equal(n.text, "A [1]. B [2]. C [1].");
});
