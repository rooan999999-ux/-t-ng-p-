import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, goals, lessons, studySessions } from "@/db/schema";

export type WeakTopic = { topic: string; subject: string; total: number; wrong: number; accuracy: number };

export async function weakTopics(userId: number, limit = 8): Promise<WeakTopic[]> {
  const rows = await db.select({ result: attempts.result }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted"))).orderBy(sql`${attempts.id} desc`).limit(60);
  const map = new Map<string, WeakTopic>();
  for (const r of rows) {
    for (const it of r.result ?? []) {
      const key = `${it.subject}|${it.topic || "Chung"}`;
      const cur = map.get(key) ?? { topic: it.topic || "Chung", subject: it.subject, total: 0, wrong: 0, accuracy: 0 };
      cur.total++;
      if (!it.correct) cur.wrong++;
      map.set(key, cur);
    }
  }
  return [...map.values()]
    .map((t) => ({ ...t, accuracy: Math.round(((t.total - t.wrong) / t.total) * 100) }))
    .filter((t) => t.total >= 1 && t.wrong > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.wrong - a.wrong)
    .slice(0, limit);
}

export function weekStartOf(today: string): string {
  const d = new Date(today + "T00:00:00");
  const dow = (d.getDay() + 6) % 7; // Thứ 2 = 0
  d.setDate(d.getDate() - dow);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type Challenge = { id: string; title: string; desc: string; target: number; current: number; unit: string; reward: number };

export async function weeklyChallenges(userId: number, today: string): Promise<Challenge[]> {
  const ws = weekStartOf(today);
  const sess = await db.select({ day: studySessions.day, seconds: studySessions.seconds }).from(studySessions).where(and(eq(studySessions.userId, userId), gte(studySessions.day, ws)));
  const secs = sess.reduce((s, r) => s + r.seconds, 0);
  const days = new Set(sess.map((r) => r.day)).size;
  const wsDate = new Date(ws + "T00:00:00");
  const att = await db.select({ score: attempts.score }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted"), gte(attempts.submittedAt, wsDate)));
  const [ls] = await db.select({ n: sql<number>`count(*)::int` }).from(lessons).where(and(eq(lessons.userId, userId), eq(lessons.completed, true), gte(lessons.updatedAt, wsDate)));
  return [
    { id: "hours5", title: "Học 5 giờ trong tuần", desc: "Tổng thời gian học (Pomodoro, bài học, thi)", target: 300, current: Math.round(secs / 60), unit: "phút", reward: 60 },
    { id: "days5", title: "Học 5 ngày khác nhau", desc: "Duy trì thói quen học đều đặn", target: 5, current: days, unit: "ngày", reward: 50 },
    { id: "exams3", title: "Làm 3 đề thi", desc: "Luyện đề giúp quen áp lực phòng thi", target: 3, current: att.length, unit: "đề", reward: 40 },
    { id: "score8", title: "Đạt từ 8 điểm", desc: "Một bài thi đạt ≥ 8 điểm", target: 1, current: att.some((a) => (a.score ?? 0) >= 8) ? 1 : 0, unit: "bài", reward: 40 },
    { id: "lessons5", title: "Hoàn thành 5 bài học", desc: "Học bài mới trong khóa học của bạn", target: 5, current: ls.n, unit: "bài", reward: 40 },
  ];
}

export async function goalProgress(userId: number): Promise<(typeof goals.$inferSelect & { current: number; pct: number })[]> {
  const gs = await db.select().from(goals).where(eq(goals.userId, userId)).orderBy(sql`${goals.id} desc`);
  const out = [];
  for (const g of gs) {
    let current = 0;
    if (g.metric === "hours") {
      const conds = [eq(studySessions.userId, userId)];
      if (g.subject !== "all") conds.push(eq(studySessions.subject, g.subject));
      const [r] = await db.select({ s: sql<number>`coalesce(sum(${studySessions.seconds}),0)::int` }).from(studySessions).where(and(...conds));
      current = Math.round((r.s / 3600) * 10) / 10;
    } else if (g.metric === "lessons") {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(lessons).where(and(eq(lessons.userId, userId), eq(lessons.completed, true)));
      current = r.n;
    } else if (g.metric === "exams") {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")));
      current = r.n;
    } else {
      const [r] = await db.select({ m: sql<number>`coalesce(avg(${attempts.score}),0)::float` }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")));
      current = Math.round(Number(r.m) * 10) / 10;
    }
    out.push({ ...g, current, pct: Math.min(100, Math.round((current / g.target) * 100)) });
  }
  return out;
}
