import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProposal } from "./proposal-checks";
import { Proposal } from "./schemas/proposal";
import { sampleProposal } from "./fixtures/sample-proposal";
import { setIn } from "./edits";

test("sample proposal is valid and passes the checks", () => {
  assert.ok(Proposal.safeParse(sampleProposal).success);
  assert.deepEqual(checkProposal(sampleProposal), { ok: true, problems: [] });
});

test("flags mismatched call counts after an edit", () => {
  const p = setIn(sampleProposal, ["approach", "expert_calls_total"], 8);
  assert.match(checkProposal(p).problems.join(), /call counts don't match/);
});

test("flags fee arithmetic and missing SAMPLE mark", () => {
  let p = setIn(sampleProposal, ["team_fees", "fees", 0, "amount"], 5000);
  p = setIn(p, ["team_fees", "heading"], "Team & fees");
  p = setIn(p, ["team_fees", "so_what"], "Placeholder");
  const out = checkProposal(p).problems.join("\n");
  assert.match(out, /6 × 800 ≠ 5000/);
  assert.match(out, /not visibly marked SAMPLE/);
});

test("flags uncertain hypotheses missing from the gaps list", () => {
  const p = setIn(sampleProposal, ["gaps"], [sampleProposal.gaps[0]]);
  assert.match(checkProposal(p).problems.join(), /Q1 is Med confidence but isn't in the gaps list/);
});

test("flags links in who-could-answer", () => {
  const p = setIn(sampleProposal, ["gaps", 0, "who_could_answer"], "linkedin.com/in/someone");
  assert.match(checkProposal(p).problems.join(), /link or contact/);
});
