"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, esc, post, printHtml, todayKey } from "@/components/api";
import { Card, Md, Ring, Spinner, SubjectChip, useToast } from "@/components/ui";
import { fmtClock, levelName } from "@/lib/subjects";

type Item = { text: string; options: string[]; type: "mcq" | "essay"; level: string; topic: string; subject: string; answer?: number; explanation?: string; points?: number };
type Res = { orig: number; correct: boolean; score: number; feedback?: string; type: string };
type Data = {
  attempt: { id: number; status: string; code: string; endsAt?: string; score?: number; answers: Record<string, number | string>; title?: string; subject?: string; durationSec?: number };
  items: Item[];
  result?: Res[];
  serverNow?: number;
};

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [cur, setCur] = useState(0);
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [left, setLeft] = useState<number | null>(null);
  const [saving, setSaving] = useState("");
  const offset = useRef(0);
  const endsAt = useRef(0);
  const ansRef = useRef(answers);
  ansRef.current = answers;
  const submitting = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<Data>(`/api/exams?attempt=${id}`);
      setData(d);
      if (d.attempt.status === "running") {
        let a = d.attempt.answers;
        try {
          const local = JSON.parse(localStorage.getItem(`uda-attempt-${id}`) ?? "null") as Record<string, number | string> | null;
          if (local) a = { ...a, ...local };
        } catch {}
        setAnswers(a);
        offset.current = (d.serverNow ?? Date.now()) - Date.now();
        endsAt.current = new Date(d.attempt.endsAt!).getTime();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi");
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const submit = useCallback(async (auto = false) => {
    if (submitting.current) return;
    submitting.current = true;
    try {
      await post("/api/exams", { action: "submit", attemptId: Number(id), answers: ansRef.current, day: todayKey() });
      localStorage.removeItem(`uda-attempt-${id}`);
      if (auto) toast("Hết giờ – bài làm đã được nộp tự động", "info");
      submitting.current = false;
      await load();
    } catch (e) {
      submitting.current = false;
      toast(e instanceof Error ? e.message : "Lỗi nộp bài", "err");
    }
  }, [id, load, toast]);

  // đồng hồ đếm ngược
  useEffect(() => {
    if (!data || data.attempt.status !== "running") return;
    const tick = () => {
      const l = Math.round((endsAt.current - (Date.now() + offset.current)) / 1000);
      setLeft(l);
      if (l <= 0) submit(true);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [data, submit]);

  function choose(i: number, v: number | string) {
    const next = { ...answers, [String(i)]: v };
    setAnswers(next);
    localStorage.setItem(`uda-attempt-${id}`, JSON.stringify(next));
    setSaving("Đang lưu…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await post("/api/exams", { action: "save", attemptId: Number(id), answers: next }); setSaving("Đã tự động lưu ✓"); } catch { setSaving("Lưu thất bại – sẽ thử lại"); }
    }, 700);
  }

  function exportResult() {
    if (!data) return;
    const html = data.items.map((q, i) => `<div class="q"><b>Câu ${i + 1}.</b> ${esc(q.text)}${q.type === "mcq" ? `<div class="opts">${q.options.map((o, j) => `<div>${j === q.answer ? "✔ " : ""}${"ABCD"[j]}. ${esc(o)}</div>`).join("")}</div><div class="sol">Bạn chọn: ${typeof data.attempt.answers[i] === "number" ? "ABCD"[data.attempt.answers[i] as number] : "—"} • Đáp án: ${"ABCD"[q.answer ?? 0]}${q.explanation ? " — " + esc(q.explanation) : ""}</div>` : `<div class="sol">Bài làm: ${esc(String(data.attempt.answers[i] ?? ""))}<br>${data.result?.[i]?.feedback ? esc(data.result[i].feedback!) : ""}</div>`}</div>`).join("");
    printHtml(`Kết quả ${data.attempt.title}`, `<h1>${esc(data.attempt.title ?? "Bài thi")}</h1><div class="meta">Mã đề ${data.attempt.code} • Điểm: <b>${data.attempt.score}/10</b></div>${html}`);
  }

  if (err) return <div className="glass p-6 text-center"><p className="mb-3 text-bad">{err}</p><Link href="/exams" className="btn">← Về danh sách đề</Link></div>;
  if (!data) return <Spinner />;
  const { attempt, items } = data;

  /* ───────── Kết quả ───────── */
  if (attempt.status === "submitted") {
    const res = data.result ?? [];
    const correct = res.filter((r) => r.correct).length;
    const byLevel = ["nb", "th", "vd", "vdc"].map((l) => { const rs = res.map((r, i) => ({ r, q: items[i] })).filter((x) => x.q?.level === l); return { l, total: rs.length, ok: rs.filter((x) => x.r.correct).length }; }).filter((x) => x.total);
    return (
      <div className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-center gap-6">
            <Ring value={(attempt.score ?? 0) * 10} size={150} label={`${attempt.score}`} sub="/ 10 điểm" />
            <div className="flex-1">
              <h1 className="text-2xl font-extrabold">{attempt.title}</h1>
              <p className="text-muted">Mã đề {attempt.code} • Đúng {correct}/{res.length} câu{attempt.durationSec ? ` • ${Math.round(attempt.durationSec / 60)} phút` : ""}</p>
              <div className="mt-2 flex flex-wrap gap-2">{byLevel.map((b) => <span key={b.l} className="chip">{levelName(b.l)}: {b.ok}/{b.total}</span>)}</div>
              <p className="mt-2 text-sm">{(attempt.score ?? 0) >= 8 ? "🎉 Xuất sắc! Hãy thử đề khó hơn." : (attempt.score ?? 0) >= 5 ? "👍 Khá tốt – ôn lại các câu sai để tiến bộ." : "💪 Đừng nản! Xem lời giải và làm lại đề."}</p>
              <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-primary" onClick={exportResult}>📄 Xuất PDF đáp án</button><Link href="/exams" className="btn">← Danh sách đề</Link><Link href="/exams?tab=wrong" className="btn">❌ Sổ câu sai</Link><Link href="/tutor" className="btn">🤖 Hỏi gia sư</Link></div>
            </div>
          </div>
        </Card>
        <div className="space-y-3">
          {items.map((q, i) => {
            const r = res[i];
            const mine = attempt.answers[String(i)];
            return (
              <Card key={i}>
                <div className="mb-2 flex flex-wrap items-center gap-2"><span className={`chip ${r?.correct ? "!bg-ok/30" : "!bg-bad/30"}`}>{r?.correct ? "✔ Đúng" : "✘ Sai"}</span><b>Câu {i + 1}</b><SubjectChip id={q.subject} /><span className="chip">{levelName(q.level)}</span></div>
                <p className="mb-2 font-semibold">{q.text}</p>
                {q.type === "mcq" ? (
                  <div className="grid gap-2 sm:grid-cols-2">{q.options.map((o, j) => <div key={j} className={`rounded-xl border p-2.5 text-sm ${j === q.answer ? "border-ok bg-ok/20" : mine === j ? "border-bad bg-bad/20" : "border-line bg-soft"}`}>{"ABCD"[j]}. {o}{j === q.answer && " ✔"}{mine === j && j !== q.answer && " (bạn chọn)"}</div>)}</div>
                ) : (
                  <div className="space-y-2 text-sm"><div className="rounded-xl bg-soft p-3"><b>Bài làm:</b><br />{String(mine ?? "(chưa làm)")}</div><div className="rounded-xl bg-brand/10 p-3">🤖 <b>Điểm: {Math.round((r?.score ?? 0) * 100)}%</b> – {r?.feedback}</div></div>
                )}
                {q.explanation && <div className="mt-2 rounded-xl bg-soft p-3 text-sm"><b>💡 Lời giải:</b> <Md text={q.explanation} /></div>}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  /* ───────── Đang thi ───────── */
  const q = items[cur];
  const answered = items.filter((_, i) => answers[String(i)] !== undefined && answers[String(i)] !== "").length;
  const urgent = left !== null && left < 300;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        <Card>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><span className="chip">Mã đề {attempt.code}</span> <span className="ml-2 text-sm text-muted">{attempt.title}</span></div>
            <div className="text-xs text-muted">{saving}</div>
          </div>
          <div className="mb-3 flex items-center gap-2"><b className="text-lg">Câu {cur + 1}/{items.length}</b><SubjectChip id={q.subject} /><span className="chip">{levelName(q.level)}</span><button className={`btn btn-sm ml-auto ${flags.has(cur) ? "!border-warn !text-warn" : ""}`} onClick={() => setFlags((f) => { const n = new Set(f); if (n.has(cur)) n.delete(cur); else n.add(cur); return n; })}>🚩 Đánh dấu</button></div>
          <p className="mb-4 whitespace-pre-wrap text-lg font-medium">{q.text}</p>
          {q.type === "mcq" ? (
            <div className="grid gap-3">
              {q.options.map((o, j) => {
                const on = answers[String(cur)] === j;
                return <button key={j} onClick={() => choose(cur, j)} className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${on ? "border-brand bg-brand/25 ring-2 ring-brand/60" : "border-line bg-soft hover:border-brand/60"}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${on ? "bg-brand text-white" : "bg-soft"}`}>{"ABCD"[j]}</span><span>{o}</span></button>;
              })}
            </div>
          ) : <textarea className="textarea !min-h-[220px]" placeholder="Trình bày bài làm tự luận của bạn…" value={String(answers[String(cur)] ?? "")} onChange={(e) => choose(cur, e.target.value)} />}
          <div className="mt-4 flex justify-between"><button className="btn" disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Câu trước</button>{cur < items.length - 1 ? <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>Câu sau →</button> : <button className="btn btn-primary" onClick={() => confirm(`Bạn đã làm ${answered}/${items.length} câu. Nộp bài?`) && submit()}>✅ Nộp bài</button>}</div>
        </Card>
      </div>
      <div className="space-y-4">
        <Card>
          <div className={`text-center font-mono text-4xl font-extrabold tabular-nums ${urgent ? "animate-pulse text-bad" : ""}`}>{left === null ? "--:--" : fmtClock(left)}</div>
          <p className="mt-1 text-center text-xs text-muted">Thời gian còn lại • Đã làm {answered}/{items.length}</p>
        </Card>
        <Card title="Bảng câu hỏi">
          <div className="grid grid-cols-5 gap-2">
            {items.map((_, i) => {
              const done = answers[String(i)] !== undefined && answers[String(i)] !== "";
              return <button key={i} onClick={() => setCur(i)} className={`relative h-10 rounded-xl border text-sm font-bold ${i === cur ? "border-brand ring-2 ring-brand/60" : "border-line"} ${done ? "bg-brand/40" : "bg-soft"}`}>{i + 1}{flags.has(i) && <span className="absolute -right-1 -top-1 text-xs">🚩</span>}</button>;
            })}
          </div>
          <button className="btn btn-primary mt-4 w-full" onClick={() => confirm(`Bạn đã làm ${answered}/${items.length} câu. Nộp bài ngay?`) && submit()}>✅ Nộp bài</button>
          <button className="btn mt-2 w-full" onClick={() => router.push("/exams")}>Thoát (bài vẫn được lưu)</button>
        </Card>
      </div>
    </div>
  );
}
