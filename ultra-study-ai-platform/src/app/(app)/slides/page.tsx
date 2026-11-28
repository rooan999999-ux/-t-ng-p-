"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type ChangeEvent } from "react";
import { api, post, useLoad } from "@/components/api";
import { Scaled, SlideView, THEMES, themeOf } from "@/components/SlideView";
import { exportPptx, exportSlidesPdf } from "@/components/slideExport";
import { Card, Empty, Field, PageHead, Spinner, useToast } from "@/components/ui";
import type { SlideData } from "@/db/schema";

type DeckRow = { id: number; title: string; theme: string; count: number; first: string; updatedAt: string };
type Deck = { id: number; title: string; theme: string; slides: SlideData[] };
const LAYOUTS: [SlideData["layout"], string][] = [["title", "Tiêu đề"], ["bullets", "Gạch đầu dòng"], ["two-col", "Hai cột"], ["chart", "Biểu đồ"], ["mindmap", "Sơ đồ tư duy"], ["quote", "Trích dẫn"], ["image", "Hình ảnh"]];
const TRANS = ["fade", "slide", "zoom", "flip"] as const;
const EMOJIS = ["🎓", "📐", "⚛️", "🧪", "🧬", "📖", "🌍", "💡", "🚀", "📊", "🔬", "🧠", "🏆", "🌱", "⚡"];

function Inner() {
  const sp = useSearchParams();
  const toast = useToast();
  const list = useLoad<{ decks: DeckRow[] }>("/api/slides");
  const [deck, setDeck] = useState<Deck | null>(null);
  const [cur, setCur] = useState(0);
  const [gen, setGen] = useState({ topic: "", count: 8, theme: "neon", source: "" });
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [present, setPresent] = useState(false);
  const docId = sp.get("doc");

  useEffect(() => {
    if (!docId) return;
    api<{ document: { title: string; content: string } }>(`/api/library?id=${docId}`).then((r) => setGen((g) => ({ ...g, topic: g.topic || r.document.title, source: r.document.content.slice(0, 30000) }))).catch(() => {});
  }, [docId]);

  const open = useCallback(async (id: number) => {
    const r = await api<{ deck: Deck }>(`/api/slides?id=${id}`);
    setDeck(r.deck);
    setCur(0);
    setDirty(false);
  }, []);

  async function generate() {
    setBusy(true);
    try {
      const r = await post<{ id: number; engine: string }>("/api/slides", { action: "generate", ...gen });
      toast(r.engine === "ai" ? "AI đã viết xong bộ slide" : "Đã tạo slide (chế độ ngoại tuyến – thêm AI_API_KEY để AI viết nội dung đầy đủ)", "ok");
      await open(r.id);
      list.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
    setBusy(false);
  }
  async function uploadSource(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    try {
      const r = await api<{ text: string; name: string }>("/api/upload", { method: "POST", body: fd });
      setGen((g) => ({ ...g, source: r.text.slice(0, 30000), topic: g.topic || r.name.replace(/\.[^.]+$/, "") }));
      toast(`Đã đọc ${r.name}`, "ok");
    } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    e.target.value = "";
  }
  async function save() {
    if (!deck) return;
    await post("/api/slides", { action: "save", id: deck.id, title: deck.title, theme: deck.theme, slides: deck.slides });
    setDirty(false);
    toast("Đã lưu bộ slide", "ok");
    list.reload();
  }
  async function del(id: number) {
    if (!confirm("Xóa bộ slide này?")) return;
    await post("/api/slides", { action: "delete", id });
    if (deck?.id === id) setDeck(null);
    list.reload();
  }
  const upd = (p: Partial<SlideData>) => {
    if (!deck) return;
    setDeck({ ...deck, slides: deck.slides.map((s, i) => (i === cur ? { ...s, ...p } : s)) });
    setDirty(true);
  };
  const mut = (fn: (s: SlideData[]) => SlideData[], idx?: number) => {
    if (!deck) return;
    setDeck({ ...deck, slides: fn(deck.slides) });
    if (idx !== undefined) setCur(idx);
    setDirty(true);
  };
  function onImage(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 400_000) { toast("Ảnh tối đa 400KB", "err"); return; }
    const r = new FileReader();
    r.onload = () => upd({ image: String(r.result) });
    r.readAsDataURL(f);
  }

  useEffect(() => {
    if (!present || !deck) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") setCur((c) => Math.min(c + 1, deck.slides.length - 1));
      if (e.key === "ArrowLeft" || e.key === "PageUp") setCur((c) => Math.max(c - 1, 0));
      if (e.key === "Escape") setPresent(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [present, deck]);

  const s = deck?.slides[cur];
  const theme = themeOf(deck?.theme ?? "neon");

  if (!deck) {
    return (
      <div>
        <PageHead title="AI Tạo Slide" icon="🖥️" desc="AI viết nội dung, chọn bố cục, chèn sơ đồ tư duy & biểu đồ, xuất PowerPoint (PPTX) và PDF." />
        <div className="grid gap-4 lg:grid-cols-[400px_1fr]">
          <Card title="✨ Tạo bộ slide mới">
            <div className="space-y-3">
              <Field label="Chủ đề bài giảng"><input className="input" value={gen.topic} onChange={(e) => setGen({ ...gen, topic: e.target.value })} placeholder="VD: Dao động điều hòa" /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Số slide"><input className="input" type="number" min={4} max={20} value={gen.count} onChange={(e) => setGen({ ...gen, count: Number(e.target.value) })} /></Field>
                <Field label="Giao diện"><select className="select" value={gen.theme} onChange={(e) => setGen({ ...gen, theme: e.target.value })}>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
              </div>
              <Field label="Tài liệu nguồn (PDF/Word/PPTX) – tuỳ chọn" hint={gen.source ? `Đã nạp ${gen.source.length.toLocaleString()} ký tự` : "AI sẽ bám theo nội dung tài liệu"}><input type="file" accept=".pdf,.docx,.pptx,.txt" onChange={uploadSource} className="block text-sm" /></Field>
              <button className="btn btn-primary w-full !py-3" disabled={busy || !gen.topic} onClick={generate}>{busy ? "AI đang thiết kế…" : "🚀 Tạo slide"}</button>
            </div>
          </Card>
          <Card title="Bộ slide của bạn">
            {list.loading ? <Spinner /> : !list.data || list.data.decks.length === 0 ? <Empty icon="🖥️" title="Chưa có bộ slide nào" hint="Nhập chủ đề và để AI tạo bài giảng chuyên nghiệp cho bạn." /> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {list.data.decks.map((d) => (
                  <div key={d.id} className="glass-flat overflow-hidden">
                    <button className="block w-full text-left" onClick={() => open(d.id)}>
                      <div className="p-4 text-white" style={{ background: themeOf(d.theme).bg }}><b>{d.title}</b><div className="text-xs opacity-80">{d.count} slide</div></div>
                    </button>
                    <div className="flex justify-between p-2"><button className="btn btn-sm" onClick={() => open(d.id)}>✏️ Mở</button><button className="btn btn-danger btn-sm" onClick={() => del(d.id)}>🗑</button></div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn btn-sm" onClick={() => (dirty && !confirm("Chưa lưu thay đổi. Thoát?") ? null : setDeck(null))}>← Danh sách</button>
        <input className="input !w-64 !font-bold" value={deck.title} onChange={(e) => { setDeck({ ...deck, title: e.target.value }); setDirty(true); }} aria-label="Tên bộ slide" />
        <select className="select !w-36" value={deck.theme} onChange={(e) => { setDeck({ ...deck, theme: e.target.value }); setDirty(true); }}>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn" onClick={() => setPresent(true)}>▶ Trình chiếu</button>
          <button className="btn" onClick={() => exportSlidesPdf(deck.title, deck.slides, deck.theme)}>📄 Xuất PDF</button>
          <button className="btn" onClick={() => exportPptx(deck.title, deck.slides, deck.theme).catch((e) => toast(String(e), "err"))}>📥 Xuất PPTX</button>
          <button className="btn btn-primary" onClick={save}>💾 Lưu{dirty ? " •" : ""}</button>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[170px_1fr_340px]">
        <div className="glass flex max-h-[75vh] gap-2 overflow-auto p-2 xl:flex-col">
          {deck.slides.map((sl, i) => (
            <button key={i} onClick={() => setCur(i)} className={`relative w-40 shrink-0 overflow-hidden rounded-lg border-2 xl:w-full ${i === cur ? "border-brand" : "border-transparent"}`} aria-label={`Slide ${i + 1}`}>
              <Scaled><SlideView slide={sl} theme={theme} /></Scaled>
              <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[10px] text-white">{i + 1}</span>
            </button>
          ))}
          <button className="btn btn-sm shrink-0" onClick={() => mut((a) => [...a, { layout: "bullets", title: "Slide mới", bullets: ["Ý chính 1", "Ý chính 2"], transition: "fade" }], deck.slides.length)}>＋ Thêm slide</button>
        </div>
        <div>
          <div className="glass overflow-hidden p-2">{s && <div key={cur + s.layout} className={`tr-${s.transition ?? "fade"}`}><Scaled><SlideView slide={s} theme={theme} /></Scaled></div>}</div>
          {s?.notes && <p className="mt-2 rounded-xl bg-soft p-3 text-sm text-muted">🎤 {s.notes}</p>}
        </div>
        {s && (
          <Card title={`Chỉnh sửa slide ${cur + 1}`}>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                <button className="btn btn-sm" disabled={cur === 0} onClick={() => mut((a) => { const b = [...a]; [b[cur - 1], b[cur]] = [b[cur], b[cur - 1]]; return b; }, cur - 1)}>↑</button>
                <button className="btn btn-sm" disabled={cur === deck.slides.length - 1} onClick={() => mut((a) => { const b = [...a]; [b[cur + 1], b[cur]] = [b[cur], b[cur + 1]]; return b; }, cur + 1)}>↓</button>
                <button className="btn btn-sm" onClick={() => mut((a) => { const b = [...a]; b.splice(cur + 1, 0, structuredClone(a[cur])); return b; }, cur + 1)}>⧉ Nhân đôi</button>
                <button className="btn btn-danger btn-sm" disabled={deck.slides.length <= 1} onClick={() => mut((a) => a.filter((_, i) => i !== cur), Math.max(0, cur - 1))}>🗑 Xóa</button>
              </div>
              <Field label="Bố cục"><select className="select" value={s.layout} onChange={(e) => {
                const layout = e.target.value as SlideData["layout"];
                const p: Partial<SlideData> = { layout };
                if (layout === "chart" && !s.chart) p.chart = { kind: "bar", labels: ["A", "B", "C"], values: [30, 60, 45] };
                if (layout === "mindmap" && !s.mind) p.mind = { center: s.title, branches: [{ label: "Ý 1", children: ["Chi tiết"] }, { label: "Ý 2", children: ["Chi tiết"] }, { label: "Ý 3", children: ["Chi tiết"] }] };
                upd(p);
              }}>{LAYOUTS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Field>
              <Field label="Tiêu đề"><input className="input" value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
              {!["chart", "mindmap"].includes(s.layout) && <Field label={s.layout === "quote" ? "Tác giả" : "Nội dung (mỗi dòng một ý)"}><textarea className="textarea" value={s.bullets.join("\n")} onChange={(e) => upd({ bullets: e.target.value.split("\n") })} /></Field>}
              {s.layout === "two-col" && <Field label="Cột phải (mỗi dòng một ý)"><textarea className="textarea" value={(s.right ?? []).join("\n")} onChange={(e) => upd({ right: e.target.value.split("\n") })} /></Field>}
              {s.layout === "chart" && s.chart && (
                <div className="space-y-2">
                  <select className="select" value={s.chart.kind} onChange={(e) => upd({ chart: { ...s.chart!, kind: e.target.value as "bar" | "line" | "pie" } })}><option value="bar">Cột</option><option value="line">Đường</option><option value="pie">Tròn</option></select>
                  <Field label="Nhãn (cách nhau bởi dấu phẩy)"><input className="input" value={s.chart.labels.join(", ")} onChange={(e) => upd({ chart: { ...s.chart!, labels: e.target.value.split(",").map((x) => x.trim()) } })} /></Field>
                  <Field label="Giá trị (cách nhau bởi dấu phẩy)"><input className="input" value={s.chart.values.join(", ")} onChange={(e) => upd({ chart: { ...s.chart!, values: e.target.value.split(",").map((x) => Number(x) || 0) } })} /></Field>
                </div>
              )}
              {s.layout === "mindmap" && s.mind && (
                <div className="space-y-2">
                  <Field label="Chủ đề trung tâm"><input className="input" value={s.mind.center} onChange={(e) => upd({ mind: { ...s.mind!, center: e.target.value } })} /></Field>
                  <Field label="Nhánh (mỗi dòng: Nhánh: ý con 1, ý con 2)"><textarea className="textarea" value={s.mind.branches.map((b) => `${b.label}: ${b.children.join(", ")}`).join("\n")} onChange={(e) => upd({ mind: { ...s.mind!, branches: e.target.value.split("\n").filter(Boolean).map((l) => { const [a, ...r] = l.split(":"); return { label: a.trim(), children: r.join(":").split(",").map((x) => x.trim()).filter(Boolean) }; }) } })} /></Field>
                </div>
              )}
              <Field label="Hình minh họa (emoji hoặc tải ảnh ≤ 400KB)">
                <div className="flex flex-wrap gap-1">{EMOJIS.map((e) => <button key={e} className={`btn btn-sm ${s.image === e ? "!border-brand" : ""}`} onClick={() => upd({ image: e })}>{e}</button>)}<button className="btn btn-sm" onClick={() => upd({ image: undefined })}>✕</button></div>
                <input type="file" accept="image/*" onChange={onImage} className="mt-2 block text-xs" />
              </Field>
              <Field label="Hiệu ứng chuyển slide"><select className="select" value={s.transition ?? "fade"} onChange={(e) => upd({ transition: e.target.value as SlideData["transition"] })}>{TRANS.map((t) => <option key={t} value={t}>{{ fade: "Mờ dần", slide: "Trượt", zoom: "Phóng to", flip: "Lật 3D" }[t]}</option>)}</select></Field>
              <Field label="Ghi chú thuyết trình"><textarea className="textarea !min-h-[70px]" value={s.notes ?? ""} onChange={(e) => upd({ notes: e.target.value })} /></Field>
            </div>
          </Card>
        )}
      </div>

      {present && s && (
        <div className="fixed inset-0 z-[96] flex flex-col bg-black" onClick={() => setCur((c) => Math.min(c + 1, deck.slides.length - 1))}>
          <div className="flex-1 p-2"><div key={cur} className={`h-full tr-${s.transition ?? "fade"}`}><Scaled fit><SlideView slide={s} theme={theme} /></Scaled></div></div>
          <div className="flex items-center justify-between p-3 text-sm text-white/70" onClick={(e) => e.stopPropagation()}>
            <span>{cur + 1} / {deck.slides.length} • ← → để chuyển, Esc để thoát</span>
            <div className="flex gap-2"><button className="btn btn-sm" onClick={() => setCur(Math.max(0, cur - 1))}>←</button><button className="btn btn-sm" onClick={() => setCur(Math.min(deck.slides.length - 1, cur + 1))}>→</button><button className="btn btn-sm" onClick={() => setPresent(false)}>✕ Thoát</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SlidesPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
