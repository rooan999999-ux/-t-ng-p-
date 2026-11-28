"use client";
import { createContext, Fragment, useCallback, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { subjectOf } from "@/lib/subjects";

/* ───────── Toast ───────── */
type Toast = { id: number; msg: string; kind: "ok" | "err" | "info" };
const ToastCtx = createContext<(msg: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((msg: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-3), { id, msg, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print fixed bottom-20 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2 lg:bottom-6" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className="glass anim-in px-4 py-3 text-sm" style={{ borderColor: t.kind === "err" ? "#ef4444" : t.kind === "ok" ? "#22c55e" : undefined }}>
            {t.kind === "ok" ? "✅ " : t.kind === "err" ? "⚠️ " : "💬 "}
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ───────── Cơ bản ───────── */
export function Card({ title, icon, action, children, className = "", pad = true }: { title?: ReactNode; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`glass ${pad ? "p-4" : ""} ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            {icon}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, desc, icon, action }: { title: string; desc?: string; icon?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
          {icon && <span className="mr-2">{icon}</span>}
          <span className="text-grad">{title}</span>
        </h1>
        {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function Spinner({ label = "Đang tải…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 p-8 text-sm text-muted" role="status">
      <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      {label}
    </div>
  );
}

export function Empty({ icon = "🗂️", title, hint, action }: { icon?: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="glass-flat flex flex-col items-center gap-2 p-8 text-center">
      <div className="text-4xl">{icon}</div>
      <div className="font-semibold">{title}</div>
      {hint && <div className="max-w-md text-sm text-muted">{hint}</div>}
      {action}
    </div>
  );
}

export function ErrorBox({ msg }: { msg: string }) {
  return msg ? <div className="rounded-xl border border-bad/50 bg-bad/10 p-3 text-sm text-bad">⚠️ {msg}</div> : null;
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`glass anim-in max-h-[92vh] w-full overflow-y-auto p-5 ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`} style={{ background: "var(--panel-solid)" }}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button className="btn btn-sm" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; icon?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="no-print mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-soft p-1" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${value === t.id ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg" : "text-muted hover:text-ink"}`}>
          {t.icon && <span className="mr-1">{t.icon}</span>}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function SubjectChip({ id }: { id: string }) {
  const s = subjectOf(id);
  return (
    <span className="chip" style={{ background: s.color + "26", borderColor: s.color + "88" }}>
      {s.emoji} {s.name}
    </span>
  );
}

export function Progress({ value, color = "linear-gradient(90deg,#3b82f6,#8b5cf6)" }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  );
}

export function Avatar({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ width: size, height: size, background: `linear-gradient(135deg, ${color}, #22d3ee)`, fontSize: size * 0.4 }} aria-hidden>
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

/* ───────── Biểu đồ SVG ───────── */
export function Ring({ value, size = 130, stroke = 12, label, sub }: { value: number; size?: number; stroke?: number; label?: ReactNode; sub?: string }) {
  const id = useId().replace(/:/g, "");
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(100, Math.max(0, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#22c55e" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(130,140,255,.2)" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: "stroke-dashoffset .8s ease", filter: "drop-shadow(0 0 6px rgba(34,211,238,.6))" }} />
      </svg>
      <div className="absolute text-center leading-tight">
        <div className="font-extrabold" style={{ fontSize: size * 0.22 }}>
          {label ?? `${Math.round(v)}%`}
        </div>
        {sub && <div className="text-muted" style={{ fontSize: size * 0.09 }}>{sub}</div>}
      </div>
    </div>
  );
}

export function Bars({ data, height = 140, unit = "", highlight }: { data: { label: string; value: number; value2?: number; tip?: string }[]; height?: number; unit?: string; highlight?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value + (d.value2 ?? 0)));
  return (
    <div className="flex items-end justify-between gap-2" style={{ height: height + 22 }}>
      {data.map((d, i) => {
        const h1 = (d.value / max) * height;
        const h2 = ((d.value2 ?? 0) / max) * height;
        return (
          <div key={i} className="group relative flex flex-1 flex-col items-center justify-end" title={d.tip ?? `${d.label}: ${d.value + (d.value2 ?? 0)}${unit}`}>
            {highlight === i && <div className="absolute -top-6 whitespace-nowrap rounded-lg bg-ink px-2 py-0.5 text-[11px] font-bold text-bg">{d.value + (d.value2 ?? 0)}{unit}</div>}
            <div className="flex w-full max-w-[34px] flex-col justify-end overflow-hidden rounded-t-lg" style={{ height: Math.max(3, h1 + h2) }}>
              {h2 > 0 && <div style={{ height: h2, background: "linear-gradient(180deg,#a78bfa,#7c3aed)" }} />}
              <div className="flex-1" style={{ minHeight: h1, background: "linear-gradient(180deg,#60a5fa,#2563eb)" }} />
            </div>
            <div className="mt-1 text-[11px] text-muted">{d.label}</div>
          </div>
        );
      })}
    </div>
  );
}

export function LineChart({ labels, series, height = 160, max }: { labels: string[]; series: { name: string; color: string; points: (number | null)[] }[]; height?: number; max?: number }) {
  const W = 600;
  const pad = 24;
  const m = max ?? Math.max(1, ...series.flatMap((s) => s.points.map((p) => p ?? 0)));
  const x = (i: number) => pad + (labels.length <= 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (labels.length - 1));
  const y = (v: number) => height - pad - (v / m) * (height - 2 * pad);
  const path = (pts: (number | null)[]) => {
    const p = pts.map((v, i) => (v === null ? null : [x(i), y(v)] as const)).filter((v): v is readonly [number, number] => v !== null);
    if (!p.length) return "";
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 1; i < p.length; i++) {
      const cx = (p[i - 1][0] + p[i][0]) / 2;
      d += ` C${cx},${p[i - 1][1]} ${cx},${p[i][1]} ${p[i][0]},${p[i][1]}`;
    }
    return d;
  };
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label="Biểu đồ đường">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={pad} x2={W - pad} y1={y(m * t)} y2={y(m * t)} stroke="rgba(130,140,255,.18)" strokeDasharray="4 4" />
            <text x={2} y={y(m * t) + 4} fontSize="10" fill="currentColor" opacity=".5">{Math.round(m * t * 10) / 10}</text>
          </g>
        ))}
        {series.map((s) => (
          <g key={s.name}>
            <path d={path(s.points)} fill="none" stroke={s.color} strokeWidth="3" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 5px ${s.color})` }} />
            {s.points.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill={s.color} />))}
          </g>
        ))}
        {labels.map((l, i) => (
          (labels.length <= 12 || i % Math.ceil(labels.length / 10) === 0) && <text key={i} x={x(i)} y={height - 4} fontSize="10" textAnchor="middle" fill="currentColor" opacity=".6">{l}</text>
        ))}
      </svg>
      {series.length > 1 && (
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── Markdown nhẹ ───────── */
function inline(s: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) out.push(<strong key={key + i}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={key + i}>{t.slice(1, -1)}</code>);
    else if (t.startsWith("[")) {
      const mm = t.match(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/)!;
      out.push(<a key={key + i} href={mm[2]} target="_blank" rel="noopener noreferrer" className="text-neon underline">{mm[1]}</a>);
    } else out.push(<em key={key + i}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
    i++;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function Md({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;
  const flush = (k: number) => {
    if (list) {
      const L = list;
      blocks.push(L.ordered ? <ol key={"l" + k}>{L.items.map((it, j) => <li key={j}>{inline(it, `li${k}${j}`)}</li>)}</ol> : <ul key={"l" + k}>{L.items.map((it, j) => <li key={j}>{inline(it, `li${k}${j}`)}</li>)}</ul>);
      list = null;
    }
  };
  lines.forEach((ln, k) => {
    if (ln.trim().startsWith("```")) {
      if (code) {
        blocks.push(<pre key={"c" + k}><code>{code.join("\n")}</code></pre>);
        code = null;
      } else {
        flush(k);
        code = [];
      }
      return;
    }
    if (code) { code.push(ln); return; }
    const h = ln.match(/^(#{1,4})\s+(.*)$/);
    const ul = ln.match(/^\s*[-*•]\s+(.*)$/);
    const ol = ln.match(/^\s*\d+[.)]\s+(.*)$/);
    if (h) { flush(k); const lv = Math.min(h[1].length, 3); const Tag = (`h${lv}`) as "h1"; blocks.push(<Tag key={k}>{inline(h[2], "h" + k)}</Tag>); }
    else if (ul) { if (!list || list.ordered) { flush(k); list = { ordered: false, items: [] }; } list.items.push(ul[1]); }
    else if (ol) { if (!list || !list.ordered) { flush(k); list = { ordered: true, items: [] }; } list.items.push(ol[1]); }
    else if (ln.startsWith(">")) { flush(k); blocks.push(<blockquote key={k}>{inline(ln.replace(/^>\s?/, ""), "q" + k)}</blockquote>); }
    else if (ln.trim() === "") flush(k);
    else { flush(k); blocks.push(<p key={k}>{inline(ln, "p" + k)}</p>); }
  });
  flush(lines.length);
  if (code) blocks.push(<pre key="cend"><code>{(code as string[]).join("\n")}</code></pre>);
  return <div className="prose-lite text-sm">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}
