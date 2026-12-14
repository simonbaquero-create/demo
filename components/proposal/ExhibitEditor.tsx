"use client";

import type { Path } from "@/lib/edits";
import type { Exhibit } from "@/lib/schemas/proposal";
import { getIn, Num, RemoveBtn, Select, Text, useEd } from "./fields";

const PALETTE = ["#0061a6", "#0b5560", "#b0670a", "#8fb8d8", "#7a8794", "#5c3d8f"];

/** Live chart preview from the exhibit's (editable) data. */
function ExhibitChart({ e }: { e: Exhibit }) {
  const W = 560, H = 220, L = 40, B = 28, T = 16;
  const n = e.categories.length;
  if (!n || !e.series.length) return <p className="muted small">Add categories and a series to see the chart.</p>;
  const vals = (s: Exhibit["series"][number]) => e.categories.map((_, i) => s.values[i] ?? 0);
  const stacks = e.categories.map((_, i) => e.series.reduce((t, s) => t + Math.max(0, s.values[i] ?? 0), 0));
  const max = Math.max(1, ...(e.kind === "stacked_bar" ? stacks : e.series.flatMap(vals)));
  const y = (v: number) => H - B - (v / max) * (H - B - T);
  const slot = (W - L) / n;
  const grouped = e.kind === "bar";
  const bw = grouped ? (slot * 0.7) / e.series.length : slot * 0.55;

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={e.title}>
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#d1d4db" />
        {e.categories.map((c, i) => (
          <text key={i} x={L + slot * i + slot / 2} y={H - 8} textAnchor="middle" className="axis">
            {c}
          </text>
        ))}
        {e.kind === "line" &&
          e.series.map((s, si) => (
            <g key={si}>
              <polyline
                className="line-draw"
                pathLength={1}
                fill="none"
                stroke={PALETTE[si % PALETTE.length]}
                strokeWidth={2}
                points={vals(s).map((v, i) => `${L + slot * i + slot / 2},${y(v)}`).join(" ")}
              />
              {vals(s).map((v, i) => (
                <text key={i} x={L + slot * i + slot / 2} y={y(v) - 6} textAnchor="middle" className="val val-in" style={{ animationDelay: `${400 + i * 80}ms` }}>
                  {s.values[i] ?? ""}
                </text>
              ))}
            </g>
          ))}
        {grouped &&
          e.series.map((s, si) =>
            vals(s).map((v, i) => {
              const x = L + slot * i + slot * 0.15 + bw * si;
              return (
                <g key={`${si}-${i}`}>
                  <rect className="bar-grow" x={x} width={bw - 2} style={{ y: y(v), height: H - B - y(v), animationDelay: `${(i * e.series.length + si) * 60}ms` }} fill={PALETTE[si % PALETTE.length]} />
                  <text x={x + (bw - 2) / 2} y={y(v) - 4} textAnchor="middle" className="val val-in" style={{ animationDelay: `${(i * e.series.length + si) * 60 + 300}ms` }}>
                    {s.values[i] ?? ""}
                  </text>
                </g>
              );
            }),
          )}
        {e.kind === "stacked_bar" &&
          e.categories.map((_, i) => {
            let acc = 0;
            const x = L + slot * i + (slot - bw) / 2;
            return (
              <g key={i}>
                {e.series.map((s, si) => {
                  const v = Math.max(0, s.values[i] ?? 0);
                  const top = y(acc + v), h = y(acc) - top;
                  acc += v;
                  return <rect key={si} className="bar-grow" x={x} width={bw} style={{ y: top, height: h, animationDelay: `${i * 70}ms` }} fill={PALETTE[si % PALETTE.length]} />;
                })}
                <text x={x + bw / 2} y={y(acc) - 4} textAnchor="middle" className="val">
                  {Math.round(acc * 10) / 10}
                </text>
              </g>
            );
          })}
      </svg>
      {e.series.length > 1 && (
        <ul className="legend">
          {e.series.map((s, si) => (
            <li key={si}>
              <span className="swatch" style={{ background: PALETTE[si % PALETTE.length] }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** One exhibit: chart or table preview plus its data and sourcing, all editable. */
export function ExhibitEditor({ p, onRemove }: { p: Path; onRemove: () => void }) {
  const { draft, update, locked } = useEd();
  const e = getIn(draft, p) as Exhibit;
  const isTable = e.kind === "table";

  const setCats = (cats: string[]) => update(p, { ...e, categories: cats });
  const addCategory = () =>
    update(p, { ...e, categories: [...e.categories, ""], series: e.series.map((s) => ({ ...s, values: [...s.values, null] })) });
  const removeCategory = (i: number) =>
    update(p, {
      ...e,
      categories: e.categories.filter((_, j) => j !== i),
      series: e.series.map((s) => ({ ...s, values: s.values.filter((_, j) => j !== i) })),
    });
  const addSeries = () => update(p, { ...e, series: [...e.series, { name: "", values: e.categories.map(() => null) }] });
  const addColumn = () => update(p, { ...e, columns: [...e.columns, ""], rows: e.rows.map((r) => [...r, ""]) });
  const removeColumn = (i: number) =>
    update(p, { ...e, columns: e.columns.filter((_, j) => j !== i), rows: e.rows.map((r) => r.filter((_, j) => j !== i)) });

  return (
    <div className="exhibit">
      <div className="exhibit-head">
        <Text p={[...p, "title"]} className="exhibit-title" single placeholder="Exhibit title" />
        <Select p={[...p, "kind"]} options={["bar", "stacked_bar", "line", "table"]} />
        {!locked && <RemoveBtn onClick={onRemove} label="Remove exhibit" />}
      </div>
      <div className="exhibit-meta">
        <label>
          Unit <Text p={[...p, "unit"]} single placeholder="e.g. USD million" />
        </label>
        <label>
          Year <Text p={[...p, "year"]} single placeholder="2025" />
        </label>
      </div>

      {!isTable && <ExhibitChart e={e} />}

      <details className="exhibit-data" open={isTable}>
        <summary>{isTable ? "Table" : "Chart data"}</summary>
        <div className="ed-table-wrap">
          {isTable ? (
            <table className="ed-table grid">
              <thead>
                <tr>
                  {e.columns.map((_, ci) => (
                    <th key={ci}>
                      <div className="cell-row">
                        <Text p={[...p, "columns", ci]} single placeholder="Column" />
                        {!locked && <RemoveBtn onClick={() => removeColumn(ci)} label="Remove column" />}
                      </div>
                    </th>
                  ))}
                  {!locked && (
                    <th className="col-x">
                      <button className="add-btn" onClick={addColumn} title="Add column">+</button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {e.rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((_, ci) => (
                      <td key={ci}>
                        <Text p={[...p, "rows", ri, ci]} />
                      </td>
                    ))}
                    {!locked && (
                      <td className="col-x">
                        <RemoveBtn onClick={() => update([...p, "rows"], e.rows.filter((__, j) => j !== ri))} label="Remove row" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="ed-table grid">
              <thead>
                <tr>
                  <th>Series</th>
                  {e.categories.map((_, ci) => (
                    <th key={ci}>
                      <div className="cell-row">
                        <Text p={[...p, "categories", ci]} single placeholder="Label" />
                        {!locked && <RemoveBtn onClick={() => removeCategory(ci)} label="Remove category" />}
                      </div>
                    </th>
                  ))}
                  {!locked && (
                    <th className="col-x">
                      <button className="add-btn" onClick={addCategory} title="Add category">+</button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {e.series.map((_, si) => (
                  <tr key={si}>
                    <td>
                      <Text p={[...p, "series", si, "name"]} single placeholder="Series name" />
                    </td>
                    {e.categories.map((__, ci) => (
                      <td key={ci}>
                        <Num p={[...p, "series", si, "values", ci]} />
                      </td>
                    ))}
                    {!locked && (
                      <td className="col-x">
                        <RemoveBtn onClick={() => update([...p, "series"], e.series.filter((___, j) => j !== si))} label="Remove series" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!locked && (
          <button
            className="add-btn"
            onClick={isTable ? () => update([...p, "rows"], [...e.rows, e.columns.map(() => "")]) : addSeries}
          >
            + {isTable ? "Add row" : "Add series"}
          </button>
        )}
        {!isTable && !e.categories.length && !locked && (
          <button className="add-btn" onClick={() => setCats([""])}>
            + Add category
          </button>
        )}
      </details>

      <div className="exhibit-source">
        <span>Source</span> <Text p={[...p, "source"]} placeholder="Publisher, document, URL" />
        <span>Accessed</span> <Text p={[...p, "accessed"]} single placeholder="YYYY-MM-DD" />
      </div>
      <Text p={[...p, "note"]} className="exhibit-note" placeholder="Caveats (optional)" />
    </div>
  );
}
