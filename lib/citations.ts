import type { Proposal } from "./schemas/proposal";

/**
 * Sources are written in square brackets right after the figure they support, e.g.
 * "JPY 11.7tn [IQVIA, 2025]". The screen shows them as numbered chips (detail on hover) and the
 * slides number them the same way, so long source names never crowd the text.
 */
export type Part = { text: string } | { cite: string };

const RE = /\[([^\[\]\n]{3,140})\]/g;
const NOT_A_SOURCE = new Set(["sic", "tbc", "tbd", "n/a"]);
const isSource = (s: string) => /[A-Za-z]/.test(s) && !NOT_A_SOURCE.has(s.trim().toLowerCase());
export const citeKey = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function splitCitations(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(RE)) {
    if (!isSource(m[1])) continue;
    if (m.index! > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ cite: m[1].trim() });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

export interface Registry {
  /** Unique sources in order of first appearance; number = index + 1. */
  sources: string[];
  number: (source: string) => number;
}

/** Numbers every cited source across the hypotheses, in reading order. */
export function citationRegistry(p: Pick<Proposal, "hypotheses">): Registry {
  const sources: string[] = [];
  const index = new Map<string, number>();
  const scan = (text: string) => {
    for (const part of splitCitations(text)) {
      if ("cite" in part && !index.has(citeKey(part.cite))) {
        index.set(citeKey(part.cite), sources.length + 1);
        sources.push(part.cite);
      }
    }
  };
  for (const q of p.hypotheses.questions) {
    scan(q.evidence);
    for (const e of q.estimates) for (const a of e.approaches) { scan(a.method); scan(a.inputs); }
  }
  return { sources, number: (s) => index.get(citeKey(s)) ?? 0 };
}

/** Text with each [source] replaced by its number, e.g. "JPY 11.7tn [1]", plus the sources it used. */
export function numberCitations(text: string, reg: Registry): { text: string; used: string[] } {
  const used: string[] = [];
  const out = splitCitations(text)
    .map((x) => {
      if ("text" in x) return x.text;
      const n = reg.number(x.cite);
      used.push(x.cite);
      return `[${n}]`;
    })
    .join("");
  return { text: out, used };
}
