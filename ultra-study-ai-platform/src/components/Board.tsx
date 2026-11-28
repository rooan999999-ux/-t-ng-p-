"use client";
import Link from "next/link";
import { Avatar } from "./ui";
import { fmtDuration } from "@/lib/subjects";

export type BoardRow = { rank: number; id: number; name: string; avatar: string; xp: number; weekSeconds: number; avgScore: number; exams: number; badges: number };

export default function Board({ rows, sort }: { rows: BoardRow[]; sort: "xp" | "week" | "score" }) {
  const list = [...rows].sort((a, b) => (sort === "xp" ? b.xp - a.xp : sort === "week" ? b.weekSeconds - a.weekSeconds : b.avgScore - a.avgScore));
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <div className="divide-y divide-line">
      {list.map((r, i) => (
        <Link key={r.id} href={`/community/profile/${r.id}`} className="flex items-center gap-3 p-3 hover:bg-soft">
          <span className="w-8 text-center text-lg font-extrabold">{medal[i] ?? i + 1}</span>
          <Avatar name={r.name} color={r.avatar} />
          <span className="flex-1"><b>{r.name}</b><br /><span className="text-xs text-muted">{r.exams} đề • {r.badges} huy hiệu</span></span>
          <span className="text-right text-sm"><b>{sort === "xp" ? `${r.xp} XP` : sort === "week" ? fmtDuration(r.weekSeconds) : r.avgScore.toFixed(2)}</b><br /><span className="text-xs text-muted">{sort === "xp" ? "Điểm kinh nghiệm" : sort === "week" ? "Giờ học tuần này" : "Điểm TB"}</span></span>
        </Link>
      ))}
      {list.length === 0 && <p className="p-4 text-sm text-muted">Chưa có dữ liệu.</p>}
    </div>
  );
}

