import { test } from "node:test";
import assert from "node:assert/strict";
import { applyIntakeRules } from "./intake-rules";
import { IntakeTurn, intakeJsonSchema, MAX_QUESTIONS } from "./schemas/intake";

const brief: IntakeTurn["brief"] = {
  request_verbatim: "I'm looking into the Vietnam EV two-wheeler battery market.",
  client_and_department: "Unconfirmed",
  background: "Unconfirmed",
  decision_to_make: "Unconfirmed",
  what_they_want_to_know: ["Key players at each step of the supply chain"],
  scope: "Vietnam, e-two-wheeler batteries",
  intent_and_context: "Unconfirmed",
  unconfirmed: ["Decision", "Background", "Client and department"],
  other_notes: [],
};

const turn: IntakeTurn = {
  language: "en",
  project_title: "Vietnam EV two-wheeler battery market",
  items: {
    decision: { value: null, status: "unconfirmed" },
    background: { value: null, status: "unconfirmed" },
    want_to_know: { value: "Key players at each step", status: "stated" },
    scope: { value: "Vietnam e-2W batteries", status: "stated" },
    client_department: { value: null, status: "unconfirmed" },
  },
  reply: "You want to see who plays at each step of the chain.",
  next_question: { item: "decision", text: "What decision will this feed?", options: ["Market entry", "Investment", "Partner choice"] },
  summary: "You're looking at Vietnam's e-two-wheeler battery chain and its key players.",
  confirmation: null,
  brief,
};

test("asks one question while under the cap", () => {
  const r = applyIntakeRules(turn, { stage: "asking", questionsAsked: 0, forceSummary: false });
  assert.equal(r.stage, "asking");
  assert.equal(r.next_question?.item, "decision");
  assert.equal(r.questions_asked, 1);
  assert.equal(r.brief, null);
});

test("moves to confirmation at the 5-question ceiling", () => {
  const r = applyIntakeRules(turn, { stage: "asking", questionsAsked: MAX_QUESTIONS, forceSummary: false });
  assert.equal(r.stage, "confirming");
  assert.equal(r.next_question, null);
  assert.equal(r.summary, turn.summary);
  assert.equal(r.questions_asked, MAX_QUESTIONS); // confirmation doesn't count
});

test("stops early when the model has no more questions", () => {
  const r = applyIntakeRules({ ...turn, next_question: null }, { stage: "asking", questionsAsked: 1, forceSummary: false });
  assert.equal(r.stage, "confirming");
});

test("'That's all I have' goes straight to confirmation", () => {
  const r = applyIntakeRules(turn, { stage: "asking", questionsAsked: 0, forceSummary: true });
  assert.equal(r.stage, "confirming");
});

test("after confirmation, hands off the brief and never asks again", () => {
  const r = applyIntakeRules({ ...turn, confirmation: "with_corrections" }, { stage: "confirming", questionsAsked: 2, forceSummary: false });
  assert.equal(r.stage, "done");
  assert.equal(r.next_question, null);
  assert.equal(r.brief?.confirmed_by_client, "with corrections");
  assert.deepEqual(r.brief?.unconfirmed, brief.unconfirmed); // gaps stay visible, never guessed
});

test("intake schema is draft-07", () => {
  assert.equal(intakeJsonSchema.$schema, "http://json-schema.org/draft-07/schema#");
});
