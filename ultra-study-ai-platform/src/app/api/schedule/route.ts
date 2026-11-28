import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, goals, studySessions } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { addXp, checkBadges, computeStreak, notify } from "@/lib/gamify";
import { goalProgress } from "@/lib/stats";

export const GET = authed(async (req, user) => {
  const q = query(req);
  if (q.get("due")) {
    const now = new Date();
    const upcoming = await db.select().from(events).where(and(eq(events.userId, user.id), eq(events.done, false), eq(events.notified, false), lte(sql`${events.startAt} - (${events.remindMin} * interval '1 minute')`, now), gte(events.endAt, now)));
    for (const e of upcoming) {
      await db.update(events).set({ notified: true }).where(eq(events.id, e.id));
      await notify(user.id, `⏰ Sắp đến giờ học: ${e.title}`, `Bắt đầu lúc ${e.startAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })}`, "/schedule");
    }
    return { due: upcoming.map((e) => ({ id: e.id, title: e.title, startAt: e.startAt })) };
  }
  if (q.get("goals")) return { goals: await goalProgress(user.id) };
  if (q.get("stats")) {
    const days = Math.min(num(q.get("days"), 30), 120);
    const today = str(q.get("today"), 10) || new Date().toISOString().slice(0, 10);
    const from = new Date(today + "T00:00:00");
    from.setDate(from.getDate() - days + 1);
    const fk = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`;
    const rows = await db.select({ day: studySessions.day, subject: studySessions.subject, kind: studySessions.kind, seconds: sql<number>`sum(${studySessions.seconds})::int` }).from(studySessions).where(and(eq(studySessions.userId, user.id), gte(studySessions.day, fk))).groupBy(studySessions.day, studySessions.subject, studySessions.kind);
    const all = await db.selectDistinct({ d: studySessions.day }).from(studySessions).where(eq(studySessions.userId, user.id));
    const [tot] = await db.select({ s: sql<number>`coalesce(sum(${studySessions.seconds}),0)::int` }).from(studySessions).where(eq(studySessions.userId, user.id));
    return { rows, streak: computeStreak(all.map((a) => a.d), today), total: tot.s, from: fk };
  }
  const from = q.get("from") ? new Date(q.get("from")!) : new Date(Date.now() - 7 * 86400_000);
  const to = q.get("to") ? new Date(q.get("to")!) : new Date(Date.now() + 60 * 86400_000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) bad("Khoảng thời gian không hợp lệ");
  const rows = await db.select().from(events).where(and(eq(events.userId, user.id), gte(events.startAt, from), lt(events.startAt, to))).orderBy(asc(events.startAt)).limit(1000);
  return { events: rows };
});

type EvIn = { title?: unknown; subject?: unknown; startAt?: unknown; endAt?: unknown; remindMin?: unknown; note?: unknown };
function parseEv(e: EvIn, userId: number): typeof events.$inferInsert {
  const startAt = new Date(String(e.startAt));
  const endAt = new Date(String(e.endAt));
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) bad("Thời gian không hợp lệ");
  const title = str(e.title, 160);
  if (!title) bad("Vui lòng nhập tên lịch học");
  return { userId, title, subject: str(e.subject, 20) || "toan", startAt, endAt, remindMin: Math.min(Math.max(num(e.remindMin, 10), 0), 1440), note: str(e.note, 1000) };
}

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);

  if (action === "addEvent") {
    const base = parseEv(b as EvIn, user.id);
    const weeks = Math.min(Math.max(num(b.repeatWeeks, 0), 0), 26);
    const list = [base];
    for (let i = 1; i <= weeks; i++) list.push({ ...base, startAt: new Date(base.startAt.getTime() + i * 7 * 86400_000), endAt: new Date(base.endAt.getTime() + i * 7 * 86400_000) });
    await db.insert(events).values(list);
    return { created: list.length };
  }
  if (action === "addEvents") {
    const arr = Array.isArray(b.events) ? (b.events as EvIn[]).slice(0, 400) : [];
    if (!arr.length) bad("Không có lịch nào để thêm");
    await db.insert(events).values(arr.map((e) => parseEv(e, user.id)));
    return { created: arr.length };
  }
  if (action === "updateEvent") {
    const patch: Partial<typeof events.$inferInsert> = {};
    if (typeof b.done === "boolean") patch.done = b.done;
    if (typeof b.title === "string") patch.title = str(b.title, 160);
    if (b.startAt && b.endAt) {
      patch.startAt = new Date(String(b.startAt));
      patch.endAt = new Date(String(b.endAt));
      patch.notified = false;
    }
    await db.update(events).set(patch).where(and(eq(events.id, num(b.id)), eq(events.userId, user.id)));
    return { ok: true };
  }
  if (action === "deleteEvent") {
    await db.delete(events).where(and(eq(events.id, num(b.id)), eq(events.userId, user.id)));
    return { ok: true };
  }
  if (action === "clearFuture") {
    await db.delete(events).where(and(eq(events.userId, user.id), gte(events.startAt, new Date())));
    return { ok: true };
  }
  if (action === "logSession") {
    const seconds = Math.min(Math.round(num(b.seconds)), 12 * 3600);
    if (seconds < 10) return { skipped: true };
    const day = /^\d{4}-\d{2}-\d{2}$/.test(str(b.day, 10)) ? str(b.day, 10) : new Date().toISOString().slice(0, 10);
    await db.insert(studySessions).values({ userId: user.id, subject: str(b.subject, 20) || "khac", kind: str(b.kind, 12) || "focus", seconds, day });
    await addXp(user.id, Math.floor(seconds / 120));
    await checkBadges(user.id);
    return { ok: true };
  }
  if (action === "addGoal") {
    const target = num(b.target);
    const title = str(b.title, 160);
    if (!title || target <= 0) bad("Mục tiêu chưa hợp lệ");
    await db.insert(goals).values({ userId: user.id, title, metric: str(b.metric, 10) || "hours", subject: str(b.subject, 20) || "all", target, deadline: str(b.deadline, 10) || null });
    return { ok: true };
  }
  if (action === "updateGoal") {
    await db.update(goals).set({ done: Boolean(b.done) }).where(and(eq(goals.id, num(b.id)), eq(goals.userId, user.id)));
    return { ok: true };
  }
  if (action === "deleteGoal") {
    await db.delete(goals).where(and(eq(goals.id, num(b.id)), eq(goals.userId, user.id)));
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});

void desc;
