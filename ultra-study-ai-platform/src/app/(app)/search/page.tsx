"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { api, post } from "@/components/api";
import { Card, ErrorBox, Modal, PageHead, Spinner, useToast } from "@/components/ui";
import { SUBJECTS } from "@/lib/subjects";

type Item = { id: string; title: string; url: string; source: string; kind: string; snippet: string; license: string; live: boolean };
type Res = { parsed: { type: string; subject: string | null; grade: number | null; year: string | null; term: string | null; summary: string[] }; items: Item[]; notice: string };

const EXAMPLES = ["Đề thi cuối kỳ 1 Toán lớp 11", "Đề thi tốt nghiệp THPT 2025 môn Vật lý", "Bài giảng hình học không gian lớp 11", "Bài tập chương dao động cơ lớp 12", "Sách tham khảo Hóa học 12", "Lời giải đề thi giữa kỳ 2 Sinh 10"];
const KIND: Record<string, string> = { link: "🔗 Trang web", video: "🎬 Video", book: "📚 Sách", pdf: "📄 PDF", text: "📖 Bài viết" };

function Inner() {
  const sp = useSearchParams();
  const toast = useToast();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [res, setRes] = useState<Res | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [kind, setKind] = useState("");
  const [imp, setImp] = useState<Item | null>(null);
  const [subject, setSubject] = useState("khac");
  const [fetchContent, setFetchContent] = useState(false);

  const run = useCallback(async (term: string) => {
    if (term.trim().length < 2) return;
    setLoading(true);
    setErr("");
    try {
      const r = await api<Res>(`/api/search?q=${encodeURIComponent(term)}`);
      setRes(r);
      if (r.parsed.subject) setSubject(r.parsed.subject);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = sp.get("q");
    if (t) {
      setQ(t);
      run(t);
    }
  }, [sp, run]);

  function submit(e: FormEvent) {
    e.preventDefault();
    run(q);
  }

  async function doImport() {
    if (!imp) return;
    try {
      const r = await post<{ note: string; imported: number }>("/api/search", { title: imp.title, url: imp.url, source: imp.source, kind: imp.kind, snippet: imp.snippet, license: imp.license, subject, grade: res?.parsed.grade ?? null, fetchContent });
      toast(r.imported ? `Đã nhập ${r.imported.toLocaleString()} ký tự vào kho học tập` : r.note || "Đã lưu liên kết vào kho học tập", r.note && !r.imported ? "info" : "ok");
      setImp(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
  }

  const items = (res?.items ?? []).filter((i) => !kind || i.kind === kind);

  return (
    <div>
      <PageHead title="AI Tìm kiếm tài liệu" icon="🔎" desc="Tìm đề thi, bài giảng, sách và lời giải từ nguồn công khai. Kết quả luôn dẫn về trang gốc." />
      <form onSubmit={submit} className="glass mb-4 flex flex-col gap-2 p-3 sm:flex-row">
        <input className="input !text-base" value={q} onChange={(e) => setQ(e.target.value)} placeholder="VD: Đề thi cuối kỳ 1 Toán lớp 11" aria-label="Từ khóa" />
        <button className="btn btn-primary !px-8" disabled={loading}>{loading ? "Đang tìm…" : "🔎 Tìm kiếm"}</button>
      </form>
      <div className="mb-4 flex flex-wrap gap-2">{EXAMPLES.map((e) => <button key={e} className="chip" onClick={() => { setQ(e); run(e); }}>{e}</button>)}</div>
      <ErrorBox msg={err} />
      {loading && <Spinner label="AI đang phân tích và tìm nguồn…" />}
      {res && !loading && (
        <>
          <Card className="mb-4" title="🧠 AI hiểu yêu cầu của bạn">
            <div className="flex flex-wrap gap-2">{res.parsed.summary.map((s) => <span key={s} className="chip">{s}</span>)}</div>
            <p className="mt-2 text-xs text-muted">{res.notice}</p>
          </Card>
          <div className="mb-3 flex flex-wrap gap-2">
            <button className={`chip ${!kind ? "!bg-brand/40" : ""}`} onClick={() => setKind("")}>Tất cả ({res.items.length})</button>
            {Object.entries(KIND).map(([k, l]) => res.items.some((i) => i.kind === k) && <button key={k} className={`chip ${kind === k ? "!bg-brand/40" : ""}`} onClick={() => setKind(k)}>{l}</button>)}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {items.map((i) => (
              <article key={i.id} className="glass p-4">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted"><span className="chip">{KIND[i.kind] ?? i.kind}</span><span>{i.source}</span>{i.live && <span className="chip !bg-ok/20">Kết quả trực tiếp</span>}</div>
                <h3 className="font-bold">{i.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-muted">{i.snippet}</p>
                <p className="mt-1 text-[11px] text-muted">Giấy phép: {i.license}</p>
                <div className="mt-3 flex gap-2">
                  <a href={i.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Mở nguồn ↗</a>
                  <button className="btn btn-sm" onClick={() => { setImp(i); setFetchContent(false); }}>📥 Nhập vào kho</button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      <Modal open={Boolean(imp)} onClose={() => setImp(null)} title="Nhập vào kho học tập">
        {imp && (
          <div className="space-y-3 text-sm">
            <p><b>{imp.title}</b><br /><span className="text-muted break-all">{imp.url}</span></p>
            <label className="block">Môn học<select className="select mt-1" value={subject} onChange={(e) => setSubject(e.target.value)}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="flex items-start gap-2"><input type="checkbox" checked={fetchContent} onChange={(e) => setFetchContent(e.target.checked)} className="mt-1" /><span>Tải nội dung văn bản từ trang này để học offline và hỏi gia sư. <span className="text-muted">Hệ thống tuân thủ robots.txt và chỉ dùng cho học tập cá nhân. Hãy chắc chắn bạn có quyền sử dụng tài liệu.</span></span></label>
            <button className="btn btn-primary w-full" onClick={doImport}>Xác nhận nhập</button>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
