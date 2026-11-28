"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { post, todayKey, useLoad } from "@/components/api";
import { useTimer } from "@/components/Timer";
import { Bars, Card, Md, Progress, Ring, Spinner, SubjectChip, useToast } from "@/components/ui";
import { DAY_NAMES, fmtDuration, subjectOf } from "@/lib/subjects";

type Dash = {
  week: { day: string; kind: string; seconds: number }[];
  streak: number;
  courses: { id: number; title: string; subject: string; grade: number; tagline: string; total: number; done: number }[];
  templates: { id: string; title: string; subject: string; tagline: string; lessons: number }[];
  lessons: { total: number; done: number };
  exams: { count: number; avg: number };
  upcoming: { id: number; title: string; subject: string; startAt: string; endAt: string }[];
  groups: { id: number; name: string; description: string; members: number }[];
  myExams: { id: number; title: string; durationMin: number; subject: string; count: number }[];
  unread: number;
  goalMin: number;
  userName: string;
  badges: number;
  rank: number;
  weak: { topic: string; accuracy: number }[];
  resume: { id: number; title: string; courseId: number; progress: number; courseTitle: string } | null;
  ai: boolean;
};

const QUICK = [
  { href: "/courses", t: "Học bài giảng", s: "Trực tuyến", i: "▶️", g: "linear-gradient(135deg,#1d4ed8,#3b82f6)" },
  { href: "/search", t: "Tìm tài liệu", s: "Toàn mạng", i: "🔎", g: "linear-gradient(135deg,#047857,#22c55e)" },
  { href: "/exams", t: "Trộn đề thi", s: "AI", i: "📝", g: "linear-gradient(135deg,#6d28d9,#a855f7)" },
  { href: "/lab", t: "Mô phỏng 3D", s: "Kiến thức", i: "🧊", g: "linear-gradient(135deg,#c2410c,#f97316)" },
  { href: "/slides", t: "Tạo Slide", s: "Thuyết trình", i: "🖥️", g: "linear-gradient(135deg,#0369a1,#22d3ee)" },
  { href: "/community", t: "Nhóm học tập", s: "Cùng tiến bộ", i: "👥", g: "linear-gradient(135deg,#be185d,#f43f5e)" },
];

export default function Dashboard() {
  const today = todayKey();
  const { data, loading, reload } = useLoad<Dash>(`/api/dashboard?today=${today}`);
  const T = useTimer();
  const toast = useToast();
  const [msg, setMsg] = useState("");
  const [chat, setChat] = useState<{ q: string; a: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading || !data) return <Spinner />;
  const d = data;

  const todayRows = d.week.filter((w) => w.day === today);
  const sec = (f: (k: string) => boolean) => todayRows.filter((r) => f(r.kind)).reduce((a, r) => a + r.seconds, 0);
  const examSec = sec((k) => k === "exam");
  const studySec = sec((k) => k !== "exam");
  const totalMin = (examSec + studySec) / 60;
  const pct = Math.min(100, Math.round((totalMin / d.goalMin) * 100));

  const week: { label: string; value: number; value2: number }[] = [];
  const base = new Date();
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(base);
    dt.setDate(dt.getDate() - i);
    const key = todayKey().slice(0, 0) + `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const rows = d.week.filter((w) => w.day === key);
    week.push({ label: DAY_NAMES[dt.getDay()], value: Math.round(rows.filter((r) => r.kind !== "exam").reduce((a, r) => a + r.seconds, 0) / 60), value2: Math.round(rows.filter((r) => r.kind === "exam").reduce((a, r) => a + r.seconds, 0) / 60) });
  }

  async function addTemplate(id: string) {
    try {
      await post("/api/courses", { action: "addTemplate", id });
      toast("Đã thêm khóa học vào danh sách của bạn", "ok");
      reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Lỗi", "err");
    }
  }
  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!msg.trim()) return;
    setBusy(true);
    try {
      const r = await post<{ reply: string }>("/api/tutor", { action: "chat", message: msg, thread: "dash" });
      setChat({ q: msg, a: r.reply });
      setMsg("");
    } catch (x) {
      toast(x instanceof Error ? x.message : "Lỗi", "err");
    }
    setBusy(false);
  }

  const cards = d.courses.length ? d.courses.map((c) => ({ key: c.id, title: c.title, tag: c.tagline || "Khóa học của bạn", subject: c.subject, info: `${c.done}/${c.total} bài`, pct: c.total ? (c.done / c.total) * 100 : 0, href: `/courses/${c.id}`, cta: "Học ngay" })) : d.templates.map((t) => ({ key: t.id, title: t.title, tag: t.tagline, subject: t.subject, info: `${t.lessons} bài giảng`, pct: 0, href: "", cta: "+ Thêm khóa" , tid: t.id }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* Hero */}
          <div className="glass glow-ring relative overflow-hidden" style={{ minHeight: 230 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-90" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050818] via-[#050818]/75 to-transparent" />
            <div className="relative z-10 max-w-xl p-5 text-white sm:p-8">
              <h1 className="text-3xl font-extrabold sm:text-5xl"><span className="text-grad">Ultra Study AI</span> 👑</h1>
              <p className="mt-1 text-lg font-bold sm:text-2xl">Nền tảng học tập toàn diện nhất!</p>
              <p className="mt-1 text-sm text-white/80">Xin chào <b>{d.userName}</b> • Chuỗi học <b>{d.streak} ngày</b> 🔥 • Hạng <b>#{d.rank}</b></p>
              <ul className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                {["Học online mọi lúc", "Theo dõi tiến độ", "Trộn đề thi thông minh", "Chia sẻ & thảo luận", "Mô phỏng 3D trực quan", "AI gia sư 24/7"].map((x) => <li key={x}>✅ {x}</li>)}
              </ul>
              <Link href={d.resume ? `/courses/${d.resume.courseId}?lesson=${d.resume.id}` : "/courses"} className="btn btn-primary mt-4 !px-6 !py-3 text-base">
                ▶ {d.resume ? `Tiếp tục: ${d.resume.title.slice(0, 28)}` : "Bắt đầu học ngay"} →
              </Link>
            </div>
          </div>

          {/* Quick */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
            {QUICK.map((q) => (
              <Link key={q.href} href={q.href} className="flex items-center gap-3 rounded-2xl p-3 text-white transition hover:-translate-y-1 hover:brightness-110" style={{ background: q.g, boxShadow: "0 10px 25px -10px rgba(0,0,0,.6)" }}>
                <span className="text-3xl">{q.i}</span>
                <span className="leading-tight"><b className="block text-sm">{q.t}</b><span className="text-xs opacity-90">{q.s} →</span></span>
              </Link>
            ))}
          </div>

          {/* Courses */}
          <Card title="⭐ Khóa học nổi bật" action={<Link href="/courses" className="text-sm text-neon">Xem tất cả →</Link>}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
              {cards.map((c) => {
                const s = subjectOf(c.subject);
                return (
                  <div key={c.key} className="relative overflow-hidden rounded-2xl border border-line p-3 text-white" style={{ background: s.grad, minHeight: 170 }}>
                    <div className="absolute -right-3 -top-1 text-7xl opacity-30 anim-float">{s.emoji}</div>
                    <b className="relative text-lg">{c.title}</b>
                    <div className="relative text-xs opacity-90">{c.tag}</div>
                    <div className="relative mt-6 text-sm font-semibold">{c.info}</div>
                    {c.pct > 0 && <div className="relative mt-1"><Progress value={c.pct} color="#fff" /></div>}
                    {"tid" in c && c.tid ? (
                      <button onClick={() => addTemplate(c.tid as string)} className="btn btn-sm relative mt-3 !bg-black/40 !text-white">{c.cta}</button>
                    ) : (
                      <Link href={c.href} className="btn btn-sm relative mt-3 !bg-black/40 !text-white">▶ {c.cta}</Link>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <Card title="📈 Hôm nay của bạn">
            <div className="flex items-center gap-4">
              <Ring value={pct} size={118} sub="Mục tiêu ngày" />
              <ul className="flex-1 space-y-2 text-sm">
                <li className="flex justify-between"><span>🔵 Học bài</span><b>{fmtDuration(studySec)}</b></li>
                <li className="flex justify-between"><span>🟣 Luyện đề</span><b>{fmtDuration(examSec)}</b></li>
                <li className="flex justify-between"><span>🎯 Mục tiêu</span><b>{d.goalMin}p</b></li>
              </ul>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-soft p-2.5 text-sm">
              <span>🔥 Chuỗi học tập: <b>{d.streak} ngày</b></span>
              <span>🏅 {d.badges} huy hiệu</span>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-soft p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/mascot.png" alt="Trợ lý AI" className="h-16 w-16 rounded-xl object-cover anim-float" />
              <p className="text-sm italic">“Cố gắng hôm nay, thành công ngày mai!” 💪</p>
            </div>
          </Card>

          <Card title="⏱️ Đồng hồ học tập">
            <div className="text-center">
              <div className="font-mono text-5xl font-extrabold tabular-nums">{T.display}</div>
              <div className="mt-1 text-xs text-muted">{T.st.mode === "pomodoro" ? `Pomodoro • ${T.st.phase === "focus" ? "Tập trung" : "Nghỉ"}` : T.st.mode === "stopwatch" ? "Bấm giờ học" : "Đếm ngược"} • {subjectOf(T.st.subject).name}</div>
              <div className="mt-3 flex justify-center gap-2">
                {T.st.running ? <button className="btn btn-primary" onClick={T.pause}>⏸ Tạm dừng</button> : <button className="btn btn-primary" onClick={T.start}>▶ Bắt đầu</button>}
                <button className="btn" onClick={T.reset}>↺</button>
                <button className="btn" onClick={() => T.patch({ focusMode: true })}>🎯</button>
              </div>
            </div>
          </Card>

          <Card title="🗓️ Lịch học sắp tới" action={<Link href="/schedule" className="text-sm text-neon">Chi tiết →</Link>}>
            {d.upcoming.length === 0 ? <p className="text-sm text-muted">Chưa có lịch. <Link className="text-neon" href="/schedule">Tạo thời khóa biểu →</Link></p> : (
              <ul className="space-y-2">
                {d.upcoming.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 rounded-xl bg-soft p-2.5 text-sm">
                    <span className="h-8 w-1 rounded-full" style={{ background: subjectOf(e.subject).color }} />
                    <span className="flex-1"><b>{e.title}</b><br /><span className="text-xs text-muted">{new Date(e.startAt).toLocaleString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card title="🏆 Thi thử & Luyện đề" action={<Link href="/exams" className="text-sm text-neon">Xem thêm →</Link>}>
          <ul className="space-y-2">
            {d.myExams.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-soft p-2.5">
                <span className="min-w-0 text-sm"><b className="block truncate">{e.title}</b><span className="text-xs text-muted">{e.count} câu • {e.durationMin} phút</span></span>
                <Link href={`/exams?start=${e.id}`} className="btn btn-primary btn-sm">Làm ngay</Link>
              </li>
            ))}
            <li><Link href="/exams?tab=create" className="btn w-full">🔀 Trộn đề ngẫu nhiên</Link></li>
          </ul>
          {d.exams.count > 0 && <p className="mt-2 text-xs text-muted">Đã nộp {d.exams.count} bài • Điểm TB {d.exams.avg}</p>}
        </Card>

        <Card title="🤖 AI Gia Sư Thông Minh" action={<span className={`chip ${d.ai ? "" : "!bg-warn/20"}`}>{d.ai ? "Online" : "Ngoại tuyến"}</span>}>
          <div className="max-h-44 overflow-y-auto rounded-xl bg-soft p-3 text-sm">
            {chat ? (<><p className="mb-2 font-semibold">🧑 {chat.q}</p><Md text={chat.a} /></>) : <p>Xin chào! 👋 Bạn muốn học gì hôm nay? Thử hỏi “Giải x^2 - 5x + 6 = 0”.</p>}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Giải bài tập", "Tạo đề luyện tập", "Giải thích kiến thức"].map((t) => <Link key={t} href="/tutor" className="chip">{t}</Link>)}
          </div>
          <form onSubmit={ask} className="mt-2 flex gap-2">
            <input className="input" placeholder="Nhập câu hỏi của bạn…" value={msg} onChange={(e) => setMsg(e.target.value)} />
            <button className="btn btn-primary" disabled={busy}>➤</button>
          </form>
        </Card>

        <Card title="📊 Thống kê học tập" action={<Link href="/analytics" className="text-sm text-neon">Xem chi tiết →</Link>}>
          <div className="mb-1 flex gap-3 text-xs text-muted"><span>🔵 Học tập</span><span>🟣 Luyện đề</span></div>
          <Bars data={week} unit="p" highlight={6} />
        </Card>

        <Card title="👥 Nhóm học tập nổi bật" action={<Link href="/community" className="text-sm text-neon">Xem thêm →</Link>}>
          <ul className="space-y-2">
            {d.groups.map((g) => (
              <li key={g.id} className="rounded-xl bg-soft p-3">
                <b className="text-sm">{g.name}</b>
                <div className="text-xs text-muted">{g.members} thành viên</div>
                <Link href={`/community/groups/${g.id}`} className="btn btn-primary btn-sm mt-2 w-full">Vào nhóm</Link>
              </li>
            ))}
            {d.groups.length === 0 && <li className="text-sm text-muted">Bạn chưa tham gia nhóm nào. <Link className="text-neon" href="/community">Khám phá →</Link></li>}
          </ul>
        </Card>
      </div>

      {d.weak.length > 0 && (
        <Card title="🎯 AI gợi ý ôn tập">
          <div className="flex flex-wrap gap-2">
            {d.weak.map((w) => <Link key={w.topic} href="/tutor" className="chip !bg-warn/20">{w.topic} – đúng {w.accuracy}%</Link>)}
          </div>
        </Card>
      )}
      <div className="hidden"><SubjectChip id="toan" /></div>
    </div>
  );
}
