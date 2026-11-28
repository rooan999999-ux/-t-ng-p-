"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { SlideData } from "@/db/schema";

export type Theme = { id: string; name: string; bg: string; text: string; accent: string; accent2: string; solid: string };
export const THEMES: Theme[] = [
  { id: "neon", name: "Neon", bg: "linear-gradient(135deg,#0b1030,#2a1466 60%,#0b3a7a)", text: "#ffffff", accent: "#22d3ee", accent2: "#a78bfa", solid: "0B1030" },
  { id: "clean", name: "Sáng sạch", bg: "linear-gradient(135deg,#ffffff,#eef3ff)", text: "#111936", accent: "#2563eb", accent2: "#7c3aed", solid: "FFFFFF" },
  { id: "sunset", name: "Hoàng hôn", bg: "linear-gradient(135deg,#3b0a45,#b8315a 60%,#f59e0b)", text: "#fff7ed", accent: "#fde68a", accent2: "#fb7185", solid: "3B0A45" },
  { id: "forest", name: "Rừng xanh", bg: "linear-gradient(135deg,#052e2b,#0f6b4f 70%,#65a30d)", text: "#ecfdf5", accent: "#bef264", accent2: "#5eead4", solid: "052E2B" },
];
export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

const W = 960;
const H = 540;

function Chart({ s, t }: { s: SlideData; t: Theme }) {
  const c = s.chart ?? { kind: "bar", labels: [], values: [] };
  const max = Math.max(1, ...c.values);
  const cols = [t.accent, t.accent2, "#f59e0b", "#34d399", "#f472b6", "#60a5fa", "#fb923c", "#a3e635"];
  const x0 = 70, y0 = 380, cw = 800, ch = 300;
  if (c.kind === "pie") {
    const total = c.values.reduce((a, b) => a + b, 0) || 1;
    let a0 = -Math.PI / 2;
    return (
      <svg width={W} height={380} viewBox={`0 0 ${W} 380`} style={{ display: "block" }}>
        {c.values.map((v, i) => {
          const a1 = a0 + (v / total) * Math.PI * 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M300,190 L${300 + 160 * Math.cos(a0)},${190 + 160 * Math.sin(a0)} A160,160 0 ${large} 1 ${300 + 160 * Math.cos(a1)},${190 + 160 * Math.sin(a1)} Z`;
          a0 = a1;
          return <path key={i} d={d} fill={cols[i % cols.length]} stroke={t.solid ? "#" + t.solid : "#000"} strokeWidth={2} />;
        })}
        {c.labels.map((l, i) => (
          <g key={i}>
            <rect x={540} y={60 + i * 34} width={20} height={20} rx={4} fill={cols[i % cols.length]} />
            <text x={570} y={76 + i * 34} fill={t.text} fontSize={22}>{l}: {c.values[i]} ({Math.round((c.values[i] / total) * 100)}%)</text>
          </g>
        ))}
      </svg>
    );
  }
  const n = Math.max(1, c.labels.length);
  const step = cw / n;
  const pts = c.values.map((v, i) => [x0 + step * i + step / 2, y0 - (v / max) * ch] as const);
  return (
    <svg width={W} height={420} viewBox={`0 0 ${W} 420`} style={{ display: "block" }}>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={x0} x2={x0 + cw} y1={y0 - ch * f} y2={y0 - ch * f} stroke={t.text} strokeOpacity={0.15} /><text x={x0 - 10} y={y0 - ch * f + 6} fill={t.text} fillOpacity={0.6} fontSize={16} textAnchor="end">{Math.round(max * f)}</text></g>)}
      {c.kind === "line" ? (
        <>
          <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={t.accent} strokeWidth={5} strokeLinejoin="round" />
          {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={8} fill={t.accent2} />)}
        </>
      ) : (
        c.values.map((v, i) => <rect key={i} x={x0 + step * i + step * 0.2} y={y0 - (v / max) * ch} width={step * 0.6} height={(v / max) * ch} rx={8} fill={cols[i % cols.length]} />)
      )}
      {c.values.map((v, i) => <text key={"v" + i} x={x0 + step * i + step / 2} y={y0 - (v / max) * ch - 12} fill={t.text} fontSize={20} fontWeight={700} textAnchor="middle">{v}</text>)}
      {c.labels.map((l, i) => <text key={"l" + i} x={x0 + step * i + step / 2} y={y0 + 30} fill={t.text} fontSize={20} textAnchor="middle">{l}</text>)}
    </svg>
  );
}

function Mind({ s, t }: { s: SlideData; t: Theme }) {
  const m = s.mind ?? { center: s.title, branches: [] };
  const n = Math.max(1, m.branches.length);
  const cx = 480, cy = 190, rx = 270, ry = 140;
  const cols = [t.accent, t.accent2, "#f59e0b", "#34d399", "#f472b6", "#60a5fa", "#fb923c", "#a3e635"];
  return (
    <svg width={W} height={400} viewBox={`0 0 ${W} 400`} style={{ display: "block" }}>
      {m.branches.map((b, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const bx = cx + rx * Math.cos(a), by = cy + ry * Math.sin(a);
        const col = cols[i % cols.length];
        return (
          <g key={i}>
            <path d={`M${cx},${cy} Q${(cx + bx) / 2},${(cy + by) / 2 - 20} ${bx},${by}`} stroke={col} strokeWidth={4} fill="none" />
            <rect x={bx - 70} y={by - 20} width={140} height={40} rx={20} fill={col} />
            <text x={bx} y={by + 6} fill="#0b1030" fontSize={17} fontWeight={700} textAnchor="middle">{b.label.slice(0, 16)}</text>
            {b.children.slice(0, 4).map((c, k) => {
              const ca = a + (k - (b.children.length - 1) / 2) * 0.28;
              const ex = bx + 95 * Math.cos(ca) * 1.25, ey = by + 55 * Math.sin(ca) * 1.35;
              return <g key={k}><line x1={bx} y1={by} x2={ex} y2={ey} stroke={col} strokeWidth={2} strokeOpacity={0.7} /><text x={ex} y={ey + 5} fill={t.text} fontSize={15} textAnchor={Math.cos(a) >= 0 ? "start" : "end"}>{c.slice(0, 22)}</text></g>;
            })}
          </g>
        );
      })}
      <ellipse cx={cx} cy={cy} rx={95} ry={42} fill={t.accent2} />
      <text x={cx} y={cy + 7} fill="#0b1030" fontSize={20} fontWeight={800} textAnchor="middle">{m.center.slice(0, 18)}</text>
    </svg>
  );
}

export function SlideView({ slide, theme, className = "" }: { slide: SlideData; theme: Theme; className?: string }) {
  const t = theme;
  const base: CSSProperties = { width: W, height: H, background: t.bg, color: t.text, position: "relative", overflow: "hidden", fontFamily: "Segoe UI, Arial, sans-serif", boxSizing: "border-box" };
  const titleSt: CSSProperties = { fontSize: 44, fontWeight: 800, margin: 0, lineHeight: 1.15 };
  const img = slide.image;
  const isData = Boolean(img && img.startsWith("data:"));
  const Img = ({ size }: { size: number }) => (img ? isData ? <img src={img} alt="" style={{ maxWidth: size, maxHeight: size * 0.8, borderRadius: 16, objectFit: "contain" }} /> : <div style={{ fontSize: size * 0.7, lineHeight: 1 }}>{img}</div> : null);
  const Bar = () => <div style={{ width: 90, height: 6, borderRadius: 3, background: `linear-gradient(90deg,${t.accent},${t.accent2})`, margin: "12px 0 24px" }} />;
  let body: ReactNode;
  switch (slide.layout) {
    case "title":
      body = (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center", padding: 60, gap: 18 }}>
          <Img size={150} />
          <h1 style={{ ...titleSt, fontSize: 62, background: `linear-gradient(90deg,${t.accent},${t.accent2})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{slide.title}</h1>
          {slide.bullets.map((b, i) => <p key={i} style={{ fontSize: 26, margin: 0, opacity: 0.85 }}>{b}</p>)}
        </div>
      );
      break;
    case "two-col":
      body = (
        <div style={{ padding: "48px 60px" }}>
          <h2 style={titleSt}>{slide.title}</h2><Bar />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, fontSize: 26 }}>
            {[slide.bullets, slide.right ?? []].map((col, k) => <ul key={k} style={{ margin: 0, paddingLeft: 28, lineHeight: 1.6, listStyle: "disc" }}>{col.map((b, i) => <li key={i} style={{ marginBottom: 8 }}>{b}</li>)}</ul>)}
          </div>
        </div>
      );
      break;
    case "chart":
      body = <div style={{ padding: "40px 60px" }}><h2 style={titleSt}>{slide.title}</h2><Bar /><Chart s={slide} t={t} /></div>;
      break;
    case "mindmap":
      body = <div style={{ padding: "36px 50px" }}><h2 style={{ ...titleSt, fontSize: 38 }}>{slide.title}</h2><Mind s={slide} t={t} /></div>;
      break;
    case "quote":
      body = (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 90px", gap: 20 }}>
          <div style={{ fontSize: 100, color: t.accent, lineHeight: 0.6 }}>“</div>
          <p style={{ fontSize: 44, fontWeight: 700, margin: 0, lineHeight: 1.3 }}>{slide.title}</p>
          <p style={{ fontSize: 24, opacity: 0.8, margin: 0 }}>— {slide.bullets[0] ?? ""}</p>
        </div>
      );
      break;
    case "image":
      body = (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 20, padding: 40 }}>
          <Img size={330} />
          <h2 style={{ ...titleSt, fontSize: 36, textAlign: "center" }}>{slide.title}</h2>
          {slide.bullets[0] && <p style={{ fontSize: 22, opacity: 0.85, margin: 0 }}>{slide.bullets[0]}</p>}
        </div>
      );
      break;
    default:
      body = (
        <div style={{ padding: "48px 60px", display: "flex", gap: 30 }}>
          <div style={{ flex: 1 }}>
            <h2 style={titleSt}>{slide.title}</h2><Bar />
            <ul style={{ margin: 0, paddingLeft: 30, fontSize: 28, lineHeight: 1.55, listStyle: "disc" }}>{slide.bullets.map((b, i) => <li key={i} style={{ marginBottom: 12 }}>{b}</li>)}</ul>
          </div>
          {img && <div style={{ width: 240, display: "flex", alignItems: "center", justifyContent: "center" }}><Img size={220} /></div>}
        </div>
      );
  }
  return (
    <div className={className} style={base}>
      <div style={{ position: "absolute", right: -80, top: -80, width: 260, height: 260, borderRadius: "50%", background: t.accent2, opacity: 0.12 }} />
      <div style={{ position: "absolute", left: -60, bottom: -90, width: 240, height: 240, borderRadius: "50%", background: t.accent, opacity: 0.1 }} />
      <div style={{ position: "relative", height: "100%" }}>{body}</div>
    </div>
  );
}

/** Co giãn khung 960×540 theo bề rộng phần tử cha. */
export function Scaled({ children, className = "", fit = false }: { children: ReactNode; className?: string; fit?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const calc = () => {
      const w = el.clientWidth;
      const hh = fit ? el.clientHeight : Infinity;
      setS(Math.min(w / W, hh / H));
    };
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  return (
    <div ref={ref} className={className} style={fit ? { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" } : { width: "100%", height: H * s, position: "relative", overflow: "hidden", borderRadius: 12 }}>
      <div style={fit ? { width: W * s, height: H * s, position: "relative" } : { position: "absolute", left: 0, top: 0 }}>
        <div style={{ width: W, height: H, transform: `scale(${s})`, transformOrigin: "top left" }}>{children}</div>
      </div>
    </div>
  );
}
