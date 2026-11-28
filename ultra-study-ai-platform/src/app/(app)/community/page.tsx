"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { post, toLocalInput, todayKey, useLoad } from "@/components/api";
import Board, { type BoardRow as Row } from "@/components/Board";
import PostCard, { KINDS, useMe, type PostRow } from "@/components/PostCard";
import { Card, Empty, Field, Modal, PageHead, Spinner, SubjectChip, Tabs, useToast } from "@/components/ui";
import { SUBJECTS, fmtDuration } from "@/lib/subjects";

type G = { id: number; name: string; description: string; subject: string; members: number; role?: string; inviteCode?: string };
type Contest = { id: number; title: string; examId: number; groupId: number | null; startAt: string; endAt: string; examTitle: string; durationMin: number; groupName: string | null; joined: boolean };
type TabId = "feed" | "groups" | "contests" | "board";

function Inner() {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const [tab, setTab] = useState<TabId>((sp.get("tab") as TabId) || "feed");
  const [kind, setKind] = useState("");
  const feed = useLoad<{ posts: PostRow[] }>(tab === "feed" ? `/api/community?view=feed${kind ? `&kind=${kind}` : ""}` : null);
  const groups = useLoad<{ mine: G[]; discover: G[] }>(tab === "groups" || tab === "feed" ? "/api/community?view=groups" : null);
  const contests = useLoad<{ contests: Contest[] }>(tab === "contests" ? "/api/community?view=contests" : null);
  const board = useLoad<{ board: Row[] }>(tab === "board" ? `/api/community?view=leaderboard&today=${todayKey()}` : null);
  const exams = useLoad<{ exams: { id: number; title: string }[] }>("/api/exams");
  const [sort, setSort] = useState<"xp" | "week" | "score">("xp");
  const [composer, setComposer] = useState({ kind: "post", groupId: "", title: "", body: "", refId: "" });
  const [gm, setGm] = useState(false);
  const [gf, setGf] = useState({ name: "", description: "", subject: "all", isPublic: true });
  const [code, setCode] = useState("");
  const [cb, setCb] = useState<Contest | null>(null);
  const [cboard, setCboard] = useState<{ rank: number; name: string; score: number; durationSec: number }[]>([]);
  const [cm, setCm] = useState(false);
  const [cf, setCf] = useState({ title: "", examId: "", start: toLocalInput(new Date()), end: toLocalInput(new Date(Date.now() + 7 * 86400_000)) });

  async function publish() {
    try {
      await post("/api/community", { action: "post", kind: composer.kind, groupId: composer.groupId || null, title: composer.title, body: composer.body, refId: composer.refId || null });
      setComposer({ ...composer, title: "", body: "", refId: "" });
      feed.reload();
      toast("Đã đăng bài", "ok");
    } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function createGroup() {
    try { const r = await post<{ id: number }>("/api/community", { action: "createGroup", ...gf }); setGm(false); router.push(`/community/groups/${r.id}`); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function join(id?: number, c?: string) {
    try { const r = await post<{ id: number }>("/api/community", { action: "joinGroup", id, code: c }); toast("Đã tham gia nhóm", "ok"); router.push(`/community/groups/${r.id}`); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function joinContest(c: Contest) {
    try { const r = await post<{ attemptId: number }>("/api/exams", { action: "start", examId: c.examId, contestId: c.id }); router.push(`/exams/attempt/${r.attemptId}`); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function showBoard(c: Contest) {
    setCb(c);
    const r = await fetch(`/api/community?view=contest&id=${c.id}`).then((x) => x.json());
    setCboard(r.board ?? []);
  }
  async function createContest() {
    try { await post("/api/community", { action: "createContest", title: cf.title, examId: cf.examId, startAt: new Date(cf.start).toISOString(), endAt: new Date(cf.end).toISOString() }); setCm(false); contests.reload(); toast("Đã tạo cuộc thi", "ok"); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  const now = Date.now();

  return (
    <div>
      <PageHead title="Cộng đồng học tập" icon="👥" desc="Nhóm học tập, hỏi đáp, chia sẻ đề – tài liệu – bài giảng, thi đấu và bảng xếp hạng." action={<div className="flex gap-2"><button className="btn" onClick={() => router.push(`/community/profile/${me?.id ?? ""}`)}>👤 Trang cá nhân</button><button className="btn btn-primary" onClick={() => setGm(true)}>＋ Tạo nhóm</button></div>} />
      <Tabs<TabId> tabs={[{ id: "feed", label: "Bảng tin", icon: "📰" }, { id: "groups", label: "Nhóm học tập", icon: "👥" }, { id: "contests", label: "Thi đấu", icon: "🏁" }, { id: "board", label: "Xếp hạng", icon: "🏆" }]} value={tab} onChange={setTab} />

      {tab === "feed" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Card title="Đăng bài / đặt câu hỏi">
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2"><select className="select" value={composer.kind} onChange={(e) => setComposer({ ...composer, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><select className="select" value={composer.groupId} onChange={(e) => setComposer({ ...composer, groupId: e.target.value })}><option value="">Công khai (toàn cộng đồng)</option>{groups.data?.mine.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div>
                {composer.kind === "exam" && <select className="select" value={composer.refId} onChange={(e) => setComposer({ ...composer, refId: e.target.value })}><option value="">Chọn đề thi để chia sẻ…</option>{exams.data?.exams.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>}
                <input className="input" placeholder="Tiêu đề" value={composer.title} onChange={(e) => setComposer({ ...composer, title: e.target.value })} />
                <textarea className="textarea" placeholder="Nội dung chi tiết…" value={composer.body} onChange={(e) => setComposer({ ...composer, body: e.target.value })} />
                <button className="btn btn-primary" disabled={!composer.title} onClick={publish}>Đăng bài</button>
              </div>
            </Card>
            <div className="flex flex-wrap gap-2"><button className={`chip ${!kind ? "!bg-brand/50" : ""}`} onClick={() => setKind("")}>Tất cả</button>{Object.entries(KINDS).map(([k, l]) => <button key={k} className={`chip ${kind === k ? "!bg-brand/50" : ""}`} onClick={() => setKind(k)}>{l}</button>)}</div>
            {feed.loading || !feed.data ? <Spinner /> : feed.data.posts.length === 0 ? <Empty icon="📰" title="Chưa có bài viết" /> : feed.data.posts.map((p) => <PostCard key={p.id} p={p} me={me} onChange={feed.reload} />)}
          </div>
          <div className="space-y-4">
            <Card title="Nhóm của tôi">{groups.data?.mine.length ? <ul className="space-y-2">{groups.data.mine.map((g) => <li key={g.id}><Link href={`/community/groups/${g.id}`} className="block rounded-xl bg-soft p-2.5 text-sm hover:bg-brand/20"><b>{g.name}</b><br /><span className="text-xs text-muted">{g.members} thành viên</span></Link></li>)}</ul> : <p className="text-sm text-muted">Chưa tham gia nhóm nào.</p>}</Card>
          </div>
        </div>
      )}

      {tab === "groups" && (groups.loading || !groups.data ? <Spinner /> : (
        <div className="space-y-5">
          <Card title="Tham gia bằng mã mời"><div className="flex gap-2"><input className="input" placeholder="Nhập mã mời (VD: A1B2C3D4)" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn btn-primary" disabled={!code} onClick={() => join(undefined, code)}>Tham gia</button></div></Card>
          <div><h2 className="mb-2 font-bold">Nhóm của tôi</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{groups.data.mine.map((g) => <Card key={g.id}><SubjectChip id={g.subject === "all" ? "khac" : g.subject} /><h3 className="mt-1 font-bold">{g.name}</h3><p className="line-clamp-2 text-sm text-muted">{g.description}</p><div className="mt-2 flex items-center justify-between text-xs text-muted"><span>{g.members} thành viên</span><span>{g.role === "owner" ? "👑 Chủ nhóm" : g.role === "mod" ? "🛡 Quản trị" : ""}</span></div><Link href={`/community/groups/${g.id}`} className="btn btn-primary btn-sm mt-3 w-full">Vào nhóm</Link></Card>)}{groups.data.mine.length === 0 && <Empty icon="👥" title="Bạn chưa tham gia nhóm" />}</div></div>
          <div><h2 className="mb-2 font-bold">Khám phá nhóm công khai</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{groups.data.discover.map((g) => <Card key={g.id}><h3 className="font-bold">{g.name}</h3><p className="line-clamp-2 text-sm text-muted">{g.description}</p><div className="mt-2 text-xs text-muted">{g.members} thành viên</div><button className="btn btn-sm mt-3 w-full" onClick={() => join(g.id)}>＋ Tham gia</button></Card>)}{groups.data.discover.length === 0 && <p className="text-sm text-muted">Không còn nhóm công khai nào khác.</p>}</div></div>
        </div>
      ))}

      {tab === "contests" && (contests.loading || !contests.data ? <Spinner /> : (
        <div>
          {me && me.role !== "student" && <div className="mb-3 flex justify-end"><button className="btn btn-primary" onClick={() => setCm(true)}>＋ Tạo cuộc thi toàn hệ thống</button></div>}
          {contests.data.contests.length === 0 ? <Empty icon="🏁" title="Chưa có cuộc thi" hint="Chủ nhóm hoặc giáo viên có thể tạo cuộc thi từ đề thi của mình (vào trang nhóm → Thi đấu)." /> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {contests.data.contests.map((c) => {
                const live = new Date(c.startAt).getTime() <= now && now <= new Date(c.endAt).getTime();
                const upcoming = new Date(c.startAt).getTime() > now;
                return (
                  <Card key={c.id}>
                    <div className="mb-1 flex gap-2"><span className={`chip ${live ? "!bg-ok/30" : upcoming ? "!bg-warn/30" : ""}`}>{live ? "🔴 Đang diễn ra" : upcoming ? "⏳ Sắp diễn ra" : "Đã kết thúc"}</span>{c.groupName && <span className="chip">{c.groupName}</span>}</div>
                    <h3 className="font-bold">{c.title}</h3>
                    <p className="text-sm text-muted">{c.examTitle} • {c.durationMin} phút<br />{new Date(c.startAt).toLocaleString("vi-VN")} → {new Date(c.endAt).toLocaleString("vi-VN")}</p>
                    <div className="mt-3 flex gap-2"><button className="btn btn-primary btn-sm" disabled={!live || c.joined} onClick={() => joinContest(c)}>{c.joined ? "Đã tham gia" : "Tham gia thi"}</button><button className="btn btn-sm" onClick={() => showBoard(c)}>🏆 Bảng điểm</button></div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {tab === "board" && (
        <Card title="🏆 Bảng xếp hạng toàn hệ thống" action={<div className="flex gap-1">{([["xp", "XP"], ["week", "Giờ học tuần"], ["score", "Điểm TB"]] as const).map(([k, l]) => <button key={k} className={`chip ${sort === k ? "!bg-brand/50" : ""}`} onClick={() => setSort(k)}>{l}</button>)}</div>} pad={false}>
          {board.loading || !board.data ? <Spinner /> : <Board rows={board.data.board} sort={sort} />}
        </Card>
      )}

      <Modal open={gm} onClose={() => setGm(false)} title="Tạo nhóm học tập">
        <div className="space-y-3">
          <Field label="Tên nhóm"><input className="input" value={gf.name} onChange={(e) => setGf({ ...gf, name: e.target.value })} /></Field>
          <Field label="Mô tả"><textarea className="textarea" value={gf.description} onChange={(e) => setGf({ ...gf, description: e.target.value })} /></Field>
          <Field label="Môn trọng tâm"><select className="select" value={gf.subject} onChange={(e) => setGf({ ...gf, subject: e.target.value })}><option value="all">Tất cả</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gf.isPublic} onChange={(e) => setGf({ ...gf, isPublic: e.target.checked })} />Nhóm công khai (ai cũng có thể tham gia)</label>
          <button className="btn btn-primary w-full" disabled={gf.name.length < 3} onClick={createGroup}>Tạo nhóm</button>
        </div>
      </Modal>
      <Modal open={cm} onClose={() => setCm(false)} title="Tạo cuộc thi">
        <div className="space-y-3">
          <Field label="Tên cuộc thi"><input className="input" value={cf.title} onChange={(e) => setCf({ ...cf, title: e.target.value })} /></Field>
          <Field label="Đề thi (của bạn)"><select className="select" value={cf.examId} onChange={(e) => setCf({ ...cf, examId: e.target.value })}><option value="">Chọn đề…</option>{exams.data?.exams.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Bắt đầu"><input className="input" type="datetime-local" value={cf.start} onChange={(e) => setCf({ ...cf, start: e.target.value })} /></Field><Field label="Kết thúc"><input className="input" type="datetime-local" value={cf.end} onChange={(e) => setCf({ ...cf, end: e.target.value })} /></Field></div>
          <button className="btn btn-primary w-full" disabled={!cf.examId} onClick={createContest}>Tạo cuộc thi</button>
        </div>
      </Modal>
      <Modal open={Boolean(cb)} onClose={() => setCb(null)} title={`Bảng điểm: ${cb?.title ?? ""}`}>
        {cboard.length === 0 ? <p className="text-sm text-muted">Chưa có ai nộp bài.</p> : <ol className="space-y-2">{cboard.map((r) => <li key={r.rank} className="flex items-center justify-between rounded-xl bg-soft p-2.5 text-sm"><span>#{r.rank} <b>{r.name}</b></span><span><b>{r.score}</b> điểm • {Math.round((r.durationSec ?? 0) / 60)} phút</span></li>)}</ol>}
      </Modal>
    </div>
  );
}

export default function CommunityPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
