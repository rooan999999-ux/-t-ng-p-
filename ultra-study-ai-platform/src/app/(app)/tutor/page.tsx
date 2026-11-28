"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, post, useLoad } from "@/components/api";
import { Card, Empty, Field, Md, PageHead, Spinner, SubjectChip, Tabs, useToast } from "@/components/ui";
import { SUBJECTS, levelName } from "@/lib/subjects";

type Msg = { id?: number; role: "user" | "assistant"; content: string };
type Q = { text: string; options: string[]; answer: number; explanation: string; level: string; subject: string; topic: string; type: string };
type Doc = { id: number; title: string };

const SUGGEST = ["Giải x^2 - 5x + 6 = 0", "Giải thích công thức thể tích hình chóp", "Đạo hàm của x^3 + 2x - 5", "Tóm tắt dao động điều hòa", "Câu điều kiện loại 2 là gì?", "tích phân từ 0 đến 1 của 2x"];

type SR = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend: () => void; start: () => void };

function Inner() {
  const sp = useSearchParams();
  const toast = useToast();
  const lessonId = sp.get("lesson");
  const docId = sp.get("doc");
  const thread = lessonId ? `lesson-${lessonId}` : docId ? `doc-${docId}` : "main";
  const [tab, setTab] = useState<"chat" | "exercise" | "gaps" | "plan" | "grade">("chat");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState("normal");
  const [doc, setDoc] = useState("");
  const [docName, setDocName] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(true);
  const [listening, setListening] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const docs = useLoad<{ documents: Doc[] }>("/api/library");

  const loadThread = useCallback(async () => {
    const r = await api<{ messages: Msg[]; ai: boolean }>(`/api/tutor?thread=${thread}`);
    setMsgs(r.messages);
    setAi(r.ai);
  }, [thread]);
  useEffect(() => { loadThread(); }, [loadThread]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  useEffect(() => {
    (async () => {
      try {
        if (docId) {
          const r = await api<{ document: { title: string; content: string } }>(`/api/library?id=${docId}`);
          setDoc(r.document.content);
          setDocName(r.document.title);
        } else if (lessonId) {
          const all = await api<{ courses: { id: number }[] }>("/api/courses");
          for (const c of all.courses) {
            const r = await api<{ lessons: { id: number; title: string; content: string }[] }>(`/api/courses?id=${c.id}`);
            const l = r.lessons.find((x) => x.id === Number(lessonId));
            if (l) { setDoc(l.content); setDocName(l.title); break; }
          }
        }
      } catch {}
    })();
  }, [docId, lessonId]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setMsgs((m) => [...m, { role: "user", content: t }]);
    setInput("");
    setBusy(true);
    try {
      const r = await post<{ reply: string }>("/api/tutor", { action: "chat", message: t, thread, doc, mode });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
    setBusy(false);
  }
  function submit(e: FormEvent) { e.preventDefault(); send(input); }

  async function pickDoc(id: string) {
    if (!id) { setDoc(""); setDocName(""); return; }
    const r = await api<{ document: { title: string; content: string } }>(`/api/library?id=${id}`);
    setDoc(r.document.content);
    setDocName(r.document.title);
    toast(`Gia sư sẽ bám sát tài liệu "${r.document.title}"`, "ok");
  }
  async function clear() {
    if (!confirm("Xóa toàn bộ hội thoại này?")) return;
    await post("/api/tutor", { action: "clear", thread });
    setMsgs([]);
  }
  function speak(t: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t.replace(/[#*`>]/g, ""));
    u.lang = "vi-VN";
    window.speechSynthesis.speak(u);
  }
  function listen() {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!C) { toast("Trình duyệt chưa hỗ trợ nhận diện giọng nói", "err"); return; }
    const r = new C();
    r.lang = "vi-VN";
    r.interimResults = false;
    r.onresult = (e) => setInput((p) => (p + " " + e.results[0][0].transcript).trim());
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  }

  return (
    <div>
      <PageHead title="AI Gia sư thông minh" icon="🤖" desc="Giải thích từ cơ bản đến nâng cao, dạy từng bước, phân tích tài liệu và chấm bài." action={<span className={`chip ${ai ? "!bg-ok/20" : "!bg-warn/20"}`}>{ai ? "🟢 AI đã kết nối" : "🟡 Chế độ ngoại tuyến (thêm AI_API_KEY để mạnh hơn)"}</span>} />
      <Tabs tabs={[{ id: "chat", label: "Hỏi đáp", icon: "💬" }, { id: "exercise", label: "Bài tập theo trình độ", icon: "🧩" }, { id: "gaps", label: "Lỗ hổng kiến thức", icon: "🔍" }, { id: "plan", label: "Kế hoạch học", icon: "🗓️" }, { id: "grade", label: "Chấm bài & lỗi sai", icon: "✅" }]} value={tab} onChange={setTab} />

      {tab === "chat" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <Card pad={false} className="flex h-[70vh] flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {msgs.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/images/mascot.png" alt="" className="h-28 w-28 rounded-2xl object-cover anim-float" />
                  <b className="text-lg">Xin chào! Bạn muốn học gì hôm nay? 👋</b>
                  <div className="flex flex-wrap justify-center gap-2">{SUGGEST.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[92%] rounded-2xl p-3 ${m.role === "user" ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white" : "glass-flat"}`}>
                    {m.role === "user" ? <p className="whitespace-pre-wrap text-sm">{m.content}</p> : <><Md text={m.content} /><div className="mt-1 flex gap-2 text-xs text-muted"><button onClick={() => speak(m.content)}>🔊 Đọc</button><button onClick={() => navigator.clipboard.writeText(m.content).then(() => toast("Đã sao chép", "ok"))}>📋 Chép</button></div></>}
                  </div>
                </div>
              ))}
              {busy && <div className="glass-flat inline-block rounded-2xl p-3 text-sm text-muted">Gia sư đang suy nghĩ…</div>}
              <div ref={end} />
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
              <button type="button" className={`btn ${listening ? "btn-danger" : ""}`} onClick={listen} aria-label="Nói">🎤</button>
              <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Nhập câu hỏi của bạn…" aria-label="Câu hỏi" />
              <button className="btn btn-primary" disabled={busy}>Gửi ➤</button>
            </form>
          </Card>
          <div className="space-y-4">
            <Card title="Cách giảng">
              {[["basic", "🌱 Cơ bản – dễ hiểu"], ["normal", "📘 Chuẩn"], ["step", "🪜 Từng bước (Socratic)"], ["advanced", "🚀 Nâng cao"]].map(([id, l]) => <label key={id} className="flex items-center gap-2 py-1 text-sm"><input type="radio" checked={mode === id} onChange={() => setMode(id)} />{l}</label>)}
            </Card>
            <Card title="📎 Tài liệu đính kèm">
              <select className="select" value="" onChange={(e) => pickDoc(e.target.value)}><option value="">Chọn từ kho tài liệu…</option>{docs.data?.documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
              {docName ? <p className="mt-2 text-sm">Đang phân tích: <b>{docName}</b> <button className="text-bad" onClick={() => pickDoc("")}>✕</button></p> : <p className="mt-2 text-xs text-muted">Tải tài liệu ở <Link className="text-neon" href="/library">Kho tài liệu</Link> để AI giải đáp theo nội dung.</p>}
            </Card>
            <button className="btn btn-danger w-full" onClick={clear}>🗑 Xóa hội thoại</button>
          </div>
        </div>
      )}
      {tab === "exercise" && <Exercises />}
      {tab === "gaps" && <Gaps />}
      {tab === "plan" && <Plan />}
      {tab === "grade" && <Grade />}
      <div className="hidden"><SubjectChip id="toan" /></div>
    </div>
  );
}

function Exercises() {
  const toast = useToast();
  const [f, setF] = useState({ topic: "", subject: "toan", level: "mix", count: 5 });
  const [qs, setQs] = useState<Q[]>([]);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  async function gen(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setAns({});
    try {
      const r = await post<{ questions: Q[]; engine: string }>("/api/tutor", { action: "exercises", ...f });
      setQs(r.questions);
      setNote(r.engine === "local" ? "Chế độ ngoại tuyến: hiển thị câu hỏi phù hợp từ ngân hàng mẫu." : "");
    } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    setBusy(false);
  }
  async function save() {
    await post("/api/exams", { action: "createExam", title: `Luyện tập: ${f.topic}`, subject: f.subject, durationMin: Math.max(5, qs.length * 2), questions: qs, codeCount: 2 });
    toast("Đã tạo đề thi từ bài tập – xem ở Trộn đề thi", "ok");
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card title="Tạo bài tập">
        <form onSubmit={gen} className="space-y-3">
          <Field label="Chủ đề"><input className="input" required value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder="VD: Hàm số bậc hai" /></Field>
          <Field label="Môn"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Trình độ"><select className="select" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="mix">Đa dạng</option>{["nb", "th", "vd", "vdc"].map((l) => <option key={l} value={l}>{levelName(l)}</option>)}</select></Field>
          <Field label="Số câu"><input className="input" type="number" min={1} max={15} value={f.count} onChange={(e) => setF({ ...f, count: Number(e.target.value) })} /></Field>
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Đang tạo…" : "✨ Tạo bài tập"}</button>
        </form>
      </Card>
      <div className="space-y-3">
        {note && <div className="text-xs text-warn">{note}</div>}
        {qs.length === 0 ? <Empty icon="🧩" title="Chưa có bài tập" hint="Nhập chủ đề để AI tạo bài tập theo trình độ của bạn." /> : (
          <>
            {qs.map((q, i) => (
              <Card key={i}>
                <div className="mb-2 flex gap-2"><span className="chip">Câu {i + 1}</span><span className="chip">{levelName(q.level)}</span></div>
                <p className="mb-2 font-semibold">{q.text}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, j) => {
                    const picked = ans[i] === j;
                    const shown = ans[i] !== undefined;
                    return <button key={j} onClick={() => ans[i] === undefined && setAns({ ...ans, [i]: j })} className={`rounded-xl border p-2.5 text-left text-sm ${shown && j === q.answer ? "border-ok bg-ok/20" : picked ? "border-bad bg-bad/20" : "border-line bg-soft hover:border-brand"}`}>{"ABCD"[j]}. {o}</button>;
                  })}
                </div>
                {ans[i] !== undefined && q.explanation && <p className="mt-2 rounded-xl bg-soft p-2 text-sm">💡 {q.explanation}</p>}
              </Card>
            ))}
            <button className="btn btn-primary" onClick={save}>📝 Lưu thành đề thi</button>
          </>
        )}
      </div>
    </div>
  );
}

function Gaps() {
  const [r, setR] = useState<{ weak: { topic: string; subject: string; accuracy: number; wrong: number; total: number }[]; advice: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() { setBusy(true); setR(await post("/api/tutor", { action: "gaps" })); setBusy(false); }
  return (
    <Card title="🔍 Phát hiện lỗ hổng kiến thức" action={<button className="btn btn-primary btn-sm" onClick={run} disabled={busy}>{busy ? "Đang phân tích…" : "Phân tích ngay"}</button>}>
      {!r ? <p className="text-sm text-muted">AI sẽ phân tích các bài thi bạn đã làm để chỉ ra chủ đề yếu và đề xuất lộ trình ôn tập.</p> : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">{r.weak.map((w) => <span key={w.topic + w.subject} className="chip !bg-warn/20">{w.topic}: {w.accuracy}%</span>)}</div>
          <Md text={r.advice} />
        </div>
      )}
    </Card>
  );
}

function Plan() {
  const [f, setF] = useState({ goal: "Ôn thi cuối kỳ 1", days: 14, hours: 2, subjects: ["toan", "ly"] });
  const [plan, setPlan] = useState("");
  const [busy, setBusy] = useState(false);
  async function gen(e: FormEvent) { e.preventDefault(); setBusy(true); const r = await post<{ plan: string }>("/api/tutor", { action: "plan", ...f }); setPlan(r.plan); setBusy(false); }
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card title="Trợ lý lập kế hoạch">
        <form onSubmit={gen} className="space-y-3">
          <Field label="Mục tiêu"><input className="input" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Số ngày"><input className="input" type="number" min={3} max={60} value={f.days} onChange={(e) => setF({ ...f, days: Number(e.target.value) })} /></Field><Field label="Giờ/ngày"><input className="input" type="number" min={1} max={8} step={0.5} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} /></Field></div>
          <Field label="Môn ưu tiên"><div className="flex flex-wrap gap-1.5">{SUBJECTS.slice(0, 8).map((s) => <button type="button" key={s.id} className={`chip ${f.subjects.includes(s.id) ? "!bg-brand/50" : ""}`} onClick={() => setF({ ...f, subjects: f.subjects.includes(s.id) ? f.subjects.filter((x) => x !== s.id) : [...f.subjects, s.id] })}>{s.emoji} {s.name}</button>)}</div></Field>
          <button className="btn btn-primary w-full" disabled={busy || !f.subjects.length}>{busy ? "Đang lập…" : "🗓️ Lập kế hoạch"}</button>
        </form>
      </Card>
      <Card title="Kế hoạch của bạn" action={plan && <Link href="/schedule?tab=auto" className="btn btn-sm">Tạo thời khóa biểu →</Link>}>{plan ? <Md text={plan} /> : <p className="text-sm text-muted">Điền thông tin bên trái để nhận kế hoạch cá nhân hóa dựa trên điểm yếu của bạn.</p>}</Card>
    </div>
  );
}

function Grade() {
  const [q, setQ] = useState("");
  const [w, setW] = useState("");
  const [fb, setFb] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function run(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { const r = await post<{ feedback: string }>("/api/tutor", { action: "analyzeWork", question: q, work: w }); setFb(r.feedback); } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
    setBusy(false);
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Gửi bài làm để chấm">
        <form onSubmit={run} className="space-y-3">
          <Field label="Đề bài"><textarea className="textarea" required value={q} onChange={(e) => setQ(e.target.value)} placeholder="VD: Giải x^2 - 5x + 6 = 0" /></Field>
          <Field label="Bài làm của bạn"><textarea className="textarea !min-h-[160px]" required value={w} onChange={(e) => setW(e.target.value)} placeholder="Trình bày các bước và đáp án…" /></Field>
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Đang chấm…" : "✅ Chấm bài & phân tích lỗi"}</button>
        </form>
      </Card>
      <Card title="Nhận xét">{fb ? <Md text={fb} /> : <p className="text-sm text-muted">Kết quả chấm và phân tích lỗi sai sẽ hiển thị ở đây.</p>}</Card>
    </div>
  );
}

export default function TutorPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
