import type { Exhibit } from "./schemas/proposal";

/**
 * Sanity checks for charts and tables, from the ES Toolkit's review points (es-deck
 * references/review-points.md §3–4) and chart-choice rules (visual-patterns.md).
 * Mechanical checks only; judgement calls stay with the skill (references/chart-rules.md).
 */

export type Severity = "fix" | "check";
export interface SanityIssue {
  severity: Severity; // fix = clearly wrong; check = likely wrong, look at it
  rule: string;
  message: string;
}

const YEARISH = /^(19|20)\d{2}([-–/]\d{2,4})?(\s?[A-Z]?|\s?(F|E|Q[1-4]|H[12]))?$/i;
const NUMERIC_CELL = /^[-+]?[\d.,]+\s*(%|x|×)?$/;
const UNIT_IN_CELL = /^[-+]?[\d.,]+\s*(%|usd|jpy|vnd|eur|\$|¥|€|m|bn|k|units?|pcs|people|million|billion)\b/i;

const isTimeAxis = (cats: string[]) => cats.length > 1 && cats.every((c) => YEARISH.test(c.trim()));
const num = (s: string) => Number(s.replace(/[,\s%×x]/g, ""));

export function checkExhibit(e: Exhibit): SanityIssue[] {
  const out: SanityIssue[] = [];
  const add = (severity: Severity, rule: string, message: string) => out.push({ severity, rule, message });
  const frame = /to confirm with experts|from experts|experts will fill/i.test(e.note);

  // Sourcing and definition (applies to all)
  if (!e.title.trim()) add("fix", "Title", "Give the exhibit a title that states its message.");
  else if (e.title.trim().split(/\s+/).length <= 3) add("check", "Message title", "Titles should state the message (e.g. “Food & packaging leads cobot demand”), not a topic.");
  if (!e.source.trim() && !frame) add("fix", "Source", "Add the source (publisher, document, URL).");
  if (e.source.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(e.accessed)) add("fix", "Access date", "Add the access date (YYYY-MM-DD).");
  if (e.kind !== "table" && !e.unit.trim()) add("fix", "Unit", "State the unit (e.g. “units”, “USD m”, “% of total”).");
  if (!e.year.trim()) add("check", "Period", "State the year or period the figures refer to.");

  if (e.kind === "table") {
    const cols = e.columns.length;
    if (!e.rows.length) add("fix", "Empty table", "The table has no rows.");
    e.rows.forEach((r, i) => {
      if (r.length !== cols) add("fix", "Columns", `Row ${i + 1} has ${r.length} cells for ${cols} columns.`);
    });
    for (let c = 0; c < cols; c++) {
      const cells = e.rows.map((r) => (r[c] ?? "").trim()).filter(Boolean);
      const numeric = cells.filter((x) => NUMERIC_CELL.test(x) || UNIT_IN_CELL.test(x));
      if (numeric.length && numeric.length >= cells.length / 2) {
        if (cells.some((x) => UNIT_IN_CELL.test(x) && !NUMERIC_CELL.test(x)) || cells.some((x) => /%$/.test(x)) !== cells.every((x) => /%$/.test(x))) {
          add("check", "Units in header", `Column “${e.columns[c] || c + 1}”: put the unit in the header and only numbers in the cells, with one unit per column.`);
        }
        if (cells.some((x) => /^\d{4,}(\.\d+)?$/.test(x.replace(/\s/g, "")) && !YEARISH.test(x))) {
          add("check", "Thousands separators", `Column “${e.columns[c] || c + 1}”: write 4+ digit numbers with separators (12,500).`);
        }
      }
    }
    const empty = e.rows.flat().filter((x) => !x.trim()).length;
    if (empty && !frame) add("check", "Empty cells", `${empty} empty cell${empty === 1 ? "" : "s"}: fill them, or say in the note that experts will.`);
    return out;
  }

  // Charts
  if (!e.categories.length || !e.series.length) {
    add("fix", "No data", "The chart has no categories or series.");
    return out;
  }
  e.series.forEach((s) => {
    if (s.values.length !== e.categories.length) add("fix", "Shape", `Series “${s.name}” has ${s.values.length} values for ${e.categories.length} categories.`);
  });
  if (e.series.length > 4) add("check", "Too many series", `${e.series.length} series: keep only those that support the message (4 at most).`);
  if (e.categories.length > 12) add("check", "Too many categories", `${e.categories.length} categories: group the small ones into “Other”.`);
  if (e.series.length > 1 && e.series.some((s) => !s.name.trim())) add("fix", "Legend", "Name every series so the legend reads.");

  const all = e.series.flatMap((s) => s.values).filter((v): v is number => v != null);
  const nulls = e.series.flatMap((s) => s.values).filter((v) => v == null).length;
  if (nulls && !frame && !/missing|n\/a|not available|to confirm/i.test(e.note)) add("check", "Missing values", `${nulls} missing value${nulls === 1 ? "" : "s"}: say in the note what's missing and who will fill it.`);
  if (all.some((v) => v < 0) && e.kind === "stacked_bar") add("fix", "Negative in stack", "Stacked bars can't show negative values; use a bar or a waterfall.");
  const pos = all.filter((v) => v > 0);
  if (pos.length >= 2 && Math.max(...pos) / Math.min(...pos) > 1000) add("check", "Mixed units", "Values differ by more than 1,000×: check that every series uses the same unit.");

  const time = isTimeAxis(e.categories);
  if (time) {
    const years = e.categories.map((c) => parseInt(c, 10));
    if (years.some((y, i) => i > 0 && y < years[i - 1])) add("fix", "Time order", "Put years in order, oldest on the left.");
  }
  if (e.kind === "line" && (!time || e.categories.length < 3)) add("check", "Chart type", time ? "A line needs 3+ periods; use a bar for two." : "Lines are for trends over time; use a bar to compare items.");
  if (e.kind === "bar" && !time && e.series.length === 1 && e.categories.length >= 3) {
    const v = e.series[0].values;
    const sorted = v.every((x, i) => i === 0 || x == null || v[i - 1] == null || (v[i - 1] as number) >= x);
    const otherLast = !e.categories.slice(0, -1).some((c) => /^other/i.test(c.trim()));
    if (!sorted && otherLast) add("check", "Ranking order", "For a ranking, sort bars largest first (keep “Other” last).");
  }
  if (e.kind === "stacked_bar" && e.series.slice(0, -1).some((s) => /^other/i.test(s.name.trim()))) add("check", "“Other” last", "Put “Other” as the last segment.");
  if (/%/.test(e.unit) && e.kind === "stacked_bar") {
    e.categories.forEach((c, i) => {
      const sum = e.series.reduce((t, s) => t + (s.values[i] ?? 0), 0);
      if (sum > 0 && Math.abs(sum - 100) > 1.5 && !e.series.some((s) => s.values[i] == null)) add("check", "Shares add to 100", `“${c}” sums to ${Math.round(sum * 10) / 10}%, not 100%.`);
    });
  }
  return out;
}

/** Number formatting for chart labels (ES: separators for 4+ digits, no trailing .0). */
export function fmtValue(v: number | null | undefined): string {
  if (v == null) return "";
  return v.toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 10 ? 1 : 0 });
}
