import { test } from "node:test";
import assert from "node:assert/strict";
import { gapPriority, sortGaps } from "./gap-priority";

test("high relevance with little online data ranks first", () => {
  const gaps = [
    { id: "a", relevance: "Low" as const, online_data: "none" as const },
    { id: "b", relevance: "High" as const, online_data: "some" as const },
    { id: "c", relevance: "High" as const, online_data: "none" as const },
    { id: "d", relevance: "Med" as const, online_data: "thin" as const },
  ];
  assert.deepEqual(sortGaps(gaps).map((g) => g.id), ["c", "d", "a", "b"]);
  assert.equal(gapPriority({ relevance: "High", online_data: "none" }), 9);
});
