"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { api, post, todayKey, useLoad } from "@/components/api";
import { Card, Empty, Field, Md, Modal, Progress, Spinner, useToast } from "@/components/ui";
import { subjectOf } from "@/lib/subjects";

type Lesson = { id: number; title: string; content: string; videoUrl: string; completed: boolean; favorite: boolean; note: string; progress: number; position: number };
type Course = { id: number; title: string; subject: string; grade: number; description: string };

function embedUrl(u: string): string | null {
  const m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const toast = useToast();
  const { data, loading, reload } = useLoad<{ course: Course; lessons: Lesson[] }>(`/api/courses?id=${id}`);
  const [sel, setSel] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: "", content: "", videoUrl: "" });
  const [modal, setModal] = useState<"add" | "ai" | null>(null);
  const [nl, setNl] = useState({ title: "", content: "", videoUrl: "", topic: "" });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const progRef = useRef(0);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(Date.now());

  const lessons = data?.lessons ?? [];
  const cur = lessons.find((l) => l.id === sel) ?? null;

  // chọn bài: ưu tiên ?lesson=, rồi bài đang học dở, rồi bài đầu tiên chưa xong
  useEffect(() => {
    if (!data || sel !== null) return;
    const want = Number(sp.get("lesson"));
    const pick = lessons.find((l) => l.id === want) ?? lessons.find((l) => !l.completed && l.progress > 0) ?? lessons.find((l) => !l.completed) ?? lessons[0];
    if (pick) setSel(pick.id);
  }, [data, sel, sp, lessons]);

  const logTime = useCallback(() => {
    const secs = Math.round((Date.now() - started.current) / 1000);
    started.current = Date.now();
    if (secs >= 15 && data) post("/api/schedule", { action: "logSession", subject: data.course.subject, kind: "lesson", seconds: Math.min(secs, 3600), day: todayKey() }).catch(() => {});
  }, [data]);

  // đổi bài: ghi thời gian, nạp ghi chú, cuộn đến vị trí đã dừng
  useEffect(() => {
    if (!cur) return;
    setNote(cur.note);
    setEditing(false);
    progRef.current = cur.progress;
    const t = setTimeout(() => {
      const el = scroller.current;
      if (el && cur.progress > 0 && cur.progress < 100) el.scrollTop = ((el.scrollHeight - el.clientHeight) * cur.progress) / 100;
      else if (el) el.scrollTop = 0;
    }, 80);
    started.current = Date.now();
    return () => {
      clearTimeout(t);
      logTime();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur?.id]);

  function onScroll() {
    const el = scroller.current;
    if (!el || !cur) return;
    const max = el.scrollHeight - el.clientHeight;
    const pct = max <= 0 ? 100 : Math.round((el.scrollTop / max) * 100);
    if (pct > progRef.current + 4 || (pct >= 98 && progRef.current < 98)) {
      progRef.current = pct;
      if (progTimer.current) clearTimeout(progTimer.current);
      progTimer.current = setTimeout(async () => {
        await post("/api/courses", { action: "updateLesson", id: cur.id, progress: pct }).catch(() => {});
        setSaved("Đã tự động lưu tiến độ " + pct + "%");
      }, 1200);
    }
  }

  function onNote(v: string) {
    setNote(v);
    setSaved("Đang lưu…");
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(async () => {
      if (!cur) return;
      await post("/api/courses", { action: "updateLesson", id: cur.id, note: v }).catch(() => {});
      setSaved("Đã lưu ghi chú ✓");
    }, 900);
  }

  async function patch(p: Record<string, unknown>, msg?: string) {
    if (!cur) return;
    await post("/api/courses", { action: "updateLesson", id: cur.id, ...p });
    if (msg) toast(msg, "ok");
    reload();
  }

  async function addLesson() {
    setBusy(true);
    try {
      const r = await post<{ lesson: Lesson }>("/api/courses", modal === "ai" ? { action: "aiLesson", courseId: Number(id), topic: nl.topic } : { action: "addLesson", courseId: Number(id), title: nl.title, content: nl.content, videoUrl: nl.videoUrl });
      toast("Đã thêm bài học", "ok");
      setModal(null);
      setNl({ title: "", content: "", videoUrl: "", topic: "" });
      await reload();
      setSel(r.lesson.id);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
    setBusy(false);
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await api<{ text: string; name: string }>("/api/upload", { method: "POST", body: fd });
      setNl((n) => ({ ...n, title: n.title || r.name.replace(/\.[^.]+$/, ""), content: r.text.slice(0, 50000) }));
      toast(`Đã đọc ${r.name}`, "ok");
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
    e.target.value = "";
  }

  async function saveEdit() {
    await patch({ title: draft.title, content: draft.content, videoUrl: draft.videoUrl }, "Đã lưu bài học");
    setEditing(false);
  }
  async function delLesson() {
    if (!cur || !confirm("Xóa bài học này?")) return;
    await post("/api/courses", { action: "deleteLesson", id: cur.id });
    setSel(null);
    reload();
  }

  if (loading || !data) return <Spinner />;
  const s = subjectOf(data.course.subject);
  const done = lessons.filter((l) => l.completed).length;
  const emb = cur ? embedUrl(cur.videoUrl) : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/courses" className="btn btn-sm">← Khóa học</Link>
        <h1 className="text-2xl font-extrabold">{s.emoji} {data.course.title}</h1>
        <span className="chip">Lớp {data.course.grade}</span>
        <div className="ml-auto flex w-48 items-center gap-2 text-xs text-muted"><Progress value={lessons.length ? (done / lessons.length) * 100 : 0} />{done}/{lessons.length}</div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card title="Danh sách bài học" action={<div className="flex gap-1"><button className="btn btn-sm" onClick={() => setModal("add")}>＋</button><button className="btn btn-sm" onClick={() => setModal("ai")} title="AI soạn bài giảng">✨ AI</button></div>}>
          <ul className="max-h-[70vh] space-y-1.5 overflow-y-auto">
            {lessons.map((l, i) => (
              <li key={l.id}>
                <button onClick={() => { logTime(); setSel(l.id); }} className={`flex w-full items-center gap-2 rounded-xl p-2.5 text-left text-sm transition ${sel === l.id ? "bg-brand/25 ring-1 ring-brand" : "hover:bg-soft"}`}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${l.completed ? "bg-ok text-white" : "bg-soft"}`}>{l.completed ? "✓" : i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{l.title}</span>{!l.completed && l.progress > 0 && <span className="text-[10px] text-muted">Đã học {l.progress}%</span>}</span>
                  {l.favorite && <span>❤️</span>}
                </button>
              </li>
            ))}
            {lessons.length === 0 && <li className="text-sm text-muted">Chưa có bài học. Bấm ＋ hoặc ✨ AI để thêm.</li>}
          </ul>
        </Card>

        {cur ? (
          <div className="space-y-4">
            <Card>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {editing ? <input className="input flex-1 !text-lg !font-bold" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /> : <h2 className="flex-1 text-xl font-extrabold">{cur.title}</h2>}
                <button className="btn btn-sm" onClick={() => patch({ favorite: !cur.favorite })} aria-label="Yêu thích">{cur.favorite ? "❤️" : "🤍"}</button>
                {editing ? <button className="btn btn-primary btn-sm" onClick={saveEdit}>💾 Lưu</button> : <button className="btn btn-sm" onClick={() => { setDraft({ title: cur.title, content: cur.content, videoUrl: cur.videoUrl }); setEditing(true); }}>✏️ Sửa</button>}
                <button className="btn btn-danger btn-sm" onClick={delLesson}>🗑</button>
              </div>
              {emb && !editing && <iframe className="mb-3 aspect-video w-full rounded-xl" src={emb} title="Video bài giảng" allowFullScreen />}
              {cur.videoUrl && !emb && !editing && <a className="btn btn-sm mb-3" href={cur.videoUrl} target="_blank" rel="noopener noreferrer">🎬 Mở video</a>}
              {editing ? (
                <div className="space-y-3">
                  <Field label="Liên kết video (YouTube…)"><input className="input" value={draft.videoUrl} onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })} /></Field>
                  <Field label="Nội dung (Markdown)"><textarea className="textarea !min-h-[320px] font-mono" value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} /></Field>
                </div>
              ) : (
                <div ref={scroller} onScroll={onScroll} className="max-h-[60vh] overflow-y-auto pr-2">
                  {cur.content ? <Md text={cur.content} /> : <Empty icon="📄" title="Bài học trống" hint="Bấm ✏️ Sửa để thêm nội dung." />}
                  <div className="h-24" />
                </div>
              )}
              {!editing && (
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                  <button className={`btn ${cur.completed ? "" : "btn-primary"}`} onClick={() => patch({ completed: !cur.completed }, cur.completed ? "Đã bỏ đánh dấu" : "🎉 Hoàn thành bài học! +20 XP")}>{cur.completed ? "↩ Bỏ hoàn thành" : "✅ Đánh dấu hoàn thành"}</button>
                  <Link href={`/tutor?lesson=${cur.id}`} className="btn">🤖 Hỏi gia sư về bài này</Link>
                  <span className="ml-auto text-xs text-muted">{saved}</span>
                </div>
              )}
            </Card>
            <Card title="📝 Ghi chú của tôi" action={<span className="text-xs text-muted">Tự động lưu</span>}>
              <textarea className="textarea !min-h-[140px]" placeholder="Ghi chú trực tiếp trong bài học…" value={note} onChange={(e) => onNote(e.target.value)} />
            </Card>
          </div>
        ) : <Empty icon="📖" title="Chọn một bài học để bắt đầu" />}
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "ai" ? "✨ AI soạn bài giảng" : "Thêm bài học"} wide>
        {modal === "ai" ? (
          <div className="space-y-3">
            <Field label="Chủ đề bài giảng" hint="VD: Hàm số bậc hai, Dao động điều hòa, Câu điều kiện…"><input className="input" value={nl.topic} onChange={(e) => setNl({ ...nl, topic: e.target.value })} /></Field>
            <button className="btn btn-primary w-full" disabled={busy || !nl.topic} onClick={addLesson}>{busy ? "AI đang soạn…" : "Soạn bài giảng"}</button>
          </div>
        ) : (
          <div className="space-y-3">
            <Field label="Tên bài học"><input className="input" value={nl.title} onChange={(e) => setNl({ ...nl, title: e.target.value })} /></Field>
            <Field label="Liên kết video (tuỳ chọn)"><input className="input" value={nl.videoUrl} onChange={(e) => setNl({ ...nl, videoUrl: e.target.value })} placeholder="https://youtu.be/…" /></Field>
            <Field label="Nội dung (Markdown) – hoặc tải PDF/DOCX/PPTX để trích xuất"><textarea className="textarea !min-h-[180px]" value={nl.content} onChange={(e) => setNl({ ...nl, content: e.target.value })} /></Field>
            <input type="file" accept=".pdf,.docx,.pptx,.txt,.md" onChange={importFile} className="block text-sm" />
            <button className="btn btn-primary w-full" disabled={busy || !nl.title} onClick={addLesson}>Thêm bài học</button>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function CoursePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Inner />
    </Suspense>
  );
}
