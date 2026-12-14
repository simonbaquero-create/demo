import { test } from "node:test";
import assert from "node:assert/strict";
import { checkExpertCalls } from "./expert-calls-checks";
import { setIn } from "./edits";
import { ExpertCallsPlan } from "./schemas/expert-calls";
import { sampleCandidates, sampleExpertCalls } from "./fixtures/sample-expert-calls";

const refs = new Set(Object.keys(sampleCandidates));

test("sample plan is valid and passes", () => {
  assert.ok(ExpertCallsPlan.safeParse(sampleExpertCalls).success);
  assert.deepEqual(checkExpertCalls(sampleExpertCalls, refs, 2), { ok: true, problems: [] });
});

test("flags invented refs, too few experts, missing gap plans and thin questions", () => {
  let p = setIn(sampleExpertCalls, ["experts", 0, "ref"], "S9-99");
  p = setIn(p, ["experts"], p.experts.slice(0, 3));
  p = setIn(p, ["gap_plans", 0, "questions"], ["Only one"]);
  const out = checkExpertCalls(p, refs, 3).problems.join("\n");
  assert.match(out, /S9-99 isn't from this run/);
  assert.match(out, /Propose 5–10 experts/);
  assert.match(out, /Gap 3 has no plan/);
  assert.match(out, /Gap 1: draft at least 2 questions/);
});
