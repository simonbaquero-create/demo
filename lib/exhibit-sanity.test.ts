import { test } from "node:test";
import assert from "node:assert/strict";
import { checkExhibit, fmtValue } from "./exhibit-sanity";
import type { Exhibit } from "./schemas/proposal";

const base: Exhibit = {
  kind: "bar", title: "Food & packaging leads cobot demand", unit: "units", year: "2024", source: "IFR World Robotics 2025", accessed: "2026-12-14",
  categories: ["Food & packaging", "Electronics", "Automotive"], series: [{ name: "Installs", values: [900, 600, 300] }], columns: [], rows: [], note: "",
};
const rules = (e: Exhibit) => checkExhibit(e).map((i) => i.rule);

test("a well-formed ranking chart passes", () => assert.deepEqual(checkExhibit(base), []));

test("ES chart rules: unit, source, ranking order, time order, series count, mixed units", () => {
  assert.ok(rules({ ...base, unit: "" }).includes("Unit"));
  assert.ok(rules({ ...base, source: "", accessed: "" }).includes("Source"));
  assert.ok(rules({ ...base, series: [{ name: "Installs", values: [300, 900, 600] }] }).includes("Ranking order"));
  assert.ok(rules({ ...base, categories: ["2023", "2021", "2022"], series: [{ name: "x", values: [1, 2, 3] }] }).includes("Time order"));
  assert.ok(rules({ ...base, series: Array.from({ length: 5 }, (_, i) => ({ name: `s${i}`, values: [1, 2, 3] })) }).includes("Too many series"));
  assert.ok(rules({ ...base, series: [{ name: "x", values: [0.5, 900000, 3] }] }).includes("Mixed units"));
  assert.ok(rules({ ...base, kind: "line" }).includes("Chart type"));
  assert.ok(rules({ ...base, title: "Market" }).includes("Message title"));
});

test("100% stacked shares must add up", () => {
  const e: Exhibit = { ...base, kind: "stacked_bar", unit: "% of installs", categories: ["2023", "2024"], series: [{ name: "Cobots", values: [10, 15] }, { name: "Other", values: [80, 85] }] };
  assert.ok(rules(e).includes("Shares add to 100"));
});

test("ES table rules: units in header, separators, empty cells (unless a frame)", () => {
  const t: Exhibit = { ...base, kind: "table", unit: "", columns: ["Player", "Revenue"], rows: [["A", "12500 USD"], ["B", "8,000 USD"], ["C", ""]] };
  const r = rules(t);
  assert.ok(r.includes("Units in header"));
  assert.ok(r.includes("Empty cells"));
  assert.ok(!rules({ ...t, note: "To confirm with experts: revenue" }).includes("Empty cells"));
  assert.ok(rules({ ...t, rows: [["A", "12500"], ["B", "8000"]] }).includes("Thousands separators"));
});

test("labels use separators and drop trailing .0", () => {
  assert.equal(fmtValue(12500), "12,500");
  assert.equal(fmtValue(3), "3");
  assert.equal(fmtValue(2.5), "2.5");
});
