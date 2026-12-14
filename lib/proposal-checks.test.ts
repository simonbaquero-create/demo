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

test("flags links or contact details in the expert sample", () => {
  const p = setIn(sampleProposal, ["expert_sample", "segments", 0, "profiles"], [
    { n: 1, title: "Director", company: "linkedin.com/in/someone", country: "VN", tenure: "5y", relevance: "Q1" },
  ]);
  assert.match(checkProposal(p).problems.join(), /link or contact/);
});
