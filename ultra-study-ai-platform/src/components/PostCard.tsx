"use client";
import Link from "next/link";
import { post, timeAgo, useLoad } from "./api";
import { Avatar, useToast } from "./ui";

export type PostRow = { id: number; kind: string; title: string; body: string; refId: number | null; likes: number; solved: boolean; createdAt: string; groupId: number | null; userId: number; author: string; avatar: string; groupName: string | null; comments: number; liked: boolean };
export type Me = { id: number; name: string; role: string; avatar: string };

export function useMe(): Me | null {
  const { data } = useLoad<{ user: Me | null }>("/api/auth");
  return data?.user ?? null;
}

const KIND: Record<string, string> = { post: "💬 Bài viết", question: "❓ Câu hỏi", doc: "📄 Tài liệu", exam: "📝 Đề thi", lecture: "🎓 Bài giảng" };
export const KINDS = KIND;

export default function PostCard({ p, me, onChange, detail = false }: { p: PostRow; me: Me | null; onChange: () => void; detail?: boolean }) {
  const toast = useToast();
  async function like() { await post("/api/community", { action: "like", postId: p.id }); onChange(); }
  async function del() {
    if (!confirm("Xóa bài viết này?")) return;
    try { await post("/api/community", { action: "deletePost", id: p.id }); onChange(); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function takeExam() {
    if (!p.refId) return;
    try {
      const r = await post<{ attemptId: number }>("/api/exams", { action: "start", examId: p.refId });
      window.location.href = `/exams/attempt/${r.attemptId}`;
    } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  return (
    <article className="glass p-4">
      <header className="mb-2 flex items-center gap-3">
        <Link href={`/community/profile/${p.userId}`}><Avatar name={p.author} color={p.avatar} /></Link>
        <div className="min-w-0 flex-1 text-sm">
          <Link href={`/community/profile/${p.userId}`} className="font-bold hover:underline">{p.author}</Link>
          <div className="text-xs text-muted">{timeAgo(p.createdAt)}{p.groupName && <> • <Link className="text-neon" href={`/community/groups/${p.groupId}`}>{p.groupName}</Link></>}</div>
        </div>
        <span className="chip">{KIND[p.kind] ?? p.kind}</span>
        {p.solved && <span className="chip !bg-ok/30">✔ Đã giải</span>}
      </header>
      <Link href={`/community/posts/${p.id}`} className="block"><h3 className="text-lg font-bold">{p.title}</h3></Link>
      {p.body && <p className={`mt-1 whitespace-pre-wrap text-sm text-muted ${detail ? "" : "line-clamp-4"}`}>{p.body}</p>}
      {p.kind === "exam" && p.refId && <button className="btn btn-primary btn-sm mt-2" onClick={takeExam}>▶ Làm đề này</button>}
      <footer className="mt-3 flex items-center gap-2 text-sm">
        <button className={`btn btn-sm ${p.liked ? "!border-bad !text-bad" : ""}`} onClick={like}>{p.liked ? "❤️" : "🤍"} {p.likes}</button>
        <Link href={`/community/posts/${p.id}`} className="btn btn-sm">💬 {p.comments}</Link>
        {me && (me.id === p.userId || me.role === "admin") && <button className="btn btn-danger btn-sm ml-auto" onClick={del}>🗑</button>}
      </footer>
    </article>
  );
}
