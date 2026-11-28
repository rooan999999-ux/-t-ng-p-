"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, post, useLoad } from "@/components/api";
import { exportExam } from "@/components/examExport";
import { Card, Empty, Field, Modal, PageHead, Spinner, SubjectChip, Tabs, useToast } from "@/components/ui";
import { pickByMatrix, type Q } from "@/lib/exam";
import { GRADES, LEVELS, SUBJECTS, levelName } from "@/lib/subjects";

type ExamRow = { id: number; title: string; subject: string; grade: number; durationMin: number; shared: boolean; plays: number; codes: string[]; count: number };
type Shared = { id: number; title: string; subject: string; grade: number; durationMin: number; plays: number; author: string; count: number };
type Hist = { id: number; title: string; score: number | null; code: string; status: string; submittedAt: string | null; durationSec: number | null };
type BankQ = Q & { id: number; grade: number };
type Wrong = { id: number; subject: string; topic: string; text: string; options: string[]; answer: number; explanation: string };
type TabId = "mine" | "create" | "bank" | "shared" | "history" | "wrong";

function Inner() {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<TabId>((sp.get("tab") as TabId) || "mine");
  const mine = useLoad<{ exams: ExamRow[]; running: { id: number; examId: number }[] }>("/api/exams");
  const shared = useLoad<{ exams: Shared[] }>(tab === "shared" ? "/api/exams?shared=1" : null);
  const hist = useLoad<{ history: Hist[] }>(tab === "history" ? "/api/exams?history=1" : null);
  const wrong = useLoad<{ wrong: Wrong[] }>(tab === "wrong" ? "/api/exams?wrong=1" : null);
  const bank = useLoad<{ questions: BankQ[] }>(tab === "bank" || tab === "create" ? "/api/exams?bank=1" : null);
  const [startFor, setStartFor] = useState<ExamRow | Shared | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const started = useRef(false);

  async function begin(examId: number, c?: string, fresh = false) {
    try {
      const r = await post<{ attemptId: number }>("/api/exams", { action: "start", examId, code: c, fresh });
      router.push(`/exams/attempt/${r.attemptId}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
  }
  function openStart(e: ExamRow | Shared) {
    const cs = "codes" in e ? e.codes : [];
    setCodes(cs);
    setCode("");
    setStartFor(e);
  }
  useEffect(() => {
    const s = Number(sp.get("start"));
    if (s && mine.data && !started.current) {
      started.current = true;
      const e = mine.data.exams.find((x) => x.id === s);
      if (e) openStart(e);
    }
  }, [sp, mine.data]);

  async function share(e: ExamRow) { await post("/api/exams", { action: "shareExam", id: e.id, shared: !e.shared }); mine.reload(); toast(e.shared ? "Đã ngừng chia sẻ" : "Đã chia sẻ đề lên kho cộng đồng", "ok"); }
  async function del(id: number) { if (!confirm("Xóa đề thi này?")) return; await post("/api/exams", { action: "deleteExam", id }); mine.reload(); }
  async function clone(id: number) { await post("/api/exams", { action: "cloneExam", id }); toast("Đã sao chép về đề của bạn", "ok"); mine.reload(); }
  const running = new Map((mine.data?.running ?? []).map((r) => [r.examId, r.id]));

  return (
    <div>
      <PageHead title="Trộn đề & Thi trực tuyến" icon="📝" desc="Tạo đề từ PDF/Word, trộn mã đề, thi có đồng hồ, tự chấm và xem lời giải." action={<button className="btn btn-primary" onClick={() => setTab("create")}>＋ Tạo đề mới</button>} />
      <Tabs<TabId> tabs={[{ id: "mine", label: "Đề của tôi", icon: "📂" }, { id: "create", label: "Tạo đề", icon: "✨" }, { id: "bank", label: "Ngân hàng câu hỏi", icon: "🏦" }, { id: "shared", label: "Kho đề cộng đồng", icon: "🌐" }, { id: "history", label: "Lịch sử thi", icon: "🕘" }, { id: "wrong", label: "Sổ câu sai", icon: "❌" }]} value={tab} onChange={setTab} />

      {tab === "mine" && (mine.loading || !mine.data ? <Spinner /> : mine.data.exams.length === 0 ? <Empty icon="📝" title="Chưa có đề thi" action={<button className="btn btn-primary" onClick={() => setTab("create")}>Tạo đề đầu tiên</button>} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {mine.data.exams.map((e) => (
            <Card key={e.id}>
              <div className="mb-2 flex items-center gap-2"><SubjectChip id={e.subject} /><span className="chip">Lớp {e.grade}</span>{e.shared && <span className="chip !bg-ok/20">🌐 Công khai</span>}</div>
              <h3 className="font-bold">{e.title}</h3>
              <p className="mt-1 text-sm text-muted">{e.count} câu • {e.durationMin} phút • {e.codes.length} mã đề • {e.plays} lượt thi</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button className="btn btn-primary btn-sm" onClick={() => (running.has(e.id) ? router.push(`/exams/attempt/${running.get(e.id)}`) : openStart(e))}>{running.has(e.id) ? "▶ Làm tiếp" : "Làm ngay"}</button>
                <button className="btn btn-sm" onClick={() => exportExam(e.id, e.codes[0] ?? "101", true)}>📄 Xuất PDF</button>
                <button className="btn btn-sm" onClick={() => share(e)}>{e.shared ? "🔒" : "🌐"}</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(e.id)}>🗑</button>
              </div>
            </Card>
          ))}
        </div>
      ))}

      {tab === "create" && <Create bank={bank.data?.questions ?? []} reloadBank={bank.reload} onCreated={() => { mine.reload(); setTab("mine"); }} docId={sp.get("doc")} />}
      {tab === "bank" && <Bank qs={bank.data?.questions ?? null} reload={bank.reload} />}

      {tab === "shared" && (shared.loading || !shared.data ? <Spinner /> : shared.data.exams.length === 0 ? <Empty icon="🌐" title="Chưa có đề chia sẻ" hint="Hãy chia sẻ đề của bạn để mọi người cùng luyện tập." /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shared.data.exams.map((e) => (
            <Card key={e.id}>
              <div className="mb-2 flex gap-2"><SubjectChip id={e.subject} /><span className="chip">Lớp {e.grade}</span></div>
              <h3 className="font-bold">{e.title}</h3>
              <p className="text-sm text-muted">Bởi {e.author} • {e.count} câu • {e.durationMin} phút • {e.plays} lượt thi</p>
              <div className="mt-3 flex gap-2"><button className="btn btn-primary btn-sm" onClick={() => begin(e.id)}>Làm ngay</button><button className="btn btn-sm" onClick={() => clone(e.id)}>📥 Lưu về đề của tôi</button></div>
            </Card>
          ))}
        </div>
      ))}

      {tab === "history" && (hist.loading || !hist.data ? <Spinner /> : hist.data.history.length === 0 ? <Empty icon="🕘" title="Chưa có bài thi nào" /> : (
        <Card pad={false}>
          <div className="divide-y divide-line">
            {hist.data.history.map((h) => (
              <Link key={h.id} href={`/exams/attempt/${h.id}`} className="flex items-center gap-3 p-3 hover:bg-soft">
                <span className={`flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold ${h.status === "running" ? "bg-warn/20" : (h.score ?? 0) >= 8 ? "bg-ok/20 text-ok" : (h.score ?? 0) >= 5 ? "bg-brand/20" : "bg-bad/20 text-bad"}`}>{h.status === "running" ? "…" : h.score}</span>
                <span className="flex-1"><b>{h.title}</b><br /><span className="text-xs text-muted">Mã đề {h.code} • {h.submittedAt ? new Date(h.submittedAt).toLocaleString("vi-VN") : "Đang làm"}{h.durationSec ? ` • ${Math.round(h.durationSec / 60)} phút` : ""}</span></span>
                <span className="text-muted">›</span>
              </Link>
            ))}
          </div>
        </Card>
      ))}

      {tab === "wrong" && (wrong.loading || !wrong.data ? <Spinner /> : wrong.data.wrong.length === 0 ? <Empty icon="🎉" title="Sổ câu sai trống" hint="Các câu bạn làm sai sẽ tự động được lưu ở đây để ôn lại." /> : (
        <div className="space-y-3">
          <WrongPractice list={wrong.data.wrong} />
        </div>
      ))}

      <Modal open={Boolean(startFor)} onClose={() => setStartFor(null)} title="Bắt đầu làm bài">
        {startFor && (
          <div className="space-y-3 text-sm">
            <p><b>{startFor.title}</b><br /><span className="text-muted">{startFor.durationMin} phút • đồng hồ đếm ngược, tự động lưu bài và tự nộp khi hết giờ.</span></p>
            {codes.length > 0 && <Field label="Mã đề"><select className="select" value={code} onChange={(e) => setCode(e.target.value)}><option value="">Ngẫu nhiên</option>{codes.map((c) => <option key={c} value={c}>Mã đề {c}</option>)}</select></Field>}
            <button className="btn btn-primary w-full !py-3" onClick={() => begin(startFor.id, code || undefined)}>▶ Bắt đầu</button>
            {codes.length > 0 && <div className="flex flex-wrap gap-2"><span className="text-xs text-muted">Xuất PDF:</span>{codes.slice(0, 8).map((c) => <button key={c} className="chip" onClick={() => exportExam(startFor.id, c, false)}>Mã {c}</button>)}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}

function WrongPractice({ list }: { list: Wrong[] }) {
  const [ans, setAns] = useState<Record<number, number>>({});
  return (
    <>
      {list.map((q) => (
        <Card key={q.id}>
          <div className="mb-1 flex gap-2"><SubjectChip id={q.subject} />{q.topic && <span className="chip">{q.topic}</span>}</div>
          <p className="mb-2 font-semibold">{q.text}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((o, j) => {
              const shown = ans[q.id] !== undefined;
              return <button key={j} onClick={() => ans[q.id] === undefined && setAns({ ...ans, [q.id]: j })} className={`rounded-xl border p-2.5 text-left text-sm ${shown && j === q.answer ? "border-ok bg-ok/20" : ans[q.id] === j ? "border-bad bg-bad/20" : "border-line bg-soft"}`}>{"ABCD"[j]}. {o}</button>;
            })}
          </div>
          {ans[q.id] !== undefined && q.explanation && <p className="mt-2 rounded-xl bg-soft p-2 text-sm">💡 {q.explanation}</p>}
        </Card>
      ))}
    </>
  );
}

function Bank({ qs, reload }: { qs: BankQ[] | null; reload: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ subject: "", level: "", q: "" });
  const [add, setAdd] = useState(false);
  const [n, setN] = useState({ subject: "toan", grade: 11, topic: "", level: "th", text: "", options: ["", "", "", ""], answer: 0, explanation: "" });
  if (!qs) return <Spinner />;
  const list = qs.filter((q) => (!f.subject || q.subject === f.subject) && (!f.level || q.level === f.level) && (!f.q || q.text.toLowerCase().includes(f.q.toLowerCase())));
  async function save() {
    try { await post("/api/exams", { action: "addQuestion", ...n, type: "mcq" }); setAdd(false); setN({ ...n, text: "", options: ["", "", "", ""], explanation: "" }); reload(); toast("Đã thêm câu hỏi", "ok"); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  return (
    <div>
      <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_180px_180px_auto]">
        <input className="input" placeholder="Tìm câu hỏi…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}><option value="">Tất cả môn</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select className="select" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="">Mọi mức độ</option>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <button className="btn btn-primary" onClick={() => setAdd(true)}>＋ Thêm câu</button>
      </div>
      <p className="mb-2 text-sm text-muted">{list.length} câu hỏi</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((q) => (
          <Card key={q.id}>
            <div className="mb-1 flex flex-wrap gap-1.5"><SubjectChip id={q.subject} /><span className="chip">Lớp {q.grade}</span><span className="chip" style={{ background: LEVELS.find((l) => l.id === q.level)?.color + "33" }}>{levelName(q.level)}</span>{q.topic && <span className="chip">{q.topic}</span>}</div>
            <p className="font-semibold">{q.text}</p>
            <ul className="mt-1 text-sm">{q.options.map((o, j) => <li key={j} className={j === q.answer ? "font-bold text-ok" : "text-muted"}>{"ABCD"[j]}. {o}</li>)}</ul>
            <button className="btn btn-danger btn-sm mt-2" onClick={async () => { await post("/api/exams", { action: "deleteQuestion", id: q.id }); reload(); }}>🗑 Xóa</button>
          </Card>
        ))}
      </div>
      <Modal open={add} onClose={() => setAdd(false)} title="Thêm câu hỏi trắc nghiệm" wide>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select className="select" value={n.subject} onChange={(e) => setN({ ...n, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <select className="select" value={n.grade} onChange={(e) => setN({ ...n, grade: Number(e.target.value) })}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select>
            <select className="select" value={n.level} onChange={(e) => setN({ ...n, level: e.target.value })}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <input className="input" placeholder="Chủ đề" value={n.topic} onChange={(e) => setN({ ...n, topic: e.target.value })} />
          </div>
          <textarea className="textarea" placeholder="Nội dung câu hỏi" value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} />
          {n.options.map((o, i) => <div key={i} className="flex items-center gap-2"><input type="radio" checked={n.answer === i} onChange={() => setN({ ...n, answer: i })} aria-label={`Đáp án đúng ${"ABCD"[i]}`} /><input className="input" placeholder={`Đáp án ${"ABCD"[i]}`} value={o} onChange={(e) => setN({ ...n, options: n.options.map((x, j) => (j === i ? e.target.value : x)) })} /></div>)}
          <textarea className="textarea" placeholder="Lời giải (tuỳ chọn)" value={n.explanation} onChange={(e) => setN({ ...n, explanation: e.target.value })} />
          <button className="btn btn-primary w-full" onClick={save}>Lưu câu hỏi</button>
        </div>
      </Modal>
    </div>
  );
}

function Create({ bank, reloadBank, onCreated, docId }: { bank: BankQ[]; reloadBank: () => void; onCreated: () => void; docId: string | null }) {
  const toast = useToast();
  const [draft, setDraft] = useState<Q[]>([]);
  const [src, setSrc] = useState<"file" | "ai" | "doc" | "matrix" | "bank">(docId ? "doc" : "file");
  const [text, setText] = useState("");
  const [meta, setMeta] = useState({ subject: "toan", grade: 11, topic: "" });
  const [ai, setAi] = useState({ topic: "", level: "mix", count: 10 });
  const [matrix, setMatrix] = useState<Record<string, number>>({ nb: 3, th: 4, vd: 2, vdc: 1 });
  const [pick, setPick] = useState<Set<number>>(new Set());
  const [cfg, setCfg] = useState({ title: "", durationMin: 45, codeCount: 4, shuffleQuestions: true, shuffleOptions: true, shared: false });
  const [warn, setWarn] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!docId) return;
    api<{ document: { title: string; content: string; subject: string } }>(`/api/library?id=${docId}`).then((r) => {
      setText(r.document.content);
      setMeta((m) => ({ ...m, subject: r.document.subject === "khac" ? m.subject : r.document.subject }));
      setCfg((c) => ({ ...c, title: c.title || `Đề từ: ${r.document.title}` }));
    }).catch(() => {});
  }, [docId]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const r = await api<{ text: string; name: string }>("/api/upload", { method: "POST", body: fd });
      setText(r.text);
      setCfg((c) => ({ ...c, title: c.title || r.name.replace(/\.[^.]+$/, "") }));
      toast(`Đã đọc "${r.name}" – bấm "Nhận diện câu hỏi"`, "ok");
    } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    setBusy(false);
    e.target.value = "";
  }
  async function run(action: "parse" | "genFromText" | "aiQuestions") {
    setBusy(true);
    try {
      const r = await post<{ questions: Q[]; warnings: string[] }>("/api/exams", { action, text, ...meta, ...(action === "aiQuestions" ? ai : { count: ai.count, level: ai.level }) });
      setDraft((d) => [...d, ...r.questions]);
      setWarn(r.warnings);
      toast(`Đã thêm ${r.questions.length} câu vào đề`, r.questions.length ? "ok" : "err");
    } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    setBusy(false);
  }
  function addMatrix() {
    const pool = bank.filter((q) => (!meta.subject || q.subject === meta.subject) && (!meta.grade || q.grade === meta.grade) && (!meta.topic || q.topic.toLowerCase().includes(meta.topic.toLowerCase())));
    const r = pickByMatrix(pool, matrix);
    if (r.shortage.length) toast("Ngân hàng chưa đủ câu: " + r.shortage.join("; "), "err");
    setDraft((d) => [...d, ...r.picked]);
  }
  function addBank() {
    setDraft((d) => [...d, ...bank.filter((q) => pick.has(q.id))]);
    setPick(new Set());
  }
  async function create() {
    setBusy(true);
    try {
      await post("/api/exams", { action: "createExam", ...cfg, subject: meta.subject, grade: meta.grade, questions: draft });
      toast("Đã tạo đề thi với " + cfg.codeCount + " mã đề", "ok");
      onCreated();
    } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    setBusy(false);
  }
  const upd = (i: number, p: Partial<Q>) => setDraft((d) => d.map((q, j) => (j === i ? { ...q, ...p } : q)));
  const total = Object.values(matrix).reduce((a, b) => a + b, 0);
  void reloadBank;

  return (
    <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
      <div className="space-y-4">
        <Card title="1. Nguồn câu hỏi">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {([["file", "📄 PDF/Word/Dán"], ["doc", "📚 Từ tài liệu (AI)"], ["ai", "✨ AI theo chủ đề"], ["matrix", "🧮 Ma trận"], ["bank", "🏦 Ngân hàng"]] as const).map(([id, l]) => <button key={id} className={`chip ${src === id ? "!bg-brand/50" : ""}`} onClick={() => setSrc(id)}>{l}</button>)}
          </div>
          <div className="mb-3 grid grid-cols-3 gap-2">
            <select className="select" value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <select className="select" value={meta.grade} onChange={(e) => setMeta({ ...meta, grade: Number(e.target.value) })}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select>
            <input className="input" placeholder="Chủ đề" value={meta.topic} onChange={(e) => setMeta({ ...meta, topic: e.target.value })} />
          </div>
          {(src === "file" || src === "doc") && (
            <div className="space-y-2">
              <input type="file" accept=".pdf,.docx,.pptx,.txt" onChange={onFile} className="block w-full text-sm" />
              <textarea className="textarea !min-h-[180px] font-mono text-xs" placeholder={"Dán nội dung đề (PDF/Word) vào đây.\nĐịnh dạng nhận diện:\nCâu 1. Nội dung…\nA. … B. … C. … D. …\nĐáp án: B  (hoặc bảng đáp án cuối đề: 1.A 2.B …)"} value={text} onChange={(e) => setText(e.target.value)} />
              {src === "file" ? <button className="btn btn-primary w-full" disabled={busy || !text} onClick={() => run("parse")}>🔍 Nhận diện câu hỏi</button> : <div className="flex gap-2"><input className="input !w-24" type="number" min={3} max={40} value={ai.count} onChange={(e) => setAi({ ...ai, count: Number(e.target.value) })} /><button className="btn btn-primary flex-1" disabled={busy || text.length < 80} onClick={() => run("genFromText")}>✨ Tạo câu hỏi từ tài liệu</button></div>}
            </div>
          )}
          {src === "ai" && (
            <div className="space-y-2">
              <input className="input" placeholder="Chủ đề (VD: Hàm số bậc hai)" value={ai.topic} onChange={(e) => setAi({ ...ai, topic: e.target.value })} />
              <div className="grid grid-cols-2 gap-2"><select className="select" value={ai.level} onChange={(e) => setAi({ ...ai, level: e.target.value })}><option value="mix">Đa dạng</option>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><input className="input" type="number" min={1} max={30} value={ai.count} onChange={(e) => setAi({ ...ai, count: Number(e.target.value) })} /></div>
              <button className="btn btn-primary w-full" disabled={busy || !ai.topic} onClick={() => { setText(""); run("aiQuestions"); }}>{busy ? "Đang tạo…" : "✨ Tạo câu hỏi"}</button>
            </div>
          )}
          {src === "matrix" && (
            <div className="space-y-2">
              <p className="text-xs text-muted">Chọn số câu theo từng mức độ nhận thức – hệ thống lấy ngẫu nhiên từ ngân hàng câu hỏi (lọc theo môn/lớp/chủ đề ở trên).</p>
              {LEVELS.map((l) => <div key={l.id} className="flex items-center gap-2"><span className="w-28 text-sm" style={{ color: l.color }}>● {l.name}</span><input className="input !w-24" type="number" min={0} max={50} value={matrix[l.id] ?? 0} onChange={(e) => setMatrix({ ...matrix, [l.id]: Number(e.target.value) })} /></div>)}
              <button className="btn btn-primary w-full" onClick={addMatrix}>🧮 Lấy {total} câu theo ma trận</button>
            </div>
          )}
          {src === "bank" && (
            <div className="space-y-2">
              <div className="max-h-72 space-y-1 overflow-y-auto">{bank.filter((q) => q.subject === meta.subject).map((q) => <label key={q.id} className="flex items-start gap-2 rounded-lg p-1.5 text-sm hover:bg-soft"><input type="checkbox" className="mt-1" checked={pick.has(q.id)} onChange={() => setPick((p) => { const n = new Set(p); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })} /><span>{q.text.slice(0, 90)}</span></label>)}</div>
              <button className="btn btn-primary w-full" disabled={!pick.size} onClick={addBank}>＋ Thêm {pick.size} câu đã chọn</button>
            </div>
          )}
          {warn.length > 0 && <ul className="mt-3 space-y-1 text-xs text-warn">{warn.slice(0, 6).map((w, i) => <li key={i}>⚠️ {w}</li>)}</ul>}
        </Card>

        <Card title="2. Cấu hình đề thi">
          <div className="space-y-3">
            <Field label="Tên đề thi"><input className="input" value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} placeholder="VD: Đề cuối kỳ 1 Toán 11" /></Field>
            <div className="grid grid-cols-2 gap-2"><Field label="Thời gian (phút)"><input className="input" type="number" min={1} max={240} value={cfg.durationMin} onChange={(e) => setCfg({ ...cfg, durationMin: Number(e.target.value) })} /></Field><Field label="Số mã đề"><input className="input" type="number" min={1} max={24} value={cfg.codeCount} onChange={(e) => setCfg({ ...cfg, codeCount: Number(e.target.value) })} /></Field></div>
            {([["shuffleQuestions", "Trộn thứ tự câu hỏi"], ["shuffleOptions", "Trộn đáp án A, B, C, D"], ["shared", "Chia sẻ lên kho đề cộng đồng"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: e.target.checked })} />{l}</label>)}
            <button className="btn btn-primary w-full !py-3" disabled={busy || !draft.length || !cfg.title} onClick={create}>🚀 Tạo đề thi ({draft.length} câu)</button>
          </div>
        </Card>
      </div>

      <Card title={`Danh sách câu hỏi trong đề (${draft.length})`} action={draft.length > 0 && <button className="btn btn-sm" onClick={() => setDraft([])}>Xóa hết</button>}>
        {draft.length === 0 ? <Empty icon="🧾" title="Chưa có câu hỏi" hint="Thêm câu hỏi từ một trong các nguồn bên trái. Bạn có thể chỉnh sửa từng câu trước khi tạo đề." /> : (
          <div className="max-h-[75vh] space-y-3 overflow-y-auto pr-1">
            {draft.map((q, i) => (
              <div key={i} className="glass-flat p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2"><b>Câu {i + 1}</b><select className="select !w-auto !py-1 text-xs" value={q.level} onChange={(e) => upd(i, { level: e.target.value })}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><span className="chip">{q.type === "essay" ? "Tự luận" : "Trắc nghiệm"}</span><button className="btn btn-danger btn-sm ml-auto" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}>✕</button></div>
                <textarea className="textarea !min-h-[60px]" value={q.text} onChange={(e) => upd(i, { text: e.target.value })} />
                {q.type === "mcq" ? q.options.map((o, j) => <div key={j} className="mt-1.5 flex items-center gap-2"><input type="radio" checked={q.answer === j} onChange={() => upd(i, { answer: j })} aria-label="Đáp án đúng" /><span className="w-4 text-sm font-bold">{"ABCD"[j]}</span><input className="input !py-1.5" value={o} onChange={(e) => upd(i, { options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} /></div>) : <p className="mt-1 text-xs text-muted">Câu tự luận – nhập đáp án mẫu ở phần lời giải để AI chấm.</p>}
                <input className="input mt-2 !py-1.5 text-xs" placeholder={q.type === "essay" ? "Đáp án mẫu / barem" : "Lời giải (tuỳ chọn)"} value={q.explanation} onChange={(e) => upd(i, { explanation: e.target.value })} />
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex gap-2"><button className="btn btn-sm" onClick={() => setDraft((d) => [...d, { text: "", options: ["", "", "", ""], answer: 0, explanation: "", level: "th", type: "mcq", topic: meta.topic, subject: meta.subject }])}>＋ Câu trắc nghiệm</button><button className="btn btn-sm" onClick={() => setDraft((d) => [...d, { text: "", options: [], answer: 0, explanation: "", level: "vd", type: "essay", topic: meta.topic, subject: meta.subject, points: 2 }])}>＋ Câu tự luận</button></div>
      </Card>
    </div>
  );
}

export default function ExamsPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
