import { test } from "node:test";
import assert from "node:assert/strict";
import { describeEdits, diffLeaves, setIn } from "./edits";

test("setIn copies without mutating", () => {
  const a = { x: [{ y: 1 }] };
  const b = setIn(a, ["x", 0, "y"], 2);
  assert.equal(a.x[0].y, 1);
  assert.equal(b.x[0].y, 2);
});

test("diffLeaves lists leaf edits and resized lists", () => {
  const before = { s: { so_what: "a", rows: [1, 2] }, t: "x" };
  const after = { s: { so_what: "b", rows: [1, 2, 3] }, t: "x" };
  const d = diffLeaves(before, after);
  assert.deepEqual(d.map((e) => e.path), ["s.so_what", "s.rows"]);
  assert.match(describeEdits(d), /s\.so_what: a → b/);
});
