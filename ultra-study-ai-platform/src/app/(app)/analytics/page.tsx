"use client";
import Link from "next/link";
import { todayKey, useLoad } from "@/components/api";
import { Bars, Card, Empty, LineChart, Md, Progress, Ring, Spinner, SubjectChip } from "@/components/ui";
import { DAY_NAMES, LEVELS, dayKey, fmtDuration, levelName, subjectOf } from "@/lib/subjects";

type A = {
  scores: { id: number; score: number; title: string; subject: string; at: string }[];
  bySubject: { id: string; avg: number; n: number; best: number }[];
  byLevel: { id: string; total: number; correct: number }[];
  sessions: { day: string; subject: string; seconds: number }[];
  streak: number;
  weak: { topic: string; subject: string; total: number; wrong: number; accuracy: number }[];
  wrongCount: number;
  progress: { id: number; title: string; subject: string; total: number; done: number }[];
  review: { title: string; reason: string; href: string }[];
  goals: { id: number; title: string; current: number; target: number; pct: number }[];
  daily: { todayMinutes: number; goalMinutes: number; pct: number };
};

export default function AnalyticsPage() {
  const today = todayKey();
  const { data, loading } = useLoad<A>(`/api/analytics?today=${today}`);
  if (loading || !data) return <Spinner />;
  const d = data;
  const last7 = Array.from({ length: 7 }, (_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - (6 - i)); return dt; });
  const perDay = last7.map((dt) => ({ label: DAY_NAMES[dt.getDay()], value: Math.round(d.sessions.filter((s) => s.day === dayKey(dt)).reduce((a, s) => a + s.seconds, 0) / 60) }));
  const days30 = Array.from({ length: 30 }, (_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - (29 - i)); return dayKey(dt); });
  const m30 = days30.map((k) => Math.round(d.sessions.filter((s) => s.day === k).reduce((a, s) => a + s.seconds, 0) / 60));
  const avg = d.scores.length ? d.scores.reduce((a, s) => a + s.score, 0) / d.scores.length : 0;
  const week = perDay.reduce((a, b) => a + b.value, 0);
  const prev = d.scores.slice(-6, -3).reduce((a, s) => a + s.score, 0) / Math.max(1, d.scores.slice(-6, -3).length);
  const recent = d.scores.slice(-3).reduce((a, s) => a + s.score, 0) / Math.max(1, d.scores.slice(-3).length);
  const trend = d.scores.length >= 4 ? recent - prev : 0;

  // Báo cáo hằng ngày (tạo từ dữ liệu thật)
  const report = [
    d.daily.todayMinutes > 0 ? `Hôm nay bạn đã học **${d.daily.todayMinutes} phút** (${d.daily.pct}% mục tiêu ${d.daily.goalMinutes} phút).` : `Hôm nay bạn **chưa học** – chỉ cần 25 phút Pomodoro để giữ chuỗi ${d.streak} ngày!`,
    d.scores.length ? `Điểm thi trung bình **${avg.toFixed(2)}**${trend ? (trend > 0 ? `, đang **tăng ${trend.toFixed(1)}** điểm so với các bài trước 📈` : `, đang **giảm ${Math.abs(trend).toFixed(1)}** điểm so với các bài trước – hãy ôn lại các câu sai 📉`) : ""}.` : "Bạn chưa làm bài thi nào – hãy thử một đề trong mục *Trộn đề thi*.",
    d.weak[0] ? `Kiến thức yếu nhất: **${d.weak[0].topic}** (${subjectOf(d.weak[0].subject).name}) – đúng ${d.weak[0].accuracy}%.` : "Chưa phát hiện chủ đề yếu.",
  ];

  return (
    <div className="space-y-4">
      <div className="mb-2"><h1 className="text-2xl font-extrabold md:text-3xl"><span className="mr-2">📊</span><span className="text-grad">Phân tích học tập</span></h1><p className="mt-1 text-sm text-muted">Mọi số liệu được tính từ bài thi, bài học và thời gian học thật của bạn.</p></div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card title="📝 Báo cáo hôm nay">
          <div className="flex items-center gap-4"><Ring value={d.daily.pct} size={110} sub={`${d.daily.todayMinutes}/${d.daily.goalMinutes}p`} /><div className="text-sm"><div>🔥 Chuỗi: <b>{d.streak} ngày</b></div><div>⏱️ Tuần này: <b>{fmtDuration(week * 60)}</b></div><div>❌ Sổ câu sai: <b>{d.wrongCount}</b></div></div></div>
          <ul className="mt-3 space-y-1.5 text-sm">{report.map((r, i) => <li key={i} className="rounded-xl bg-soft p-2.5"><Md text={r} /></li>)}</ul>
        </Card>
        <Card title="🔮 AI dự đoán nội dung cần ôn tập & bài tiếp theo">
          {d.review.length === 0 ? <Empty icon="🎯" title="Chưa đủ dữ liệu" hint="Làm vài bài thi và học một số bài để AI đề xuất chính xác hơn." /> : <ul className="grid gap-2 md:grid-cols-2">{d.review.map((r, i) => <li key={i}><Link href={r.href} className="block rounded-xl border border-line bg-soft p-3 transition hover:border-brand"><b className="text-sm">{r.title}</b><p className="text-xs text-muted">{r.reason}</p></Link></li>)}</ul>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="📈 Biểu đồ điểm số (20 bài gần nhất)">{d.scores.length === 0 ? <Empty icon="📈" title="Chưa có bài thi" /> : <LineChart labels={d.scores.map((_, i) => String(i + 1))} series={[{ name: "Điểm", color: "#22d3ee", points: d.scores.map((s) => s.score) }]} max={10} />}</Card>
        <Card title="⏱️ Thời gian học 7 ngày (phút)"><Bars data={perDay} unit="p" highlight={6} /><div className="mt-3"><LineChart labels={days30.map((k) => k.slice(8))} series={[{ name: "30 ngày", color: "#a78bfa", points: m30 }]} height={110} /></div></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="📚 Theo từng môn">
          {d.bySubject.length === 0 ? <p className="text-sm text-muted">Chưa có dữ liệu.</p> : <ul className="space-y-3">{d.bySubject.map((s) => <li key={s.id}><div className="mb-1 flex justify-between text-sm"><SubjectChip id={s.id} /><span>TB <b>{s.avg}</b> • cao nhất {s.best} • {s.n} bài</span></div><Progress value={s.avg * 10} color={subjectOf(s.id).color} /></li>)}</ul>}
        </Card>
        <Card title="🧠 Độ chính xác theo mức độ">
          <ul className="space-y-3">{LEVELS.map((l) => { const x = d.byLevel.find((b) => b.id === l.id)!; const pct = x.total ? (x.correct / x.total) * 100 : 0; return <li key={l.id}><div className="mb-1 flex justify-between text-sm"><span style={{ color: l.color }}>● {levelName(l.id)}</span><b>{x.total ? `${Math.round(pct)}% (${x.correct}/${x.total})` : "—"}</b></div><Progress value={pct} color={l.color} /></li>; })}</ul>
        </Card>
        <Card title="⚠️ Kiến thức yếu (phân tích câu sai)">
          {d.weak.length === 0 ? <p className="text-sm text-muted">Chưa phát hiện chủ đề yếu 🎉</p> : <ul className="space-y-2">{d.weak.map((w) => <li key={w.topic + w.subject} className="rounded-xl bg-soft p-2.5 text-sm"><div className="flex justify-between"><b>{w.topic}</b><span className="text-bad">{w.accuracy}%</span></div><div className="text-xs text-muted">{subjectOf(w.subject).name} • sai {w.wrong}/{w.total} câu</div></li>)}</ul>}
          <Link href="/tutor" className="btn btn-sm mt-3 w-full">🤖 Nhờ gia sư lập lộ trình ôn</Link>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="🎓 Tiến độ khóa học">
          {d.progress.length === 0 ? <p className="text-sm text-muted">Chưa có khóa học.</p> : <ul className="space-y-3">{d.progress.map((p) => <li key={p.id}><div className="mb-1 flex justify-between text-sm"><Link className="font-semibold hover:underline" href={`/courses/${p.id}`}>{p.title}</Link><span>{p.done}/{p.total}</span></div><Progress value={p.total ? (p.done / p.total) * 100 : 0} color={subjectOf(p.subject).color} /></li>)}</ul>}
        </Card>
        <Card title="🎯 Mục tiêu" action={<Link href="/schedule?tab=goals" className="text-sm text-neon">Quản lý →</Link>}>
          {d.goals.length === 0 ? <p className="text-sm text-muted">Chưa đặt mục tiêu.</p> : <ul className="space-y-3">{d.goals.slice(0, 5).map((g) => <li key={g.id}><div className="mb-1 flex justify-between text-sm"><span>{g.title}</span><b>{g.current}/{g.target}</b></div><Progress value={g.pct} /></li>)}</ul>}
        </Card>
      </div>
    </div>
  );
}
