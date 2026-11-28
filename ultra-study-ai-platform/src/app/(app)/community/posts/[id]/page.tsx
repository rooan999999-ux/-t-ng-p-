"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { post, timeAgo, useLoad } from "@/components/api";
import PostCard, { useMe, type PostRow } from "@/components/PostCard";
import { Avatar, Card, Spinner, useToast } from "@/components/ui";

type Cm = { id: number; body: string; parentId: number | null; createdAt: string; userId: number; author: string; avatar: string };

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const { data, loading, reload } = useLoad<{ post: PostRow; comments: Cm[] }>(`/api/community?view=post&id=${id}`);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<number | null>(null);
  async function send() {
    try { await post("/api/community", { action: "comment", postId: Number(id), body: text, parentId: reply }); setText(""); setReply(null); reload(); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  if (loading || !data) return <Spinner />;
  const roots = data.comments.filter((c) => !c.parentId);
  const Item = ({ c, depth }: { c: Cm; depth: number }) => (
    <div style={{ marginLeft: depth * 28 }} className="mt-3">
      <div className="flex gap-2"><Avatar name={c.author} color={c.avatar} size={30} /><div className="glass-flat flex-1 p-2.5 text-sm"><Link href={`/community/profile/${c.userId}`} className="font-bold hover:underline">{c.author}</Link> <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span><p className="mt-0.5 whitespace-pre-wrap">{c.body}</p><button className="mt-1 text-xs text-neon" onClick={() => setReply(c.id)}>Trả lời</button></div></div>
      {data.comments.filter((x) => x.parentId === c.id).map((x) => <Item key={x.id} c={x} depth={Math.min(depth + 1, 3)} />)}
    </div>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <button className="btn btn-sm" onClick={() => router.back()}>← Quay lại</button>
      <PostCard p={data.post} me={me} onChange={() => (data.post.userId === me?.id ? reload() : router.push("/community"))} detail />
      {me?.id === data.post.userId && data.post.kind === "question" && <button className="btn" onClick={async () => { await post("/api/community", { action: "solve", postId: data.post.id, solved: !data.post.solved }); reload(); }}>{data.post.solved ? "↩ Bỏ đánh dấu đã giải" : "✔ Đánh dấu đã giải"}</button>}
      <Card title={`Bình luận (${data.comments.length})`}>
        <div className="space-y-2">
          {reply && <div className="text-xs text-muted">Đang trả lời bình luận #{reply} <button className="text-bad" onClick={() => setReply(null)}>✕ Hủy</button></div>}
          <textarea className="textarea" placeholder={data.post.kind === "question" ? "Viết câu trả lời của bạn…" : "Viết bình luận…"} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn btn-primary" disabled={!text.trim()} onClick={send}>Gửi bình luận</button>
        </div>
        {roots.map((c) => <Item key={c.id} c={c} depth={0} />)}
        {roots.length === 0 && <p className="mt-3 text-sm text-muted">Chưa có bình luận nào.</p>}
      </Card>
    </div>
  );
}
