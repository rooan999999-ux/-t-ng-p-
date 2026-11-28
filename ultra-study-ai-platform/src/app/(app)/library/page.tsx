"use client";
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { api, post, useLoad } from "@/components/api";
import { Card, Empty, Field, Md, Modal, PageHead, Spinner, SubjectChip, useToast } from "@/components/ui";
import { SUBJECTS } from "@/lib/subjects";

type Doc = { id: number; title: string; kind: string; subject: string; grade: number | null; sourceUrl: string; sourceName: string; license: string; snippet: string; shared: boolean; createdAt: string; size: number };

const ICON: Record<string, string> = { pdf: "📕", docx: "📘", pptx: "📙", link: "🔗", text: "📄", video: "🎬", book: "📚" };

export default function LibraryPage() {
  const toast = useToast();
  const [subject, setSubject] = useState("");
  const [term, setTerm] = useState("");
  const { data, loading, reload } = useLoad<{ documents: Doc[] }>(`/api/library?subject=${subject}&q=${encodeURIComponent(term)}`);
  const [view, setView] = useState<{ title: string; content: string } | null>(null);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ title: "", subject: "khac", content: "" });
  const [up, setUp] = useState({ subject: "khac", busy: false });
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUp((u) => ({ ...u, busy: true }));
    const fd = new FormData();
    fd.append("file", file);
    fd.append("save", "1");
    fd.append("subject", up.subject);
    try {
      const r = await api<{ chars: number; name: string }>("/api/upload", { method: "POST", body: fd });
      toast(`Đã tải "${r.name}" (${r.chars.toLocaleString()} ký tự)`, "ok");
      reload();
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
    setUp((u) => ({ ...u, busy: false }));
    if (fileRef.current) fileRef.current.value = "";
  }
  async function saveText(e: FormEvent) {
    e.preventDefault();
    try {
      await post("/api/library", { action: "add", ...f });
      setAdd(false);
      setF({ title: "", subject: "khac", content: "" });
      reload();
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
  }
  async function open(id: number) {
    const r = await api<{ document: { title: string; content: string; snippet: string; sourceUrl: string } }>(`/api/library?id=${id}`);
    setView({ title: r.document.title, content: r.document.content || `*Tài liệu này chỉ lưu liên kết.*\n\n${r.document.snippet}\n\n${r.document.sourceUrl}` });
  }
  async function del(id: number) {
    if (!confirm("Xóa tài liệu này?")) return;
    await post("/api/library", { action: "delete", id });
    reload();
  }
  async function share(d: Doc) {
    await post("/api/library", { action: "share", id: d.id, shared: !d.shared });
    reload();
  }

  return (
    <div>
      <PageHead title="Kho tài liệu" icon="🗃️" desc="Tải PDF, DOCX, PPTX hoặc nhập từ kết quả tìm kiếm – dùng để hỏi gia sư, tạo đề, tạo slide và flashcard." action={<div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setAdd(true)}>＋ Dán văn bản</button><label className={`btn btn-primary cursor-pointer ${up.busy ? "opacity-60" : ""}`}>{up.busy ? "Đang đọc…" : "⬆ Tải tệp lên"}<input ref={fileRef} type="file" hidden accept=".pdf,.docx,.pptx,.txt,.md" onChange={upload} /></label></div>} />
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_200px]">
        <input className="input" placeholder="Tìm trong kho…" value={term} onChange={(e) => setTerm(e.target.value)} />
        <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Tất cả môn</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select className="select" value={up.subject} onChange={(e) => setUp({ ...up, subject: e.target.value })} title="Môn của tệp sắp tải lên">{SUBJECTS.map((s) => <option key={s.id} value={s.id}>Tải lên: {s.name}</option>)}</select>
      </div>
      {loading ? <Spinner /> : !data || data.documents.length === 0 ? <Empty icon="🗃️" title="Kho tài liệu trống" hint="Tải tệp lên hoặc dùng AI Tìm kiếm để nhập tài liệu công khai." action={<Link className="btn btn-primary" href="/search">🔎 Tìm tài liệu</Link>} /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.documents.map((d) => (
            <Card key={d.id}>
              <div className="flex items-start gap-3">
                <span className="text-3xl">{ICON[d.kind] ?? "📄"}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold">{d.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted"><SubjectChip id={d.subject} /><span>{d.kind.toUpperCase()}</span>{d.size > 0 && <span>{(d.size / 1000).toFixed(1)}k ký tự</span>}{d.shared && <span className="chip !bg-ok/20">Đã chia sẻ</span>}</div>
                  {d.sourceName && <div className="mt-1 text-xs text-muted">Nguồn: {d.sourceName}{d.license ? ` • ${d.license}` : ""}</div>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button className="btn btn-sm" onClick={() => open(d.id)}>👁 Xem</button>
                {d.size > 0 && <><Link className="btn btn-sm" href={`/tutor?doc=${d.id}`}>🤖 Hỏi AI</Link><Link className="btn btn-sm" href={`/exams?tab=create&doc=${d.id}`}>📝 Tạo đề</Link><Link className="btn btn-sm" href={`/slides?doc=${d.id}`}>🖥️ Slide</Link><Link className="btn btn-sm" href={`/tools?tab=flash&doc=${d.id}`}>🃏 Flashcard</Link></>}
                {d.sourceUrl && <a className="btn btn-sm" href={d.sourceUrl} target="_blank" rel="noopener noreferrer">↗ Nguồn</a>}
                <button className="btn btn-sm" onClick={() => share(d)}>{d.shared ? "🔒 Ngừng chia sẻ" : "🌐 Chia sẻ"}</button>
                <button className="btn btn-danger btn-sm" onClick={() => del(d.id)}>🗑</button>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={Boolean(view)} onClose={() => setView(null)} title={view?.title ?? ""} wide>
        <div className="max-h-[65vh] overflow-y-auto whitespace-pre-wrap text-sm">{view && (view.content.length > 20000 ? view.content.slice(0, 20000) + "\n\n… (đã rút gọn khi hiển thị)" : <Md text={view.content} />)}</div>
      </Modal>
      <Modal open={add} onClose={() => setAdd(false)} title="Thêm tài liệu từ văn bản" wide>
        <form onSubmit={saveText} className="space-y-3">
          <Field label="Tiêu đề"><input className="input" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Môn học"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Nội dung"><textarea className="textarea !min-h-[220px]" required value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} /></Field>
          <button className="btn btn-primary w-full">Lưu vào kho</button>
        </form>
      </Modal>
    </div>
  );
}
