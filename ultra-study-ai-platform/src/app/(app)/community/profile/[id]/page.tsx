"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLoad } from "@/components/api";
import PostCard, { useMe, type PostRow } from "@/components/PostCard";
import { Avatar, Card, Spinner } from "@/components/ui";
import { BADGES, fmtDuration } from "@/lib/subjects";

type Prof = { profile: { id: number; name: string; bio: string; avatar: string; xp: number; grade: number; role: string; createdAt: string }; badges: string[]; studySeconds: number; exams: number; avgScore: number; groups: { id: number; name: string }[]; posts: PostRow[] };

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const { data, loading, reload } = useLoad<Prof>(`/api/community?view=profile&id=${id}`);
  if (loading || !data) return <Spinner />;
  const p = data.profile;
  const level = Math.floor(Math.sqrt(p.xp / 25)) + 1;
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="glass flex flex-wrap items-center gap-5 p-6">
        <Avatar name={p.name} color={p.avatar} size={84} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{p.name}</h1>
          <p className="text-sm text-muted">{p.role === "teacher" ? "Giáo viên" : p.role === "admin" ? "Quản trị viên" : `Học sinh lớp ${p.grade}`} • Tham gia {new Date(p.createdAt).toLocaleDateString("vi-VN")}</p>
          <p className="mt-1 text-sm">{p.bio || "Chưa có giới thiệu."}</p>
        </div>
        {me?.id === p.id && <Link href="/settings" className="btn">✏️ Chỉnh sửa hồ sơ</Link>}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {[["⭐", `Cấp ${level}`, `${p.xp} XP`], ["⏱️", fmtDuration(data.studySeconds), "Tổng giờ học"], ["📝", String(data.exams), "Bài thi đã nộp"], ["🎯", data.avgScore.toFixed(2), "Điểm trung bình"]].map(([i, v, l]) => <Card key={l}><div className="text-2xl">{i}</div><div className="text-xl font-extrabold">{v}</div><div className="text-xs text-muted">{l}</div></Card>)}
      </div>
      <Card title={`🏅 Huy hiệu (${data.badges.filter((b) => !b.startsWith("ch:")).length}/${BADGES.length})`}>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{BADGES.map((b) => { const on = data.badges.includes(b.code); return <div key={b.code} title={b.desc} className={`rounded-xl border border-line p-2 text-center ${on ? "bg-brand/20" : "opacity-35 grayscale"}`}><div className="text-3xl">{b.emoji}</div><div className="text-[11px] font-semibold">{b.name}</div></div>; })}</div>
      </Card>
      <Card title="Nhóm tham gia"><div className="flex flex-wrap gap-2">{data.groups.map((g) => <Link key={g.id} href={`/community/groups/${g.id}`} className="chip">{g.name}</Link>)}{data.groups.length === 0 && <span className="text-sm text-muted">Chưa tham gia nhóm nào</span>}</div></Card>
      {data.posts.length > 0 && <div className="space-y-3"><h2 className="font-bold">Bài viết công khai</h2>{data.posts.map((x) => <PostCard key={x.id} p={x} me={me} onChange={reload} />)}</div>}
    </div>
  );
}
