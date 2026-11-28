import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SlideData } from "@/db/schema";
import { printHtml } from "./api";
import { SlideView, themeOf } from "./SlideView";

export async function exportPptx(title: string, slides: SlideData[], themeId: string) {
  const mod = await import("pptxgenjs");
  const PptxGenJS = (mod as unknown as { default: new () => import("pptxgenjs").default }).default;
  const t = themeOf(themeId);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9"; // 10 x 5.625 in
  pptx.title = title;
  const fg = t.text.replace("#", "");
  const ac = t.accent.replace("#", "");
  const ac2 = t.accent2.replace("#", "");
  for (const s of slides) {
    const sl = pptx.addSlide();
    sl.background = { color: t.solid };
    if (s.notes) sl.addNotes(s.notes);
    const heading = (y = 0.35, size = 30) => sl.addText(s.title, { x: 0.6, y, w: 8.8, h: 0.8, fontSize: size, bold: true, color: fg, fontFace: "Arial" });
    switch (s.layout) {
      case "title":
        sl.addText(s.title, { x: 0.6, y: 1.7, w: 8.8, h: 1.2, fontSize: 40, bold: true, align: "center", color: ac, fontFace: "Arial" });
        sl.addText(s.bullets.join("\n"), { x: 0.6, y: 3.1, w: 8.8, h: 1.2, fontSize: 20, align: "center", color: fg });
        if (s.image && !s.image.startsWith("data:")) sl.addText(s.image, { x: 4.2, y: 0.5, w: 1.6, h: 1.2, fontSize: 48, align: "center" });
        break;
      case "two-col":
        heading();
        sl.addText(s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.4, w: 4.2, h: 3.6, fontSize: 18, color: fg, valign: "top" });
        sl.addText((s.right ?? []).map((b) => ({ text: b, options: { bullet: true, breakLine: true } })), { x: 5.2, y: 1.4, w: 4.2, h: 3.6, fontSize: 18, color: fg, valign: "top" });
        break;
      case "chart": {
        heading();
        const c = s.chart ?? { kind: "bar", labels: [], values: [] };
        const type = c.kind === "pie" ? pptx.ChartType.pie : c.kind === "line" ? pptx.ChartType.line : pptx.ChartType.bar;
        sl.addChart(type, [{ name: s.title, labels: c.labels, values: c.values }], { x: 0.8, y: 1.3, w: 8.4, h: 3.9, showLegend: c.kind === "pie", legendColor: fg, catAxisLabelColor: fg, valAxisLabelColor: fg, showValue: true, dataLabelColor: fg, chartColors: [ac, ac2, "F59E0B", "34D399", "F472B6", "60A5FA"] });
        break;
      }
      case "mindmap": {
        heading(0.2, 26);
        const m = s.mind ?? { center: s.title, branches: [] };
        const cx = 5, cy = 3.2, n = Math.max(1, m.branches.length);
        m.branches.forEach((b, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const bx = cx + 2.8 * Math.cos(a), by = cy + 1.6 * Math.sin(a);
          sl.addShape(pptx.ShapeType.line, { x: Math.min(cx, bx), y: Math.min(cy, by), w: Math.abs(bx - cx) || 0.01, h: Math.abs(by - cy) || 0.01, flipH: bx < cx !== by < cy, line: { color: ac, width: 2 } });
          sl.addText(b.label, { shape: pptx.ShapeType.roundRect, x: bx - 0.8, y: by - 0.2, w: 1.6, h: 0.4, fontSize: 12, bold: true, color: "0B1030", fill: { color: ac }, align: "center" });
          b.children.slice(0, 3).forEach((ch, k) => sl.addText(ch, { x: bx + (Math.cos(a) >= 0 ? 0.85 : -2.35), y: by - 0.35 + k * 0.28, w: 1.5, h: 0.28, fontSize: 10, color: fg, align: Math.cos(a) >= 0 ? "left" : "right" }));
        });
        sl.addText(m.center, { shape: pptx.ShapeType.ellipse, x: cx - 1, y: cy - 0.4, w: 2, h: 0.8, fontSize: 14, bold: true, color: "0B1030", fill: { color: ac2 }, align: "center" });
        break;
      }
      case "quote":
        sl.addText(`“${s.title}”`, { x: 0.9, y: 1.4, w: 8.2, h: 2.2, fontSize: 30, bold: true, color: fg, italic: true });
        sl.addText("— " + (s.bullets[0] ?? ""), { x: 0.9, y: 3.8, w: 8.2, h: 0.6, fontSize: 18, color: ac });
        break;
      case "image":
        heading();
        if (s.image?.startsWith("data:")) sl.addImage({ data: s.image, x: 2.5, y: 1.3, w: 5, h: 3.5, sizing: { type: "contain", w: 5, h: 3.5 } });
        else if (s.image) sl.addText(s.image, { x: 3.5, y: 1.5, w: 3, h: 2.5, fontSize: 96, align: "center" });
        if (s.bullets[0]) sl.addText(s.bullets[0], { x: 0.8, y: 4.9, w: 8.4, h: 0.5, fontSize: 16, color: fg, align: "center" });
        break;
      default:
        heading();
        sl.addText(s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.4, w: s.image ? 6.6 : 8.8, h: 3.8, fontSize: 20, color: fg, valign: "top", paraSpaceAfter: 8 });
        if (s.image?.startsWith("data:")) sl.addImage({ data: s.image, x: 7.4, y: 1.6, w: 2.1, h: 2.1, sizing: { type: "contain", w: 2.1, h: 2.1 } });
        else if (s.image) sl.addText(s.image, { x: 7.4, y: 1.6, w: 2.1, h: 1.8, fontSize: 64, align: "center" });
    }
  }
  await pptx.writeFile({ fileName: `${title.replace(/[^\p{L}\p{N}\s-]/gu, "").trim() || "bai-giang"}.pptx` });
}

export function exportSlidesPdf(title: string, slides: SlideData[], themeId: string) {
  const t = themeOf(themeId);
  const pages = slides.map((s) => `<div class="pg">${renderToStaticMarkup(createElement(SlideView, { slide: s, theme: t }))}</div>`).join("");
  printHtml(title, pages, `@page{size:960px 540px;margin:0}body{margin:0}.pg{width:960px;height:540px;page-break-after:always;overflow:hidden}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}`);
}
