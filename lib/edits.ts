/** Small helpers for editing nested JSON by path and listing what changed. */

export type Path = (string | number)[];

export function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (!path.length) return value as T;
  const [head, ...rest] = path;
  const src = obj as Record<string | number, unknown>;
  const copy = (Array.isArray(obj) ? [...(obj as unknown[])] : { ...(obj as object) }) as Record<string | number, unknown>;
  copy[head] = setIn(src?.[head], rest, value);
  return copy as T;
}

export interface Edit {
  path: string;
  before: unknown;
  after: unknown;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Leaf-level differences between the model's draft and the user's edited version. */
export function diffLeaves(before: unknown, after: unknown, path = ""): Edit[] {
  if (Array.isArray(before) && Array.isArray(after)) {
    if (before.length !== after.length) return [{ path: path || "(root)", before: `${before.length} items`, after: `${after.length} items` }];
    return before.flatMap((b, i) => diffLeaves(b, after[i], `${path}[${i}]`));
  }
  if (isObj(before) && isObj(after) && !Array.isArray(before) && !Array.isArray(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((k) => diffLeaves(before[k], after[k], path ? `${path}.${k}` : k));
  }
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ path: path || "(root)", before, after }];
}

/** The consultant's edits to the draft. Their answers in the side chat are not edits of the document, so they are left out. */
export function userEdits(before: unknown, after: unknown): Edit[] {
  return diffLeaves(before, after).filter((e) => !e.path.startsWith("consultant_questions"));
}

export function describeEdits(edits: Edit[], max = 80): string {
  const short = (v: unknown) => {
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return s.length > 300 ? `${s.slice(0, 300)}…` : s;
  };
  const lines = edits.slice(0, max).map((e) => `- ${e.path}: ${short(e.before)} → ${short(e.after)}`);
  if (edits.length > max) lines.push(`- …and ${edits.length - max} more`);
  return lines.join("\n");
}
