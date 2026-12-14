import { test } from "node:test";
import assert from "node:assert/strict";
import { applyIntakeRules } from "./intake-rules";
import { IntakeTurn, intakeJsonSchema } from "./schemas/intake";

const base: IntakeTurn = {
  project_title: "Vietnam EV two-wheeler battery market",
  slots: {
    decision: { value: null, status: "missing" },
    scope: { value: "Vietnam e-2W batteries", status: "confirmed" },
    focus: { value: null, status: "missing" },
    output: { value: "Research brief", status: "assumed" },
    timing: { value: null, status: "missing" },
    client_context: { value: null, status: "missing" },
  },
  reply: "You're looking at Vietnam's e-two-wheeler battery supply chain.",
  next_question: { slot: "focus", text: "Which parts of the chain should I focus on?", options: ["Cells", "Pack assembly", "All of it"] },
};

test("asks when required slots are missing and under the cap", () => {
  const r = applyIntakeRules(base, { questionsAsked: 0, forceStart: false });
  assert.equal(r.ready, false);
  assert.equal(r.next_question?.slot, "focus");
  assert.equal(r.questions_asked, 1);
});

test("starts at the question cap and marks gaps as assumptions", () => {
  const r = applyIntakeRules(base, { questionsAsked: 2, forceStart: false });
  assert.equal(r.ready, true);
  assert.equal(r.next_question, null);
  assert.equal(r.slots.focus.status, "assumed");
  assert.ok(r.slots.focus.value);
  assert.equal(r.slots.timing.status, "missing"); // nice-to-have stays visible as not given
});

test("'Start with what you have' skips the question", () => {
  const r = applyIntakeRules(base, { questionsAsked: 0, forceStart: true });
  assert.equal(r.ready, true);
  assert.equal(r.slots.decision.status, "assumed");
});

test("starts without asking when required slots are already known", () => {
  const known: IntakeTurn = {
    ...base,
    slots: { ...base.slots, decision: { value: "Investor entry", status: "confirmed" }, focus: { value: "Cells and packs", status: "confirmed" } },
  };
  const r = applyIntakeRules(known, { questionsAsked: 0, forceStart: false });
  assert.equal(r.ready, true);
  assert.equal(r.next_question, null);
});

test("intake schema is draft-07", () => {
  assert.equal(intakeJsonSchema.$schema, "http://json-schema.org/draft-07/schema#");
});
