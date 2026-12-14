/**
 * Gap priority: how much the client's decision depends on a gap × how little public data covers it.
 * The top gaps are where expert insights add the most (high relevance, little online).
 */
export type Relevance = "High" | "Med" | "Low";
export type OnlineData = "none" | "thin" | "some";

const REL: Record<Relevance, number> = { High: 3, Med: 2, Low: 1 };
const SCARCITY: Record<OnlineData, number> = { none: 3, thin: 2, some: 1 };

export function gapPriority(g: { relevance: Relevance; online_data: OnlineData }): number {
  return REL[g.relevance] * SCARCITY[g.online_data];
}

/** Highest priority first; ties keep their original order. */
export function sortGaps<T extends { relevance: Relevance; online_data: OnlineData }>(gaps: T[]): T[] {
  return gaps.map((g, i) => ({ g, i })).sort((a, b) => gapPriority(b.g) - gapPriority(a.g) || a.i - b.i).map((x) => x.g);
}

export const PRIORITY_LABEL = (n: number) => (n >= 6 ? "Top priority" : n >= 3 ? "Medium" : "Low");
