import type { Source } from "@/lib/data/projects";
import type { ChartSpec } from "@/lib/schemas/chart";

const fmt = (v: number, scale: number) =>
  (v / scale).toLocaleString("en-US", { maximumFractionDigits: v / scale < 10 ? 1 : 0 });

/** Renders a ChartSpec with plain SVG/HTML. Every chart lists its sources underneath. */
export function ChartView({ chart, sources }: { chart: ChartSpec; sources: Source[] }) {
  const used = sources.filter((s) => chart.source_ids.includes(s.id));
  return (
    <figure className="chart">
      <figcaption className="chart-title">
        {chart.title} <span className="chart-unit">({chart.unit})</span>
      </figcaption>
      {chart.chart_type === "value_chain" ? (
        <ValueChain chart={chart} sources={sources} />
      ) : chart.chart_type === "table" ? (
        <DataTable chart={chart} />
      ) : (
        <Bars chart={chart} />
      )}
      <ul className="chart-sources">
        {used.map((s) => (
          <li key={s.id} className={`src src-${s.kind}`} title={s.citation}>
            {s.label}
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Bars({ chart }: { chart: ChartSpec }) {
  const values = chart.categories.map((cat, i) => {
    const band = chart.range_bands?.find((b) => b.category === cat);
    const v = chart.series[0]?.values[i] ?? null;
    return { cat, v, band };
  });
  const max = Math.max(1, ...values.flatMap(({ v, band }) => [v ?? 0, band?.high ?? 0]));
  const horizontal = chart.chart_type === "bar";
  const W = 520, H = 200, pad = 28;
  const n = values.length || 1;
  const slot = horizontal ? (H - pad) / n : (W - pad) / n;
  const barW = slot * 0.5;

  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="chart-svg" role="img" aria-label={chart.title}>
      {values.map(({ cat, v, band }, i) => {
        const hl = chart.highlight?.category === cat;
        const top = band ? band.high : v ?? 0;
        const label = band ? `${fmt(band.low, chart.scale)}–${fmt(band.high, chart.scale)}` : v !== null ? fmt(v, chart.scale) : "n/a";
        if (horizontal) {
          const y = pad / 2 + i * slot + (slot - barW) / 2;
          const w = (top / max) * (W - 160);
          return (
            <g key={cat}>
              <text x={0} y={y + barW / 2 + 4} className="axis">{cat}</text>
              <rect x={110} y={y} width={w} height={barW} className={band ? "bar band" : hl ? "bar hl" : "bar"} />
              <text x={116 + w} y={y + barW / 2 + 4} className="val">{label}</text>
            </g>
          );
        }
        const x = pad / 2 + i * slot + (slot - barW) / 2;
        const h = (top / max) * (H - 40);
        return (
          <g key={cat}>
            <rect x={x} y={H - h} width={barW} height={h} className={band ? "bar band" : hl ? "bar hl" : "bar"} />
            <text x={x + barW / 2} y={H - h - 6} className="val" textAnchor="middle">{label}</text>
            <text x={x + barW / 2} y={H + 16} className="axis" textAnchor="middle">{cat}</text>
          </g>
        );
      })}
    </svg>
  );
}

function DataTable({ chart }: { chart: ChartSpec }) {
  return (
    <table className="chart-table">
      <thead>
        <tr><th />{chart.series.map((s) => <th key={s.name}>{s.name}</th>)}</tr>
      </thead>
      <tbody>
        {chart.categories.map((cat, i) => {
          const band = chart.range_bands?.find((b) => b.category === cat);
          return (
            <tr key={cat}>
              <td>{cat}</td>
              {chart.series.map((s) => {
                const v = s.values[i];
                return (
                  <td key={s.name}>
                    {band ? `${fmt(band.low, chart.scale)}–${fmt(band.high, chart.scale)}` : v !== null && v !== undefined ? fmt(v, chart.scale) : "—"}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ValueChain({ chart, sources }: { chart: ChartSpec; sources: Source[] }) {
  const kind = (id: string) => sources.find((s) => s.id === id)?.kind ?? "public";
  return (
    <div className="chain">
      {(chart.value_chain ?? []).map((st, i) => (
        <div key={st.step} className="chain-step">
          <div className="chain-name">{i + 1} · {st.step}</div>
          <div className="chain-summary">{st.summary}</div>
          <ul>
            {st.players.map((p) => (
              <li key={p.name} className={`dot dot-${kind(p.source_id)}`}>{p.name}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
