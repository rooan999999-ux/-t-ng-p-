import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, courses, exams, lessons, studySessions, wrongBook } from "@/db/schema";
import { authed, query, str } from "@/lib/api";
import { computeStreak } from "@/lib/gamify";
import { goalProgress, weakTopics } from "@/lib/stats";
import { subjectOf } from "@/lib/subjects";

export const GET = authed(async (req, user) => {
  const q = query(req);
  const today = str(q.get("today"), 10) || new Date().toISOString().slice(0, 10);
  const from = new Date(today + "T00:00:00");
  from.setDate(from.getDate() - 29);
  const fk = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`;

  const hist = await db
    .select({ id: attempts.id, score: attempts.score, submittedAt: attempts.submittedAt, subject: exams.subject, title: exams.title, result: attempts.result })
    .from(attempts)
    .innerJoin(exams, eq(exams.id, attempts.examId))
    .where(and(eq(attempts.userId, user.id), eq(attempts.status, "submitted")))
    .orderBy(desc(attempts.id))
    .limit(60);

  const bySubject = new Map<string, { sum: number; n: number; best: number }>();
  const byLevel = new Map<string, { total: number; correct: number }>();
  for (const h of hist) {
    const s = bySubject.get(h.subject) ?? { sum: 0, n: 0, best: 0 };
    s.sum += h.score ?? 0;
    s.n++;
    s.best = Math.max(s.best, h.score ?? 0);
    bySubject.set(h.subject, s);
    for (const r of h.result ?? []) {
      const l = byLevel.get(r.level) ?? { total: 0, correct: 0 };
      l.total++;
      if (r.correct) l.correct++;
      byLevel.set(r.level, l);
    }
  }
  const sess = await db.select({ day: studySessions.day, subject: studySessions.subject, seconds: sql<number>`sum(${studySessions.seconds})::int` }).from(studySessions).where(and(eq(studySessions.userId, user.id), gte(studySessions.day, fk))).groupBy(studySessions.day, studySessions.subject);
  const allDays = await db.selectDistinct({ d: studySessions.day }).from(studySessions).where(eq(studySessions.userId, user.id));
  const weak = await weakTopics(user.id, 8);
  const [wr] = await db.select({ n: sql<number>`count(*)::int` }).from(wrongBook).where(eq(wrongBook.userId, user.id));
  const progress = await db
    .select({ id: courses.id, title: courses.title, subject: courses.subject, total: sql<number>`count(${lessons.id})::int`, done: sql<number>`count(${lessons.id}) filter (where ${lessons.completed})::int` })
    .from(courses)
    .leftJoin(lessons, eq(lessons.courseId, courses.id))
    .where(eq(courses.userId, user.id))
    .groupBy(courses.id);
  const nextLessons = await db
    .select({ id: lessons.id, title: lessons.title, courseId: lessons.courseId, courseTitle: courses.title, subject: courses.subject, progress: lessons.progress })
    .from(lessons)
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .where(and(eq(lessons.userId, user.id), eq(lessons.completed, false)))
    .orderBy(desc(lessons.progress), lessons.position)
    .limit(5);

  // Dự đoán nội dung cần ôn: ưu tiên chủ đề yếu, rồi môn có điểm TB thấp nhất, rồi bài học dở dang
  const subjAvg = [...bySubject.entries()].map(([id, v]) => ({ id, avg: v.sum / v.n })).sort((a, b) => a.avg - b.avg);
  const review: { title: string; reason: string; href: string }[] = [];
  for (const w of weak.slice(0, 3)) review.push({ title: `Ôn lại: ${w.topic} (${subjectOf(w.subject).name})`, reason: `Chỉ đúng ${w.accuracy}% (${w.wrong}/${w.total} câu sai)`, href: "/tutor" });
  if (subjAvg[0] && subjAvg[0].avg < 7) review.push({ title: `Tăng cường môn ${subjectOf(subjAvg[0].id).name}`, reason: `Điểm trung bình ${subjAvg[0].avg.toFixed(1)} – thấp nhất trong các môn`, href: "/exams" });
  if (wr.n > 0) review.push({ title: `Làm lại ${Math.min(wr.n, 20)} câu trong Sổ câu sai`, reason: "Ôn lại lỗi sai giúp nhớ lâu hơn", href: "/exams?tab=wrong" });
  const nl = nextLessons[0];
  if (nl) review.push({ title: `Tiếp tục: ${nl.title}`, reason: `Bài học dở dang (${nl.progress}%) – ${nl.courseTitle}`, href: `/courses/${nl.courseId}?lesson=${nl.id}` });

  const todaySecs = sess.filter((s) => s.day === today).reduce((a, s) => a + s.seconds, 0);
  return {
    scores: hist.slice(0, 20).reverse().map((h) => ({ id: h.id, score: h.score, title: h.title, subject: h.subject, at: h.submittedAt })),
    bySubject: [...bySubject.entries()].map(([id, v]) => ({ id, avg: Math.round((v.sum / v.n) * 100) / 100, n: v.n, best: v.best })),
    byLevel: ["nb", "th", "vd", "vdc"].map((id) => ({ id, total: byLevel.get(id)?.total ?? 0, correct: byLevel.get(id)?.correct ?? 0 })),
    sessions: sess,
    streak: computeStreak(allDays.map((d) => d.d), today),
    weak,
    wrongCount: wr.n,
    progress,
    review,
    goals: await goalProgress(user.id),
    daily: { todayMinutes: Math.round(todaySecs / 60), goalMinutes: user.dailyGoalMin, pct: Math.min(100, Math.round((todaySecs / 60 / user.dailyGoalMin) * 100)) },
    from: fk,
  };
});
