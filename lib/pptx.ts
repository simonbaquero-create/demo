import PptxGenJS from "pptxgenjs";
import type { Exhibit } from "./schemas/proposal";
import type { Slide, SlideTable } from "./slides";
import { DEFAULT_THEME, type DeckTheme } from "./template";

/**
 * Builds the proposal as an editable PowerPoint: native charts and tables (not pictures), the
 * firm's theme colours, fonts and slide size, sources in the footer. ES rules: axes from 0,
 * thousands separators, units in table headers, at most one message per slide.
 */
export async function buildPptx(slides: Slide[], theme: DeckTheme = DEFAULT_THEME): Promise<Buffer> {
  const pptx = new PptxGenJS();
  const W = theme.size.widthIn, H = theme.size.heightIn;
  pptx.defineLayout({ name: "FIRM", width: W, height: H });
  pptx.layout = "FIRM";
  pptx.title = slides[0]?.title ?? "Proposal";
  const M = 0.5; // margin
  const ink = theme.colors.dark, accent = theme.colors.accent[0] ?? "0061A6";
  const muted = "6B7680", line = "D9DCE0";
  const font = theme.fonts.body, head = theme.fonts.heading;
  const bodyTop = 1.6, bodyH = H - bodyTop - 0.75;

  type Border = PptxGenJS.BorderProps;
  const none: Border = { type: "none" };
  const under = (pt: number, color: string): [Border, Border, Border, Border] => [none, none, { type: "solid", pt, color }, none];
  const table = (s: PptxGenJS.Slide, t: SlideTable, x: number, y: number, w: number, h?: number) => {
    const header = t.columns.some((c) => c.trim());
    const rows: PptxGenJS.TableRow[] = [
      ...(header ? [t.columns.map((c) => ({ text: c, options: { bold: true, color: ink, fill: { color: "F2F4F6" }, border: under(0.75, ink) } }))] : []),
      ...t.rows.map((r) =>
        r.map((c) => ({
          text: c,
          options: { color: ink, align: /^[-+]?[\d.,]+%?$/.test(c.trim()) ? ("right" as const) : ("left" as const), border: under(0.5, line) },
        })),
      ),
    ];
    // Column widths follow content length (labels narrow, text wide), never below 0.7"
    const n = Math.max(t.columns.length, ...t.rows.map((r) => r.length));
    const len = Array.from({ length: n }, (_, c) => Math.max(t.columns[c]?.length ?? 0, ...t.rows.map((r) => Math.min((r[c] ?? "").length, 120))) + 4);
    const total = len.reduce((a, b) => a + b, 0);
    let colW = len.map((l) => Math.max(0.7, (l / total) * w));
    const scale = w / colW.reduce((a, b) => a + b, 0);
    colW = colW.map((c) => c * scale);
    s.addTable(rows, { x, y, w, h, colW, fontFace: font, fontSize: 11, valign: "top", autoPage: false, margin: 0.06 });
  };

  const bullets = (s: PptxGenJS.Slide, items: string[], x: number, y: number, w: number, h: number, size = 13) => {
    if (!items.length) return;
    s.addText(items.map((b) => ({ text: b, options: { bullet: { indent: 14 }, breakLine: true, paraSpaceAfter: 6 } })), { x, y, w, h, fontFace: font, fontSize: size, color: ink, valign: "top" });
  };

  const chart = (s: PptxGenJS.Slide, e: Exhibit, x: number, y: number, w: number, h: number) => {
    s.addText(`${e.title}${e.unit ? ` (${e.unit}${e.year ? `, ${e.year}` : ""})` : ""}`, { x, y, w, h: 0.35, fontFace: font, fontSize: 12, bold: true, color: ink });
    const cy = y + 0.4, ch = h - 0.45;
    const hasNull = e.series.some((sr) => sr.values.some((v) => v == null));
    if (e.kind === "table" || hasNull || !e.series.length) {
      const t: SlideTable =
        e.kind === "table"
          ? { columns: e.columns, rows: e.rows.map((r) => r.map((c) => c || "From experts")) }
          : { columns: ["", ...e.categories], rows: e.series.map((sr) => [sr.name, ...sr.values.map((v) => (v == null ? "From experts" : v.toLocaleString("en-US")))]) };
      table(s, t, x, cy, w);
      return;
    }
    const type = e.kind === "line" ? pptx.ChartType.line : pptx.ChartType.bar;
    s.addChart(
      type,
      e.series.map((sr) => ({ name: sr.name || e.title, labels: e.categories, values: sr.values as number[] })),
      {
        x, y: cy, w, h: ch,
        barDir: "col",
        barGrouping: e.kind === "stacked_bar" ? "stacked" : "clustered",
        chartColors: theme.colors.accent.slice(0, Math.max(1, e.series.length)),
        showValue: true,
        dataLabelFormatCode: "#,##0",
        dataLabelFontSize: 10,
        dataLabelColor: ink,
        valAxisMinVal: 0, // ES rule: quantities start at 0
        valAxisLabelFormatCode: "#,##0",
        valAxisHidden: true,
        valGridLine: { style: "none" },
        catAxisLabelFontSize: 10,
        catAxisLabelColor: muted,
        catAxisLabelFontFace: font,
        showLegend: e.series.length > 1,
        legendPos: "b",
        legendFontSize: 10,
        lineDataSymbol: "circle",
        lineSize: 2,
      },
    );
  };

  slides.forEach((sl, i) => {
    const s = pptx.addSlide();
    s.background = { color: theme.colors.light };

    if (sl.id === "title") {
      s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.18, h: H, fill: { color: accent }, line: { color: accent } });
      s.addText(sl.title, { x: M + 0.3, y: H * 0.3, w: W - 2 * M - 0.6, h: 1.8, fontFace: head, fontSize: 34, color: ink, valign: "bottom" });
      if (sl.subtitle) s.addText(sl.subtitle, { x: M + 0.3, y: H * 0.3 + 1.9, w: W - 2 * M - 0.6, h: 0.5, fontFace: font, fontSize: 14, color: muted });
      return;
    }

    if (sl.section) s.addText(sl.section, { x: M, y: 0.25, w: W - 2 * M - 1.2, h: 0.3, fontFace: font, fontSize: 10, color: accent, bold: true });
    if (sl.sample) s.addText("SAMPLE", { x: W - M - 1.2, y: 0.25, w: 1.2, h: 0.3, fontFace: font, fontSize: 10, bold: true, color: "B3261E", align: "right" });
    s.addText(sl.title, { x: M, y: 0.55, w: W - 2 * M, h: 0.7, fontFace: head, fontSize: 22, color: ink, valign: "top", fit: "shrink" });
    if (sl.subtitle) s.addText(sl.subtitle, { x: M, y: 1.2, w: W - 2 * M, h: 0.4, fontFace: font, fontSize: 12, color: muted, valign: "top", fit: "shrink" });
    s.addShape(pptx.ShapeType.line, { x: M, y: bodyTop - 0.05, w: W - 2 * M, h: 0, line: { color: line, width: 0.75 } });

    const fullW = W - 2 * M;
    if (sl.exhibit || sl.callout || sl.placeholder) {
      // Hypothesis slide: argument on the left, proof on the right
      const lw = fullW * 0.4, rx = M + lw + 0.3, rw = fullW - lw - 0.3;
      let ly = bodyTop + 0.1;
      if (sl.callout) {
        const fill = sl.callout.tone === "high" ? "DEEFE5" : sl.callout.tone === "med" ? "E3EEF8" : "FFF3D6";
        s.addShape(pptx.ShapeType.roundRect, { x: M, y: ly, w: lw, h: 1.0, fill: { color: fill }, line: { color: fill }, rectRadius: 0.08 });
        s.addText(
          [
            { text: sl.callout.label, options: { fontSize: 10, color: muted, breakLine: true } },
            { text: sl.callout.value, options: { fontSize: 20, bold: true, color: ink, breakLine: true } },
            { text: sl.callout.note ?? "", options: { fontSize: 10, color: muted } },
          ],
          { x: M + 0.15, y: ly + 0.05, w: lw - 0.3, h: 0.9, fontFace: font, valign: "middle" },
        );
        ly += 1.2;
      }
      bullets(s, sl.bullets ?? [], M, ly, lw, bodyTop + bodyH - ly, 12);
      if (sl.exhibit) chart(s, sl.exhibit, rx, bodyTop + 0.1, rw, bodyH - 0.1);
      else if (sl.placeholder) {
        s.addShape(pptx.ShapeType.rect, { x: rx, y: bodyTop + 0.1, w: rw, h: bodyH - 0.2, fill: { color: "FAFAF7" }, line: { color: "C9B79C", width: 1, dashType: "dash" } });
        s.addText(
          [
            { text: "Exhibit to come", options: { fontSize: 10, color: muted, breakLine: true } },
            { text: sl.placeholder.title, options: { fontSize: 16, bold: true, color: ink, breakLine: true } },
            { text: sl.placeholder.missing ? `Needs: ${sl.placeholder.missing}` : "", options: { fontSize: 11, color: muted } },
          ],
          { x: rx + 0.4, y: bodyTop + 0.4, w: rw - 0.8, h: bodyH - 0.8, fontFace: font, align: "center", valign: "middle" },
        );
      }
    } else if (sl.left && (sl.right || sl.table)) {
      // Two blocks side by side (our understanding | why us; workplan | approach; team | fees)
      const lw = sl.right ? fullW * 0.58 : fullW * 0.5, rx = M + lw + 0.35, rw = fullW - lw - 0.35;
      s.addText(sl.left.heading, { x: M, y: bodyTop + 0.05, w: lw, h: 0.3, fontFace: font, fontSize: 12, bold: true, color: ink });
      if (sl.left.table) table(s, sl.left.table, M, bodyTop + 0.4, lw);
      if (sl.left.bullets) bullets(s, sl.left.bullets, M, bodyTop + 0.4, lw, bodyH - 0.4);
      if (sl.right) {
        s.addShape(pptx.ShapeType.rect, { x: rx - 0.15, y: bodyTop + 0.05, w: rw + 0.15, h: bodyH - 0.1, fill: { color: "F7F8F9" }, line: { color: "F7F8F9" } });
        s.addText(sl.right.heading, { x: rx, y: bodyTop + 0.15, w: rw - 0.15, h: 0.3, fontFace: font, fontSize: 12, bold: true, color: ink });
        bullets(s, sl.right.bullets ?? [], rx, bodyTop + 0.5, rw - 0.15, bodyH - 0.6, 12);
      } else if (sl.table) {
        table(s, sl.table, rx, bodyTop + 0.4, rw);
        if (sl.bullets?.length) bullets(s, sl.bullets, rx, bodyTop + 0.4 + 0.35 * (sl.table.rows.length + 1) + 0.2, rw, 1.2, 10);
      }
    } else {
      let y = bodyTop + 0.1;
      if (sl.lead) {
        s.addText(sl.lead, { x: M, y, w: fullW, h: 0.8, fontFace: font, fontSize: 13, color: ink, valign: "top", fit: "shrink" });
        y += 0.9;
      }
      if (sl.table) {
        table(s, sl.table, M, y, fullW);
        y += 0.38 * (sl.table.rows.length + 1) + 0.2;
      }
      if (sl.bullets?.length) bullets(s, sl.bullets, M, y, fullW, bodyTop + bodyH - y, sl.id === "summary" ? 15 : 13);
    }

    const src = (sl.sources ?? []).filter(Boolean);
    if (src.length) s.addText(`Source: ${src.join("; ")}`, { x: M, y: H - 0.55, w: W - 2 * M - 0.8, h: 0.3, fontFace: font, fontSize: 8, color: muted, fit: "shrink" });
    s.addText(String(i + 1), { x: W - M - 0.6, y: H - 0.55, w: 0.6, h: 0.3, fontFace: font, fontSize: 8, color: muted, align: "right" });
  });

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
