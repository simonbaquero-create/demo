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

test("flags uncertain hypotheses with no gap listed", () => {
  const p = setIn(sampleProposal, ["gaps"], [sampleProposal.gaps[0]]);
  assert.match(checkProposal(p).problems.join(), /Q2 is Low confidence but has no gap listed/);
});

test("flags links in who-could-answer", () => {
  const p = setIn(sampleProposal, ["gaps", 0, "who_could_answer"], "linkedin.com/in/someone");
  assert.match(checkProposal(p).problems.join(), /link or contact/);
});

test("synthesis rules: score vs confidence, triangulation, storyline, MECE count", () => {
  let p = setIn(sampleProposal, ["hypotheses", "questions", 0, "evidence_score"], 1);
  p = setIn(p, ["hypotheses", "questions", 0, "cannot_say"], "");
  p = setIn(p, ["hypotheses", "questions", 0, "estimates", 0, "approaches", 1], { name: "ratio", method: "x", inputs: "y", buildable: true, low: 1500, high: 2000 });
  p = setIn(p, ["hypotheses", "questions", 0, "estimates", 0, "independence"], "low");
  p = setIn(p, ["hypotheses", "questions", 0, "estimates", 0, "confidence"], "High");
  p = setIn(p, ["executive_summary"], ["One line"]);
  p = setIn(p, ["hypotheses", "questions"], [p.hypotheses.questions[0]]);
  const out = checkProposal(p).problems.join("\n");
  assert.match(out, /what we can't say yet" is empty/);
  assert.match(out, /diverge by more than 1\.5×/);
  assert.match(out, /aren't independent/);
  assert.match(out, /4–7 lines/);
  assert.match(out, /Use 2–5 key questions/);
});

test("flags hypotheses that label or hedge themselves, or cite sources in the headline", async () => {
  const { checkProposal } = await import("./proposal-checks");
  const { sampleProposal } = await import("./fixtures/sample-proposal");
  const p = structuredClone(sampleProposal);
  p.hypotheses.questions[0].hypothesis = "We expect about 20 assets, which is a hypothesis. Nxera is one [Nxera, 2025]. Another sentence. And a third.";
  const msgs = checkProposal(p).problems.filter((m) => m.startsWith("Q1's headline"));
  assert.equal(msgs.length, 3);
});

test("flags 'the client' anywhere the reader sees, and topic-label headings", () => {
  const p = structuredClone(sampleProposal);
  p.hypotheses.questions[0].cannot_say = "We cannot say what the client's budget is.";
  p.approach.to_confirm = ["Confirm the client's deadline"];
  p.background.heading = "Market overview";
  const msgs = checkProposal(p).problems;
  assert.ok(msgs.some((m) => m.includes("Says \"the client\"") && m.includes("cannot_say")));
  assert.ok(msgs.some((m) => m.includes("to_confirm")));
  assert.ok(msgs.some((m) => m.includes("reads like a topic label")));
});

test("flags a challenge written as a questionnaire, dilemmas without a resolving question, and unsupported numbers questions", () => {
  const p = structuredClone(sampleProposal);
  p.client_situation.complication = "When does your board need the recommendation?";
  p.client_situation.dilemmas[0].tested_in = ["Q9"];
  p.hypotheses.questions[0].issue_type = "numbers";
  p.hypotheses.questions[0].evidence = "Demand is growing.";
  p.hypotheses.questions[0].exhibits = [];
  p.hypotheses.questions[0].estimates = [];
  const msgs = checkProposal(p).problems;
  assert.ok(msgs.some((m) => m.includes("asks your reader questions")));
  assert.ok(msgs.some((m) => m.includes("Dilemma D1") && m.includes("resolve")));
  assert.ok(msgs.some((m) => m.includes("Q1 is a numbers question")));
});
