"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, post, useLoad } from "@/components/api";
import { Scaled, SlideView, THEMES } from "@/components/SlideView";
import { useTimer } from "@/components/Timer";
import { Card, Empty, Field, Md, Modal, Progress, Spinner, SubjectChip, Tabs, useToast } from "@/components/ui";
import type { SlideData } from "@/db/schema";
import { evalExpr, fmtNum } from "@/lib/localAi";
import { SUBJECTS } from "@/lib/subjects";
import type { Q } from "@/lib/exam";

type TabId = "flash" | "notes" | "dict" | "calc" | "ocr" | "mind" | "qgen" | "badges" | "challenges" | "focus";
const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "flash", label: "Flashcard AI", icon: "🃏" }, { id: "notes", label: "Sổ tay", icon: "📒" }, { id: "dict", label: "Từ điển", icon: "📖" },
  { id: "calc", label: "Máy tính & Giải toán", icon: "🧮" }, { id: "ocr", label: "Nhận diện chữ", icon: "🔤" }, { id: "mind", label: "Sơ đồ tư duy", icon: "🧠" },
  { id: "qgen", label: "Tạo câu hỏi", icon: "❓" }, { id: "badges", label: "Huy hiệu", icon: "🏅" }, { id: "challenges", label: "Thử thách tuần", icon: "⚔️" }, { id: "focus", label: "Tập trung", icon: "🎯" },
];

function Inner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<TabId>((sp.get("tab") as TabId) || "flash");
  return (
    <div>
      <div className="mb-5"><h1 className="text-2xl font-extrabold md:text-3xl"><span className="mr-2">🧰</span><span className="text-grad">Công cụ học tập & Thành tích</span></h1><p className="mt-1 text-sm text-muted">Flashcard lặp lại ngắt quãng, sổ tay, từ điển, máy tính khoa học, OCR, sơ đồ tư duy, tạo câu hỏi, huy hiệu và thử thách.</p></div>
      <Tabs<TabId> tabs={TABS} value={tab} onChange={setTab} />
      {tab === "flash" && <Flash docId={sp.get("doc")} />}
      {tab === "notes" && <Notes />}
      {tab === "dict" && <Dict />}
      {tab === "calc" && <Calc />}
      {tab === "ocr" && <Ocr />}
      {tab === "mind" && <Mind />}
      {tab === "qgen" && <QGen />}
      {tab === "badges" && <Badges />}
      {tab === "challenges" && <Challenges />}
      {tab === "focus" && <Focus />}
    </div>
  );
}

/* ───────── Flashcard ───────── */
type Deck = { id: number; title: string; subject: string; total: number; due: number };
type Card_ = { id: number; front: string; back: string; reps: number; intervalDays: number };
function Flash({ docId }: { docId: string | null }) {
  const toast = useToast();
  const decks = useLoad<{ decks: Deck[] }>("/api/tools?what=decks");
  const [open, setOpen] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Card_[]>([]);
  const [mode, setMode] = useState<"study" | "manage">("study");
  const [flip, setFlip] = useState(false);
  const [idx, setIdx] = useState(0);
  const [nd, setNd] = useState("");
  const [add, setAdd] = useState({ front: "", back: "" });
  const [gen, setGen] = useState({ text: "", count: 12 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!docId) return;
    api<{ document: { content: string } }>(`/api/library?id=${docId}`).then((r) => setGen((g) => ({ ...g, text: r.document.content.slice(0, 30000) }))).catch(() => {});
  }, [docId]);

  const load = useCallback(async (d: Deck, m: "study" | "manage") => {
    const r = await api<{ cards: Card_[] }>(`/api/tools?what=cards&deckId=${d.id}${m === "study" ? "&due=1" : ""}`);
    setCards(r.cards);
    setIdx(0);
    setFlip(false);
  }, []);
  function openDeck(d: Deck, m: "study" | "manage" = "study") { setOpen(d); setMode(m); load(d, m); }
  async function createDeck() {
    if (!nd.trim()) return;
    const r = await post<{ id: number }>("/api/tools", { action: "createDeck", title: nd });
    setNd("");
    decks.reload();
    toast("Đã tạo bộ thẻ", "ok");
    openDeck({ id: r.id, title: nd, subject: "khac", total: 0, due: 0 }, "manage");
  }
  async function rate(q: number) {
    const c = cards[idx];
    await post("/api/tools", { action: "review", id: c.id, quality: q });
    setFlip(false);
    if (idx + 1 >= cards.length) { toast("🎉 Hoàn thành lượt ôn hôm nay!", "ok"); decks.reload(); if (open) load(open, "study"); } else setIdx(idx + 1);
  }
  async function addCard() {
    if (!open) return;
    await post("/api/tools", { action: "addCards", deckId: open.id, cards: [add] });
    setAdd({ front: "", back: "" });
    load(open, mode);
    decks.reload();
  }
  async function generate() {
    if (!open) return;
    setBusy(true);
    try {
      const r = await post<{ cards: { front: string; back: string }[]; engine: string }>("/api/tools", { action: "genCards", text: gen.text, count: gen.count });
      if (!r.cards.length) { toast("Không tạo được thẻ từ nội dung này", "err"); setBusy(false); return; }
      await post("/api/tools", { action: "addCards", deckId: open.id, cards: r.cards });
      toast(`Đã tạo ${r.cards.length} thẻ ${r.engine === "ai" ? "bằng AI" : "(ngoại tuyến)"}`, "ok");
      load(open, mode);
      decks.reload();
    } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
    setBusy(false);
  }

  if (!open) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2"><input className="input" placeholder="Tên bộ thẻ mới (VD: Công thức Lý 12)" value={nd} onChange={(e) => setNd(e.target.value)} /><button className="btn btn-primary" onClick={createDeck}>＋ Tạo</button></div>
        {docId && <p className="text-sm text-neon">📚 Tài liệu đã sẵn sàng – mở một bộ thẻ rồi bấm “AI tạo flashcard”.</p>}
        {decks.loading || !decks.data ? <Spinner /> : decks.data.decks.length === 0 ? <Empty icon="🃏" title="Chưa có bộ thẻ" /> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{decks.data.decks.map((d) => (
            <Card key={d.id}><h3 className="font-bold">{d.title}</h3><p className="text-sm text-muted">{d.total} thẻ • <b className={d.due ? "text-warn" : ""}>{d.due} cần ôn</b></p>
              <div className="mt-3 flex gap-2"><button className="btn btn-primary btn-sm" onClick={() => openDeck(d, "study")}>▶ Ôn tập</button><button className="btn btn-sm" onClick={() => openDeck(d, "manage")}>✏️ Quản lý</button><button className="btn btn-danger btn-sm" onClick={async () => { if (confirm("Xóa bộ thẻ?")) { await post("/api/tools", { action: "deleteDeck", id: d.id }); decks.reload(); } }}>🗑</button></div></Card>
          ))}</div>
        )}
      </div>
    );
  }
  const c = cards[idx];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center gap-2"><button className="btn btn-sm" onClick={() => { setOpen(null); decks.reload(); }}>← Bộ thẻ</button><b className="flex-1">{open.title}</b><button className={`chip ${mode === "study" ? "!bg-brand/50" : ""}`} onClick={() => { setMode("study"); load(open, "study"); }}>Ôn tập</button><button className={`chip ${mode === "manage" ? "!bg-brand/50" : ""}`} onClick={() => { setMode("manage"); load(open, "manage"); }}>Quản lý</button></div>
      {mode === "study" ? (
        cards.length === 0 ? <Empty icon="🎉" title="Hôm nay bạn đã ôn xong!" hint="Quay lại sau để ôn các thẻ đến hạn theo lịch lặp lại ngắt quãng." /> : (
          <>
            <Progress value={(idx / cards.length) * 100} />
            <button onClick={() => setFlip(!flip)} className="glass glow-ring flex min-h-[260px] w-full items-center justify-center p-8 text-center text-2xl font-bold transition hover:-translate-y-1" aria-label="Lật thẻ">{flip ? <span className="text-neon">{c.back}</span> : c.front}</button>
            <p className="text-center text-xs text-muted">Thẻ {idx + 1}/{cards.length} • Bấm vào thẻ để lật</p>
            {flip && <div className="grid grid-cols-4 gap-2">{[[0, "😵 Quên", "btn-danger"], [3, "😅 Khó", ""], [4, "🙂 Tốt", ""], [5, "😎 Dễ", "btn-primary"]].map(([q, l, cls]) => <button key={String(q)} className={`btn ${cls}`} onClick={() => rate(q as number)}>{l}</button>)}</div>}
          </>
        )
      ) : (
        <>
          <Card title="Thêm thẻ"><div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input className="input" placeholder="Mặt trước" value={add.front} onChange={(e) => setAdd({ ...add, front: e.target.value })} /><input className="input" placeholder="Mặt sau" value={add.back} onChange={(e) => setAdd({ ...add, back: e.target.value })} /><button className="btn btn-primary" onClick={addCard}>＋</button></div></Card>
          <Card title="✨ AI tạo flashcard từ tài liệu"><textarea className="textarea" placeholder="Dán nội dung bài học / ghi chú…" value={gen.text} onChange={(e) => setGen({ ...gen, text: e.target.value })} /><div className="mt-2 flex gap-2"><input className="input !w-24" type="number" min={3} max={30} value={gen.count} onChange={(e) => setGen({ ...gen, count: Number(e.target.value) })} /><button className="btn btn-primary flex-1" disabled={busy || gen.text.length < 40} onClick={generate}>{busy ? "Đang tạo…" : "AI tạo flashcard"}</button></div></Card>
          <div className="space-y-2">{cards.map((k) => <div key={k.id} className="glass-flat flex items-center gap-3 p-3 text-sm"><span className="flex-1"><b>{k.front}</b><br /><span className="text-muted">{k.back}</span></span><span className="text-xs text-muted">Lặp {k.reps} • {k.intervalDays}d</span><button className="text-bad" onClick={async () => { await post("/api/tools", { action: "deleteCard", id: k.id }); load(open, mode); decks.reload(); }}>✕</button></div>)}</div>
        </>
      )}
    </div>
  );
}

/* ───────── Sổ tay ───────── */
type Note = { id: number; title: string; body: string; color: string; pinned: boolean; tags: string; updatedAt: string };
function Notes() {
  const { data, loading, reload } = useLoad<{ notes: Note[] }>("/api/tools?what=notes");
  const [sel, setSel] = useState<Note | null>(null);
  const [q, setQ] = useState("");
  const [saved, setSaved] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const colors = ["#6d5dfc", "#3b82f6", "#22d3ee", "#10b981", "#f59e0b", "#ec4899"];
  async function newNote() {
    const r = await post<{ id: number }>("/api/tools", { action: "saveNote", title: "Ghi chú mới", body: "" });
    await reload();
    setSel({ id: r.id, title: "Ghi chú mới", body: "", color: "#6d5dfc", pinned: false, tags: "", updatedAt: new Date().toISOString() });
  }
  function edit(p: Partial<Note>) {
    if (!sel) return;
    const n = { ...sel, ...p };
    setSel(n);
    setSaved("Đang lưu…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => { await post("/api/tools", { action: "saveNote", id: n.id, title: n.title, body: n.body, color: n.color, pinned: n.pinned, tags: n.tags }); setSaved("Đã lưu ✓"); reload(); }, 800);
  }
  const list = (data?.notes ?? []).filter((n) => !q || (n.title + n.body + n.tags).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <div className="space-y-2">
        <div className="flex gap-2"><input className="input" placeholder="Tìm ghi chú…" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-primary" onClick={newNote}>＋</button></div>
        {loading ? <Spinner /> : list.map((n) => <button key={n.id} onClick={() => setSel(n)} className={`block w-full rounded-xl border p-3 text-left ${sel?.id === n.id ? "border-brand bg-brand/20" : "border-line bg-soft"}`} style={{ borderLeft: `5px solid ${n.color}` }}><b>{n.pinned && "📌 "}{n.title}</b><div className="line-clamp-2 text-xs text-muted">{n.body || "(trống)"}</div></button>)}
        {!loading && list.length === 0 && <Empty icon="📒" title="Chưa có ghi chú" />}
      </div>
      {sel ? (
        <Card>
          <div className="mb-3 flex flex-wrap items-center gap-2"><input className="input !text-lg !font-bold" value={sel.title} onChange={(e) => edit({ title: e.target.value })} /><button className="btn btn-sm" onClick={() => edit({ pinned: !sel.pinned })}>{sel.pinned ? "📌 Bỏ ghim" : "📍 Ghim"}</button><button className="btn btn-danger btn-sm" onClick={async () => { await post("/api/tools", { action: "deleteNote", id: sel.id }); setSel(null); reload(); }}>🗑</button></div>
          <div className="mb-2 flex gap-1.5">{colors.map((c) => <button key={c} onClick={() => edit({ color: c })} className="h-6 w-6 rounded-full border-2" style={{ background: c, borderColor: sel.color === c ? "#fff" : "transparent" }} aria-label="Màu" />)}</div>
          <textarea className="textarea !min-h-[360px]" placeholder="Viết ghi chú… (hỗ trợ Markdown)" value={sel.body} onChange={(e) => edit({ body: e.target.value })} />
          <div className="mt-2 flex items-center gap-2"><input className="input" placeholder="Thẻ (cách nhau bởi dấu phẩy)" value={sel.tags} onChange={(e) => edit({ tags: e.target.value })} /><span className="whitespace-nowrap text-xs text-muted">{saved}</span></div>
        </Card>
      ) : <Empty icon="✍️" title="Chọn hoặc tạo ghi chú" />}
    </div>
  );
}

/* ───────── Từ điển ───────── */
function Dict() {
  const [w, setW] = useState("");
  const [r, setR] = useState<{ word: string; local: { type: string; vi: string; ex: string } | null; web: { phonetic?: string; meanings: { pos: string; defs: string[] }[] } | null; kb: { title: string; content: string } | null; suggestions: string[] } | null>(null);
  const [err, setErr] = useState("");
  async function look(word = w) {
    if (!word.trim()) return;
    setErr("");
    try { setR(await api(`/api/tools?what=dictionary&w=${encodeURIComponent(word)}`)); } catch (e) { setErr(e instanceof Error ? e.message : "Lỗi"); }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); look(); }} className="flex gap-2"><input className="input" placeholder="Tra từ khoa học / tiếng Anh (VD: derivative, photosynthesis, vector)" value={w} onChange={(e) => setW(e.target.value)} /><button className="btn btn-primary">Tra</button></form>
      {err && <p className="text-bad">{err}</p>}
      {r && (
        <Card title={r.word}>
          {r.local && <p className="mb-2 text-lg"><b className="text-neon">{r.local.vi}</b> <span className="text-sm text-muted">({r.local.type})</span><br /><em className="text-sm text-muted">“{r.local.ex}”</em></p>}
          {r.web && <div className="space-y-1 text-sm">{r.web.phonetic && <p className="text-muted">/{r.web.phonetic.replace(/\//g, "")}/</p>}{r.web.meanings.map((m, i) => <div key={i}><b>{m.pos}</b><ul className="list-disc pl-5 text-muted">{m.defs.map((d, j) => <li key={j}>{d}</li>)}</ul></div>)}</div>}
          {r.kb && <div className="mt-3 rounded-xl bg-soft p-3"><b>📚 Kiến thức liên quan: {r.kb.title}</b><Md text={r.kb.content} /></div>}
          {!r.local && !r.web && !r.kb && <p className="text-sm text-muted">Không tìm thấy. Thử từ khác hoặc kiểm tra kết nối Internet cho từ điển tiếng Anh.</p>}
        </Card>
      )}
      <div className="flex flex-wrap gap-2">{["derivative", "integral", "molecule", "photosynthesis", "velocity", "probability", "enzyme", "vector"].map((x) => <button key={x} className="chip" onClick={() => { setW(x); look(x); }}>{x}</button>)}</div>
    </div>
  );
}

/* ───────── Máy tính & Giải toán ───────── */
function Calc() {
  const toast = useToast();
  const [ex, setEx] = useState("");
  const [res, setRes] = useState("");
  const [hist, setHist] = useState<string[]>([]);
  const [prob, setProb] = useState("");
  const [sol, setSol] = useState("");
  const keys = ["sin(", "cos(", "tan(", "log(", "ln(", "√(", "π", "e", "(", ")", "7", "8", "9", "÷", "^", "4", "5", "6", "×", "!", "1", "2", "3", "−", "°", "0", ".", "%", "+", "Ans"];
  function press(k: string) { setEx((v) => v + (k === "Ans" ? res || "0" : k)); }
  function calc() {
    try {
      const v = evalExpr(ex.replace(/√/g, "sqrt"));
      if (!Number.isFinite(v)) throw new Error("Kết quả không xác định");
      setRes(fmtNum(v));
      setHist((h) => [`${ex} = ${fmtNum(v)}`, ...h].slice(0, 8));
    } catch (e) { setRes("Lỗi: " + (e instanceof Error ? e.message : "")); }
  }
  async function solve() {
    const r = await post<{ ok: boolean; markdown?: string; message?: string }>("/api/tools", { action: "solve", input: prob });
    if (!r.ok) toast(r.message ?? "Không giải được", "err");
    setSol(r.ok ? r.markdown! : "");
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="🧮 Máy tính khoa học">
        <input className="input !text-right !font-mono !text-xl" value={ex} onChange={(e) => setEx(e.target.value)} onKeyDown={(e) => e.key === "Enter" && calc()} placeholder="0" aria-label="Biểu thức" />
        <div className="my-2 min-h-8 text-right font-mono text-2xl font-bold text-neon">{res}</div>
        <div className="grid grid-cols-5 gap-2">
          {keys.map((k) => <button key={k} className="btn !px-0" onClick={() => press(k)}>{k}</button>)}
          <button className="btn btn-danger" onClick={() => { setEx(""); setRes(""); }}>AC</button>
          <button className="btn" onClick={() => setEx((v) => v.slice(0, -1))}>⌫</button>
          <button className="btn btn-primary col-span-3" onClick={calc}>=</button>
        </div>
        <p className="mt-2 text-xs text-muted">Dùng nút ° để nhập độ, ví dụ sin(30°) = 0,5. Hỗ trợ nhân ngầm: 2π, 3(4+5).</p>
        {hist.length > 0 && <ul className="mt-2 space-y-0.5 font-mono text-xs text-muted">{hist.map((h, i) => <li key={i}>{h}</li>)}</ul>}
      </Card>
      <Card title="📐 Công cụ giải toán từng bước">
        <textarea className="textarea" value={prob} onChange={(e) => setProb(e.target.value)} placeholder={"Ví dụ:\nx^2 - 5x + 6 = 0\n2x + 3 = 11\nđạo hàm của x^3 + 2x - 5\ntích phân từ 0 đến 1 của 2x\n(3+4)*5 - sqrt(16)"} />
        <button className="btn btn-primary mt-2 w-full" disabled={!prob.trim()} onClick={solve}>Giải</button>
        <div className="mt-3">{sol && <Md text={sol} />}</div>
      </Card>
    </div>
  );
}

/* ───────── OCR ───────── */
function Ocr() {
  const toast = useToast();
  const [text, setText] = useState("");
  const [prog, setProg] = useState(0);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setPreview(URL.createObjectURL(f));
    setBusy(true);
    setProg(0);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(["vie", "eng"], 1, { logger: (m: { status: string; progress: number }) => { if (m.status === "recognizing text") setProg(Math.round(m.progress * 100)); } });
      const r = await worker.recognize(f);
      setText(r.data.text);
      await worker.terminate();
      toast("Đã nhận diện xong", "ok");
    } catch (x) { toast("Không nhận diện được ảnh (cần Internet để tải dữ liệu ngôn ngữ lần đầu): " + (x instanceof Error ? x.message : ""), "err"); }
    setBusy(false);
    e.target.value = "";
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Tải ảnh chứa chữ viết / đề bài">
        <input type="file" accept="image/*" capture="environment" onChange={onFile} className="block text-sm" />
        {preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="Ảnh xem trước" className="mt-3 max-h-80 w-full rounded-xl object-contain" />}
        {busy && <div className="mt-3"><Progress value={prog} /><p className="mt-1 text-xs text-muted">Đang nhận diện… {prog}%</p></div>}
        <p className="mt-3 text-xs text-muted">Nhận diện chạy ngay trên trình duyệt (Tesseract, tiếng Việt + Anh). Có thể chụp ảnh trực tiếp bằng camera điện thoại.</p>
      </Card>
      <Card title="Văn bản nhận diện được">
        <textarea className="textarea !min-h-[260px]" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2"><button className="btn btn-sm" disabled={!text} onClick={() => navigator.clipboard.writeText(text).then(() => toast("Đã sao chép", "ok"))}>📋 Sao chép</button><button className="btn btn-sm" disabled={!text} onClick={async () => { await post("/api/library", { action: "add", title: "Ảnh OCR " + new Date().toLocaleString("vi-VN"), content: text, subject: "khac" }); toast("Đã lưu vào kho tài liệu", "ok"); }}>🗃️ Lưu vào kho</button><button className="btn btn-sm" disabled={!text} onClick={async () => { await post("/api/tools", { action: "solve", input: text.trim() }).then((r) => toast((r as { ok: boolean }).ok ? "Có thể giải – xem tab Giải toán" : "Chuyển sang Gia sư AI để hỏi bài này", "info")); }}>🤖 Kiểm tra giải được</button></div>
      </Card>
    </div>
  );
}

/* ───────── Sơ đồ tư duy ───────── */
function Mind() {
  const toast = useToast();
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [mind, setMind] = useState<SlideData["mind"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(0);
  async function gen() {
    setBusy(true);
    try { const r = await post<{ mind: SlideData["mind"] }>("/api/tools", { action: "mindmap", topic, text }); setMind(r.mind); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
    setBusy(false);
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Card title="Tạo sơ đồ tư duy">
        <div className="space-y-3">
          <Field label="Chủ đề"><input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="VD: Dao động điều hòa" /></Field>
          <Field label="Hoặc dán văn bản bài học"><textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <Field label="Màu"><select className="select" value={theme} onChange={(e) => setTheme(Number(e.target.value))}>{THEMES.map((t, i) => <option key={t.id} value={i}>{t.name}</option>)}</select></Field>
          <button className="btn btn-primary w-full" disabled={busy || (!topic && !text)} onClick={gen}>{busy ? "Đang tạo…" : "🧠 Tạo sơ đồ"}</button>
          {mind && <p className="text-xs text-muted">Mẹo: sang mục Tạo Slide để chỉnh sửa nhánh và xuất PPTX.</p>}
        </div>
      </Card>
      <Card>{mind ? <Scaled><SlideView theme={THEMES[theme]} slide={{ layout: "mindmap", title: mind.center, bullets: [], mind }} /></Scaled> : <Empty icon="🧠" title="Chưa có sơ đồ" hint="Nhập chủ đề hoặc dán văn bản để AI tạo sơ đồ tư duy." />}</Card>
    </div>
  );
}

/* ───────── Tạo câu hỏi ───────── */
function QGen() {
  const toast = useToast();
  const [f, setF] = useState({ text: "", subject: "toan", count: 8, topic: "" });
  const [qs, setQs] = useState<Q[]>([]);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  async function gen() {
    setBusy(true);
    setSaved(false);
    try { const r = await post<{ questions: Q[] }>("/api/tools", { action: "genQuestions", ...f }); setQs(r.questions); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
    setBusy(false);
  }
  async function save() {
    for (const q of qs) await post("/api/exams", { action: "addQuestion", ...q, grade: 11 });
    setSaved(true);
    toast(`Đã lưu ${qs.length} câu vào ngân hàng câu hỏi`, "ok");
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <Card title="Tạo câu hỏi từ tài liệu / chủ đề">
        <div className="space-y-3">
          <Field label="Chủ đề"><input className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><input className="input" type="number" min={1} max={20} value={f.count} onChange={(e) => setF({ ...f, count: Number(e.target.value) })} /></div>
          <Field label="Nội dung nguồn (tuỳ chọn)"><textarea className="textarea !min-h-[160px]" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
          <button className="btn btn-primary w-full" disabled={busy || (!f.text && !f.topic)} onClick={gen}>{busy ? "Đang tạo…" : "❓ Tạo câu hỏi"}</button>
        </div>
      </Card>
      <div className="space-y-3">
        {qs.length === 0 ? <Empty icon="❓" title="Chưa có câu hỏi" /> : <>{qs.map((q, i) => <Card key={i}><p className="font-semibold">Câu {i + 1}. {q.text}</p><ul className="mt-1 text-sm">{q.options.map((o, j) => <li key={j} className={j === q.answer ? "font-bold text-ok" : "text-muted"}>{"ABCD"[j]}. {o}</li>)}</ul>{q.explanation && <p className="mt-1 text-xs text-muted">💡 {q.explanation}</p>}</Card>)}<button className="btn btn-primary" disabled={saved} onClick={save}>{saved ? "✓ Đã lưu" : "💾 Lưu vào ngân hàng câu hỏi"}</button></>}
      </div>
    </div>
  );
}

/* ───────── Huy hiệu / Thử thách / Tập trung ───────── */
function Badges() {
  const { data, loading } = useLoad<{ badges: { code: string; name: string; desc: string; emoji: string; earned: boolean; awardedAt: string | null }[] }>("/api/me?what=badges");
  if (loading || !data) return <Spinner />;
  const n = data.badges.filter((b) => b.earned).length;
  return (
    <div>
      <p className="mb-3 text-sm text-muted">Đã đạt <b>{n}/{data.badges.length}</b> huy hiệu. Mỗi huy hiệu thưởng +50 XP.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{data.badges.map((b) => <div key={b.code} className={`glass p-4 text-center ${b.earned ? "glow-ring" : "opacity-50 grayscale"}`}><div className="text-5xl">{b.emoji}</div><b className="mt-1 block">{b.name}</b><p className="text-xs text-muted">{b.desc}</p>{b.earned && b.awardedAt && <p className="mt-1 text-[10px] text-ok">{new Date(b.awardedAt).toLocaleDateString("vi-VN")}</p>}</div>)}</div>
    </div>
  );
}

function Challenges() {
  const toast = useToast();
  const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  const { data, loading, reload } = useLoad<{ challenges: { id: string; title: string; desc: string; target: number; current: number; unit: string; reward: number; claimed: boolean; done: boolean }[]; weekStart: string }>(`/api/me?what=challenges&today=${today}`);
  if (loading || !data) return <Spinner />;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.challenges.map((c) => (
        <Card key={c.id}>
          <div className="flex items-start justify-between"><div><b>{c.title}</b><p className="text-xs text-muted">{c.desc}</p></div><span className="chip !bg-warn/30">+{c.reward} XP</span></div>
          <div className="my-3"><Progress value={(c.current / c.target) * 100} /><div className="mt-1 text-xs text-muted">{c.current}/{c.target} {c.unit}</div></div>
          <button className="btn btn-primary btn-sm" disabled={!c.done || c.claimed} onClick={async () => { try { const r = await post<{ reward: number }>("/api/me", { action: "claim", id: c.id, today }); toast(`Nhận ${r.reward} XP!`, "ok"); reload(); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); } }}>{c.claimed ? "✓ Đã nhận" : c.done ? "🎁 Nhận thưởng" : "Chưa hoàn thành"}</button>
        </Card>
      ))}
      <p className="text-xs text-muted md:col-span-2">Thử thách làm mới mỗi tuần (tính từ thứ Hai {data.weekStart}). Tiến độ được tính tự động từ hoạt động học thật của bạn.</p>
    </div>
  );
}

function Focus() {
  const T = useTimer();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card title="🎯 Chế độ tập trung">
        <p className="text-sm text-muted">Màn hình tối giản toàn màn hình chỉ hiển thị đồng hồ. Dùng cùng Pomodoro để học sâu, tránh xao nhãng.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button className="btn btn-primary !py-4 text-base" onClick={() => { if (!T.st.running) T.start(); T.patch({ focusMode: true }); }}>🚀 Bắt đầu phiên tập trung ({T.st.focusMin} phút)</button>
          <button className="btn !py-4" onClick={() => T.setMode("pomodoro")}>🍅 Dùng Pomodoro</button>
        </div>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted"><li>Tắt thông báo điện thoại, để xa tầm tay.</li><li>Chuẩn bị nước, sách vở trước khi bắt đầu.</li><li>Sau 4 phiên Pomodoro, nghỉ dài 15–30 phút.</li><li>Ghi nhanh việc cần làm khác vào Sổ tay thay vì bỏ dở.</li></ul>
      </Card>
      <div className="hidden"><SubjectChip id="toan" /><Modal open={false} onClose={() => {}} title="" >{null}</Modal></div>
    </div>
  );
}

export default function ToolsPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
