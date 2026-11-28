"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, post, timeAgo, todayKey, toLocalInput, useLoad } from "@/components/api";
import PostCard, { KINDS, useMe, type PostRow } from "@/components/PostCard";
import { Avatar, Card, Empty, Field, Modal, Spinner, SubjectChip, Tabs, useToast } from "@/components/ui";
import Board from "@/components/Board";

type Msg = { id: number; body: string; createdAt: string; userId: number; author: string; avatar: string };
type GroupData = {
  group: { id: number; name: string; description: string; subject: string; inviteCode?: string; ownerId: number };
  member: { role: string } | null;
  members: { id: number; name: string; avatar: string; xp: number; role: string }[];
  posts: PostRow[];
  contests: { id: number; title: string; examId: number; startAt: string; endAt: string; examTitle: string }[];
};
type TabId = "posts" | "chat" | "members" | "contests" | "board";

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const { data, loading, reload } = useLoad<GroupData>(`/api/community?view=group&id=${id}`);
  const [tab, setTab] = useState<TabId>("posts");
  const [c, setC] = useState({ kind: "post", title: "", body: "" });
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const last = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const board = useLoad<{ board: { rank: number; id: number; name: string; avatar: string; xp: number; weekSeconds: number; avgScore: number; exams: number; badges: number }[] }>(tab === "board" ? `/api/community?view=leaderboard&groupId=${id}&today=${todayKey()}` : null);
  const exams = useLoad<{ exams: { id: number; title: string }[] }>(tab === "contests" ? "/api/exams" : null);
  const [cm, setCm] = useState(false);
  const [cf, setCf] = useState({ title: "", examId: "", start: toLocalInput(new Date()), end: toLocalInput(new Date(Date.now() + 3 * 86400_000)) });
  const [sort, setSort] = useState<"xp" | "week" | "score">("xp");
  const isMember = Boolean(data?.member);

  // chat thời gian thực: truy vấn định kỳ các tin nhắn mới
  useEffect(() => {
    if (tab !== "chat" || !isMember) return;
    let stop = false;
    last.current = 0;
    setMsgs([]);
    const pull = async () => {
      try {
        const r = await api<{ messages: Msg[] }>(`/api/community?view=messages&groupId=${id}&after=${last.current}`);
        if (stop || r.messages.length === 0) return;
        last.current = r.messages[r.messages.length - 1].id;
        setMsgs((m) => [...m, ...r.messages]);
      } catch {}
    };
    pull();
    const iv = setInterval(pull, 2500);
    return () => { stop = true; clearInterval(iv); };
  }, [tab, id, isMember]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const t = text;
    setText("");
    try { await post("/api/community", { action: "sendMessage", groupId: Number(id), body: t }); const r = await api<{ messages: Msg[] }>(`/api/community?view=messages&groupId=${id}&after=${last.current}`); if (r.messages.length) { last.current = r.messages[r.messages.length - 1].id; setMsgs((m) => [...m, ...r.messages]); } } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
  }
  async function publish() {
    try { await post("/api/community", { action: "post", groupId: Number(id), ...c }); setC({ ...c, title: "", body: "" }); reload(); } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
  }
  async function join() { try { await post("/api/community", { action: "joinGroup", id: Number(id) }); reload(); } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); } }
  async function leave() { if (!confirm("Rời nhóm này?")) return; try { await post("/api/community", { action: "leaveGroup", id: Number(id) }); router.push("/community?tab=groups"); } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); } }
  async function kick(uid: number) { if (!confirm("Xóa thành viên khỏi nhóm?")) return; await post("/api/community", { action: "kick", groupId: Number(id), userId: uid }); reload(); }
  async function createContest() {
    try { await post("/api/community", { action: "createContest", groupId: Number(id), title: cf.title, examId: cf.examId, startAt: new Date(cf.start).toISOString(), endAt: new Date(cf.end).toISOString() }); setCm(false); reload(); toast("Đã tạo cuộc thi và thông báo cho thành viên", "ok"); } catch (x) { toast(x instanceof Error ? x.message : "Lỗi", "err"); }
  }
  async function invite() {
    const code = data?.group.inviteCode;
    if (!code) return;
    const text = `Tham gia nhóm "${data.group.name}" trên Ultra Study AI! Mã mời: ${code} – ${window.location.origin}/community?tab=groups`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Đã sao chép lời mời", "ok"); } } catch {}
  }

  if (loading || !data) return <Spinner />;
  const g = data.group;
  const canManage = data.member?.role === "owner" || data.member?.role === "mod" || me?.role === "admin";
  const canContest = canManage || (data.member && me?.role !== "student");

  return (
    <div>
      <div className="glass mb-4 flex flex-wrap items-center gap-4 p-5">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-3xl">👥</span>
        <div className="min-w-0 flex-1">
          <Link href="/community?tab=groups" className="text-xs text-neon">← Nhóm học tập</Link>
          <h1 className="text-2xl font-extrabold">{g.name}</h1>
          <p className="text-sm text-muted">{g.description}</p>
          <div className="mt-1 flex flex-wrap gap-2"><SubjectChip id={g.subject === "all" ? "khac" : g.subject} /><span className="chip">{data.members.length} thành viên</span>{g.inviteCode && <span className="chip">Mã mời: <b>{g.inviteCode}</b></span>}</div>
        </div>
        <div className="flex gap-2">{isMember ? <><button className="btn btn-primary" onClick={invite}>✉️ Mời bạn bè</button>{data.member?.role !== "owner" && <button className="btn" onClick={leave}>Rời nhóm</button>}</> : <button className="btn btn-primary" onClick={join}>＋ Tham gia nhóm</button>}</div>
      </div>
      {!isMember ? <Empty icon="🔒" title="Hãy tham gia nhóm để xem bài viết và trò chuyện" action={<button className="btn btn-primary" onClick={join}>Tham gia ngay</button>} /> : (
        <>
          <Tabs<TabId> tabs={[{ id: "posts", label: "Bảng tin", icon: "📰" }, { id: "chat", label: "Phòng thảo luận", icon: "💬" }, { id: "members", label: "Thành viên", icon: "👥" }, { id: "contests", label: "Thi đấu", icon: "🏁" }, { id: "board", label: "Xếp hạng nhóm", icon: "🏆" }]} value={tab} onChange={setTab} />
          {tab === "posts" && (
            <div className="mx-auto max-w-3xl space-y-4">
              <Card title="Chia sẻ với nhóm"><div className="space-y-2"><select className="select" value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><input className="input" placeholder="Tiêu đề" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /><textarea className="textarea" placeholder="Nội dung…" value={c.body} onChange={(e) => setC({ ...c, body: e.target.value })} /><button className="btn btn-primary" disabled={!c.title} onClick={publish}>Đăng</button></div></Card>
              {data.posts.map((p) => <PostCard key={p.id} p={p} me={me} onChange={reload} />)}
              {data.posts.length === 0 && <Empty icon="📰" title="Chưa có bài viết" />}
            </div>
          )}
          {tab === "chat" && (
            <Card pad={false} className="mx-auto flex h-[65vh] max-w-3xl flex-col">
              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted">Hãy là người đầu tiên nhắn tin 👋</p>}
                {msgs.map((m) => { const mine = m.userId === me?.id; return (
                  <div key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                    <Avatar name={m.author} color={m.avatar} size={30} />
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white" : "glass-flat"}`}>{!mine && <div className="text-xs font-bold text-neon">{m.author}</div>}<span className="whitespace-pre-wrap">{m.body}</span><div className="mt-0.5 text-[10px] opacity-60">{timeAgo(m.createdAt)}</div></div>
                  </div>); })}
                <div ref={end} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-line p-3"><input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nhập tin nhắn…" aria-label="Tin nhắn" /><button className="btn btn-primary">Gửi ➤</button></form>
            </Card>
          )}
          {tab === "members" && (
            <Card pad={false}><div className="divide-y divide-line">{data.members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 p-3"><Avatar name={m.name} color={m.avatar} /><Link href={`/community/profile/${m.id}`} className="flex-1 font-bold hover:underline">{m.name}<span className="ml-2 text-xs font-normal text-muted">{m.role === "owner" ? "👑 Chủ nhóm" : m.role === "mod" ? "🛡 Quản trị" : ""}</span></Link><span className="text-sm text-muted">{m.xp} XP</span>{canManage && m.role !== "owner" && m.id !== me?.id && <button className="btn btn-danger btn-sm" onClick={() => kick(m.id)}>Xóa</button>}</div>))}</div></Card>
          )}
          {tab === "contests" && (
            <div className="space-y-3">
              {canContest && <div className="flex justify-end"><button className="btn btn-primary" onClick={() => setCm(true)}>＋ Tạo cuộc thi cho nhóm</button></div>}
              {data.contests.length === 0 ? <Empty icon="🏁" title="Nhóm chưa có cuộc thi" hint={canContest ? "Tạo cuộc thi từ một đề thi của bạn." : "Chủ nhóm hoặc giáo viên có thể tạo cuộc thi."} /> : <div className="grid gap-3 sm:grid-cols-2">{data.contests.map((k) => <Card key={k.id}><h3 className="font-bold">{k.title}</h3><p className="text-sm text-muted">{k.examTitle}<br />{new Date(k.startAt).toLocaleString("vi-VN")} → {new Date(k.endAt).toLocaleString("vi-VN")}</p><Link className="btn btn-primary btn-sm mt-3" href="/community?tab=contests">Xem & tham gia</Link></Card>)}</div>}
            </div>
          )}
          {tab === "board" && <Card title="🏆 Thành tích của nhóm" action={<div className="flex gap-1">{([["xp", "XP"], ["week", "Giờ học tuần"], ["score", "Điểm TB"]] as const).map(([k, l]) => <button key={k} className={`chip ${sort === k ? "!bg-brand/50" : ""}`} onClick={() => setSort(k)}>{l}</button>)}</div>} pad={false}>{board.loading || !board.data ? <Spinner /> : <Board rows={board.data.board} sort={sort} />}</Card>}
        </>
      )}
      <Modal open={cm} onClose={() => setCm(false)} title="Tạo cuộc thi cho nhóm">
        <div className="space-y-3">
          <Field label="Tên cuộc thi"><input className="input" value={cf.title} onChange={(e) => setCf({ ...cf, title: e.target.value })} /></Field>
          <Field label="Đề thi (của bạn)"><select className="select" value={cf.examId} onChange={(e) => setCf({ ...cf, examId: e.target.value })}><option value="">Chọn đề…</option>{exams.data?.exams.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Bắt đầu"><input className="input" type="datetime-local" value={cf.start} onChange={(e) => setCf({ ...cf, start: e.target.value })} /></Field><Field label="Kết thúc"><input className="input" type="datetime-local" value={cf.end} onChange={(e) => setCf({ ...cf, end: e.target.value })} /></Field></div>
          <button className="btn btn-primary w-full" disabled={!cf.examId} onClick={createContest}>Tạo cuộc thi</button>
        </div>
      </Modal>
    </div>
  );
}
