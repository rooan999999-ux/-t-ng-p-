"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { post, useLoad } from "@/components/api";
import { Card, Empty, Field, Modal, PageHead, Progress, Spinner, Tabs, useToast } from "@/components/ui";
import { GRADES, SUBJECTS, subjectOf } from "@/lib/subjects";

type C = { id: number; title: string; subject: string; grade: number; description: string; tagline: string; total: number; done: number };
type Tpl = { id: string; title: string; subject: string; grade: number; tagline: string; lessons: number; added: boolean };
type Fav = { id: number; title: string; courseId: number; courseTitle: string; subject: string };

export default function CoursesPage() {
  const toast = useToast();
  const [tab, setTab] = useState<"mine" | "templates" | "fav">("mine");
  const mine = useLoad<{ courses: C[] }>("/api/courses");
  const tpl = useLoad<{ templates: Tpl[] }>(tab === "templates" ? "/api/courses?templates=1" : null);
  const fav = useLoad<{ favorites: Fav[] }>(tab === "fav" ? "/api/courses?favorites=1" : null);
  const resume = useLoad<{ resume: { id: number; title: string; courseId: number; progress: number; courseTitle: string } | null }>("/api/courses?resume=1");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", subject: "toan", grade: "11", description: "" });
  const [filter, setFilter] = useState("");

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      await post("/api/courses", { action: "createCourse", ...f });
      toast("Đã tạo khóa học", "ok");
      setOpen(false);
      setF({ title: "", subject: "toan", grade: "11", description: "" });
      mine.reload();
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
  }
  async function addTpl(id: string) {
    try {
      await post("/api/courses", { action: "addTemplate", id });
      toast("Đã thêm khóa học mẫu", "ok");
      tpl.reload();
      mine.reload();
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
  }
  async function del(id: number) {
    if (!confirm("Xóa khóa học và toàn bộ bài học?")) return;
    await post("/api/courses", { action: "deleteCourse", id });
    mine.reload();
  }

  const list = (mine.data?.courses ?? []).filter((c) => !filter || c.subject === filter);

  return (
    <div>
      <PageHead title="Khóa học của tôi" icon="🎓" desc="Tạo khóa học cá nhân, học trực tiếp, ghi chú và tự động lưu tiến độ." action={<button className="btn btn-primary" onClick={() => setOpen(true)}>＋ Tạo khóa học</button>} />
      {resume.data?.resume && (
        <Link href={`/courses/${resume.data.resume.courseId}?lesson=${resume.data.resume.id}`} className="glass mb-4 flex flex-wrap items-center justify-between gap-3 p-4 transition hover:-translate-y-0.5">
          <div>
            <div className="text-xs text-muted">▶ Tiếp tục học từ vị trí đã dừng</div>
            <div className="font-bold">{resume.data.resume.title} <span className="text-sm font-normal text-muted">• {resume.data.resume.courseTitle}</span></div>
          </div>
          <div className="w-40"><Progress value={resume.data.resume.progress} /><div className="mt-1 text-right text-xs text-muted">{resume.data.resume.progress}%</div></div>
        </Link>
      )}
      <Tabs tabs={[{ id: "mine", label: "Khóa của tôi", icon: "📚" }, { id: "templates", label: "Khóa học mẫu", icon: "✨" }, { id: "fav", label: "Bài yêu thích", icon: "❤️" }]} value={tab} onChange={setTab} />

      {tab === "mine" && (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <button className={`chip ${!filter ? "!bg-brand/40" : ""}`} onClick={() => setFilter("")}>Tất cả</button>
            {SUBJECTS.slice(0, 10).map((s) => <button key={s.id} className={`chip ${filter === s.id ? "!bg-brand/40" : ""}`} onClick={() => setFilter(s.id)}>{s.emoji} {s.name}</button>)}
          </div>
          {mine.loading ? <Spinner /> : list.length === 0 ? (
            <Empty icon="🎓" title="Chưa có khóa học" hint="Tạo khóa học riêng hoặc thêm khóa học mẫu có sẵn bài giảng." action={<button className="btn btn-primary" onClick={() => setTab("templates")}>Xem khóa học mẫu</button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => {
                const s = subjectOf(c.subject);
                const pct = c.total ? (c.done / c.total) * 100 : 0;
                return (
                  <div key={c.id} className="glass overflow-hidden">
                    <div className="relative p-4 text-white" style={{ background: s.grad }}>
                      <div className="absolute right-3 top-1 text-6xl opacity-30">{s.emoji}</div>
                      <div className="text-xs opacity-90">{s.name} • Lớp {c.grade}</div>
                      <h3 className="mt-1 text-xl font-extrabold">{c.title}</h3>
                      <p className="text-sm opacity-90">{c.tagline || c.description || "Khóa học cá nhân"}</p>
                    </div>
                    <div className="p-4">
                      <div className="mb-1 flex justify-between text-xs text-muted"><span>{c.done}/{c.total} bài hoàn thành</span><span>{Math.round(pct)}%</span></div>
                      <Progress value={pct} />
                      <div className="mt-3 flex gap-2">
                        <Link href={`/courses/${c.id}`} className="btn btn-primary flex-1">▶ Học ngay</Link>
                        <button className="btn btn-danger" onClick={() => del(c.id)} aria-label="Xóa khóa học">🗑</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "templates" && (tpl.loading || !tpl.data ? <Spinner /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tpl.data.templates.map((t) => {
            const s = subjectOf(t.subject);
            return (
              <Card key={t.id} pad={false}>
                <div className="p-4 text-white" style={{ background: s.grad, borderRadius: "18px 18px 0 0" }}>
                  <div className="text-xs opacity-90">{s.emoji} {s.name} • Lớp {t.grade}</div>
                  <h3 className="text-lg font-extrabold">{t.title}</h3>
                  <p className="text-sm opacity-90">{t.tagline}</p>
                </div>
                <div className="flex items-center justify-between p-4">
                  <span className="text-sm text-muted">{t.lessons} bài giảng</span>
                  <button className="btn btn-primary btn-sm" disabled={t.added} onClick={() => addTpl(t.id)}>{t.added ? "✓ Đã thêm" : "＋ Thêm khóa học"}</button>
                </div>
              </Card>
            );
          })}
        </div>
      ))}

      {tab === "fav" && (fav.loading || !fav.data ? <Spinner /> : fav.data.favorites.length === 0 ? <Empty icon="❤️" title="Chưa có bài học yêu thích" hint="Bấm biểu tượng ❤️ trong bài học để lưu lại." /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {fav.data.favorites.map((l) => (
            <Link key={l.id} href={`/courses/${l.courseId}?lesson=${l.id}`} className="glass flex items-center gap-3 p-4">
              <span className="text-2xl">{subjectOf(l.subject).emoji}</span>
              <span><b>{l.title}</b><br /><span className="text-xs text-muted">{l.courseTitle}</span></span>
            </Link>
          ))}
        </div>
      ))}

      <Modal open={open} onClose={() => setOpen(false)} title="Tạo khóa học mới">
        <form onSubmit={create} className="space-y-3">
          <Field label="Tên khóa học"><input className="input" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="VD: Ôn thi giữa kỳ Toán 11" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Môn học"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>)}</select></Field>
            <Field label="Lớp"><select className="select" value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></Field>
          </div>
          <Field label="Mô tả"><textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <button className="btn btn-primary w-full">Tạo khóa học</button>
        </form>
      </Modal>
    </div>
  );
}
