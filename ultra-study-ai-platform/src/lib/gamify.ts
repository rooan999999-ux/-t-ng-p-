import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attempts,
  comments,
  courses,
  decks,
  flashcards,
  groupMembers,
  lessons,
  notifications,
  studySessions,
  userBadges,
  users,
} from "@/db/schema";
import { BADGES } from "./subjects";

export async function notify(userId: number, title: string, body = "", link = "") {
  await db.insert(notifications).values({ userId, title, body, link });
}

export async function addXp(userId: number, amount: number) {
  if (amount <= 0) return;
  await db.update(users).set({ xp: sql`${users.xp} + ${amount}` }).where(eq(users.id, userId));
}

export async function awardBadge(userId: number, code: string): Promise<boolean> {
  const badge = BADGES.find((b) => b.code === code);
  if (!badge) return false;
  const res = await db.insert(userBadges).values({ userId, code }).onConflictDoNothing().returning({ code: userBadges.code });
  if (res.length === 0) return false;
  await addXp(userId, 50);
  await notify(userId, `${badge.emoji} Huy hiệu mới: ${badge.name}`, badge.desc, "/tools?tab=badges");
  return true;
}

export function computeStreak(days: string[], today: string): number {
  const set = new Set(days);
  let streak = 0;
  const d = new Date(today + "T00:00:00");
  if (!set.has(today)) d.setDate(d.getDate() - 1); // hôm nay chưa học vẫn giữ chuỗi
  for (;;) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!set.has(k)) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/** Kiểm tra và trao huy hiệu dựa trên dữ liệu thực. */
export async function checkBadges(userId: number): Promise<void> {
  const [c] = await db.select({ n: count() }).from(courses).where(eq(courses.userId, userId));
  const [l] = await db.select({ n: count() }).from(lessons).where(and(eq(lessons.userId, userId), eq(lessons.completed, true)));
  const [a] = await db.select({ n: count() }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")));
  const best = await db.select({ m: sql<number>`coalesce(max(${attempts.score}),0)` }).from(attempts).where(and(eq(attempts.userId, userId), eq(attempts.status, "submitted")));
  const [secs] = await db.select({ s: sql<number>`coalesce(sum(${studySessions.seconds}),0)` }).from(studySessions).where(eq(studySessions.userId, userId));
  const [g] = await db.select({ n: count() }).from(groupMembers).where(eq(groupMembers.userId, userId));
  const [cm] = await db.select({ n: count() }).from(comments).where(eq(comments.userId, userId));
  const [fc] = await db.select({ n: count() }).from(flashcards).where(eq(flashcards.userId, userId));
  const [dk] = await db.select({ n: count() }).from(decks).where(eq(decks.userId, userId));
  const dayRows = await db.selectDistinct({ d: studySessions.day }).from(studySessions).where(eq(studySessions.userId, userId));
  const streak = computeStreak(dayRows.map((r) => r.d), new Date().toISOString().slice(0, 10));
  const bestScore = Number(best[0]?.m ?? 0);
  const checks: [string, boolean][] = [
    ["first_course", c.n > 0],
    ["first_lesson", l.n > 0],
    ["ten_lessons", l.n >= 10],
    ["first_exam", a.n > 0],
    ["ace_exam", bestScore >= 9],
    ["perfect", bestScore >= 10],
    ["focus_1h", Number(secs.s) >= 3600],
    ["focus_10h", Number(secs.s) >= 36000],
    ["streak_3", streak >= 3],
    ["streak_7", streak >= 7],
    ["social", g.n > 0],
    ["helper", cm.n > 0],
    ["cards_20", fc.n >= 20],
    ["slide_maker", dk.n > 0],
  ];
  for (const [code, ok] of checks) if (ok) await awardBadge(userId, code);
}
