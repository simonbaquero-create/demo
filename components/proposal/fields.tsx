"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { citationRegistry, splitCitations } from "@/lib/citations";
import type { Path } from "@/lib/edits";

/** Editing context: the draft, a path-based setter, and which paths differ from Arches' draft. */
export interface EditorCtx {
  draft: unknown;
  update: (path: Path, value: unknown) => void;
  edited: Set<string>;
  locked: boolean;
}
export const Ed = createContext<EditorCtx | null>(null);
export const useEd = () => {
  const c = useContext(Ed);
  if (!c) throw new Error("Editor context missing");
  return c;
};

export function getIn(obj: unknown, path: Path): unknown {
  return path.reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string | number, unknown>)[k]), obj);
}

/** Same format as diffLeaves: a.b[0].c */
export function pathKey(path: Path): string {
  return path.reduce<string>((s, k) => (typeof k === "number" ? `${s}[${k}]` : s ? `${s}.${k}` : k), "");
}

/** True if this path or anything under it was edited (or the list itself was resized). */
function isEdited(edited: Set<string>, path: Path) {
  const key = pathKey(path);
  if (edited.has(key)) return true;
  for (const e of edited) if (e.startsWith(`${key}.`) || e.startsWith(`${key}[`)) return true;
  return false;
}

export function useEdited(path: Path) {
  return isEdited(useEd().edited, path);
}

/**
 * Grows a textarea to fit all of its text. Re-measures when the text changes, when the box's
 * width changes (table columns settle after layout, window resizes) and once web fonts load,
 * so long text is never clipped.
 */
export function useAutosize(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0";
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  useLayoutEffect(fit, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Refit on any resize (width changes, a closed <details> opening). Fitting sets the same height
    // on the next pass, so this settles immediately instead of looping.
    const ro = new ResizeObserver(() => {
      if (el.scrollHeight > el.clientHeight + 2 || el.clientHeight > el.scrollHeight + 4) fit();
    });
    ro.observe(el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Auto-growing text field that reads like text until you click into it. */
export function Text({ p, placeholder, className = "", single, autoFocus, onBlur }: { p: Path; placeholder?: string; className?: string; single?: boolean; autoFocus?: boolean; onBlur?: () => void }) {
  const { draft, update, edited, locked } = useEd();
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = String(getIn(draft, p) ?? "");
  useAutosize(ref, value);
  useEffect(() => {
    if (!autoFocus || !ref.current) return;
    ref.current.focus();
    ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length);
  }, [autoFocus]);
  return (
    <textarea
      ref={ref}
      onBlur={onBlur}
      rows={1}
      className={`ed ${className} ${isEdited(edited, p) ? "is-edited" : ""}`}
      value={value}
      placeholder={placeholder ?? "Add text"}
      disabled={locked}
      onKeyDown={single ? (e) => e.key === "Enter" && e.preventDefault() : undefined}
      onChange={(e) => update(p, single ? e.target.value.replace(/\n/g, " ") : e.target.value)}
    />
  );
}

/** A short read-only label whose explanation appears on hover or keyboard focus. */
export function Tip({ label, tip, className = "" }: { label: string; tip: string; className?: string }) {
  return (
    <span className={`tip ${className}`} data-tip={tip} tabIndex={0} aria-label={`${label}. ${tip}`}>
      {label}
    </span>
  );
}

/**
 * Text that cites sources as [Source, year]. Read view: each source is a small numbered chip with the
 * source on hover, so the sentence stays short. Click the text to edit the raw words.
 */
export function RichText({ p, placeholder, className = "" }: { p: Path; placeholder?: string; className?: string }) {
  const { draft, edited, locked } = useEd();
  const [editing, setEditing] = useState(false);
  const value = String(getIn(draft, p) ?? "");
  const parts = splitCitations(value);
  const hasCites = parts.some((x) => "cite" in x);
  if (editing || !hasCites) {
    return <Text p={p} placeholder={placeholder} className={className} autoFocus={editing} onBlur={() => setEditing(false)} />;
  }
  const reg = citationRegistry(draft as Parameters<typeof citationRegistry>[0]);
  return (
    <div
      className={`ed ed-rich ${className} ${isEdited(edited, p) ? "is-edited" : ""}`}
      role="textbox"
      aria-multiline="true"
      aria-readonly={locked}
      aria-label="Click to edit"
      tabIndex={0}
      onClick={() => { if (!locked) setEditing(true); }}
      onKeyDown={(e) => { if (!locked && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setEditing(true); } }}
    >
      {parts.map((x, i) =>
        "text" in x ? (
          <span key={i}>{x.text}</span>
        ) : (
          <sup key={i} className="cite tip" data-tip={x.cite} tabIndex={0} aria-label={`Source ${reg.number(x.cite)}: ${x.cite}`} onClick={(e) => e.stopPropagation()}>
            {reg.number(x.cite)}
          </sup>
        ),
      )}
    </div>
  );
}

export function Num({ p, onSet }: { p: Path; onSet?: (n: number) => void }) {
  const { draft, update, edited, locked } = useEd();
  const v = getIn(draft, p);
  return (
    <input
      type="number"
      className={`ed ed-num ${isEdited(edited, p) ? "is-edited" : ""}`}
      value={v == null ? "" : String(v)}
      disabled={locked}
      onChange={(e) => {
        const n = e.target.value === "" ? null : Number(e.target.value);
        if (onSet && n != null) onSet(n);
        else update(p, n);
      }}
    />
  );
}

export function Select({ p, options, labels, tip }: { p: Path; options: readonly string[]; labels?: Record<string, string>; tip?: string }) {
  const { draft, update, edited, locked } = useEd();
  const el = (
    <select
      className={`ed ed-select ${isEdited(edited, p) ? "is-edited" : ""}`}
      value={String(getIn(draft, p) ?? "")}
      disabled={locked}
      onChange={(e) => update(p, e.target.value)}
    >
      {options.map((o) => (
        <option key={o} value={o}>{labels?.[o] ?? o}</option>
      ))}
    </select>
  );
  return tip ? <span className="tip tip-wrap" data-tip={tip}>{el}</span> : el;
}

export function Check({ p, label }: { p: Path; label: string }) {
  const { draft, update, edited, locked } = useEd();
  return (
    <input
      type="checkbox"
      aria-label={label}
      className={isEdited(edited, p) ? "is-edited" : ""}
      checked={Boolean(getIn(draft, p))}
      disabled={locked}
      onChange={(e) => update(p, e.target.checked)}
    />
  );
}

/** A boolean shown as two plain words (e.g. "Calculated" / "Missing inputs"). */
export function YesNo({ p, yes, no, values }: { p: Path; yes: string; no: string; values?: [string, string] }) {
  const { draft, update, edited, locked } = useEd();
  const raw = getIn(draft, p);
  const v = values ? raw === values[0] : Boolean(raw);
  return (
    <select
      className={`ed ed-select yesno ${v ? "is-yes" : "is-no"} ${isEdited(edited, p) ? "is-edited" : ""}`}
      value={v ? "yes" : "no"}
      disabled={locked}
      onChange={(e) => update(p, values ? (e.target.value === "yes" ? values[0] : values[1]) : e.target.value === "yes")}
    >
      <option value="yes">{yes}</option>
      <option value="no">{no}</option>
    </select>
  );
}

/** A string[] edited as comma-separated text (e.g. Q1, Q2.1). */
export function Csv({ p }: { p: Path }) {
  const { draft, update, edited, locked } = useEd();
  const arr = (getIn(draft, p) as string[] | undefined) ?? [];
  return (
    <input
      className={`ed ${isEdited(edited, p) ? "is-edited" : ""}`}
      defaultValue={arr.join(", ")}
      key={arr.join(",")}
      disabled={locked}
      onBlur={(e) => update(p, e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
    />
  );
}

/** Editable list of strings. */
export function TextList({ p, addLabel = "Add item" }: { p: Path; addLabel?: string }) {
  const { draft, update, locked } = useEd();
  const arr = (getIn(draft, p) as string[] | undefined) ?? [];
  return (
    <div className="ed-list">
      {arr.map((_, i) => (
        <div key={i} className="ed-list-row">
          <span className="bullet">•</span>
          <Text p={[...p, i]} />
          {!locked && <RemoveBtn onClick={() => update(p, arr.filter((__, j) => j !== i))} />}
        </div>
      ))}
      {!locked && (
        <button className="add-btn" onClick={() => update(p, [...arr, ""])}>
          + {addLabel}
        </button>
      )}
    </div>
  );
}

export function RemoveBtn({ onClick, label = "Remove" }: { onClick: () => void; label?: string }) {
  return (
    <button className="remove-btn" aria-label={label} title={label} onClick={onClick}>
      ×
    </button>
  );
}

export type Col =
  | { key: string; label: string; kind: "text"; width?: string }
  | { key: string; label: string; kind: "rich"; width?: string }
  | { key: string; label: string; kind: "num"; width?: string }
  | { key: string; label: string; kind: "select"; options: readonly string[]; labels?: Record<string, string>; tip?: string; width?: string }
  | { key: string; label: string; kind: "bool"; width?: string }
  | { key: string; label: string; kind: "yesno"; yes: string; no: string; width?: string }
  | { key: string; label: string; kind: "csv"; width?: string };

/** Editable table over an array of objects: every cell, plus add and remove rows. */
export function RowTable({
  p,
  cols,
  blank,
  addLabel = "Add row",
  onCell,
}: {
  p: Path;
  cols: Col[];
  blank: Record<string, unknown>;
  addLabel?: string;
  onCell?: (row: number, key: string, value: unknown) => boolean; // return true if handled
}) {
  const { draft, update, locked } = useEd();
  const rows = (getIn(draft, p) as Record<string, unknown>[] | undefined) ?? [];
  return (
    <div className="ed-table-wrap">
      <table className="ed-table">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined}>
                {c.kind === "select" && c.tip ? <Tip label={c.label} tip={c.tip} /> : c.label}
              </th>
            ))}
            {!locked && <th className="col-x" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((_, i) => (
            <tr key={i}>
              {cols.map((c) => {
                const cp = [...p, i, c.key];
                return (
                  <td key={c.key}>
                    {c.kind === "text" && <Text p={cp} />}
                    {c.kind === "rich" && <RichText p={cp} />}
                    {c.kind === "num" && <Num p={cp} onSet={onCell ? (n) => onCell(i, c.key, n) || update(cp, n) : undefined} />}
                    {c.kind === "select" && <Select p={cp} options={c.options} labels={c.labels} tip={c.tip} />}
                    {c.kind === "bool" && <Check p={cp} label={c.label} />}
                    {c.kind === "yesno" && <YesNo p={cp} yes={c.yes} no={c.no} />}
                    {c.kind === "csv" && <Csv p={cp} />}
                  </td>
                );
              })}
              {!locked && (
                <td className="col-x">
                  <RemoveBtn onClick={() => update(p, rows.filter((__, j) => j !== i))} label="Remove row" />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!locked && (
        <button className="add-btn" onClick={() => update(p, [...rows, structuredClone(blank)])}>
          + {addLabel}
        </button>
      )}
    </div>
  );
}
