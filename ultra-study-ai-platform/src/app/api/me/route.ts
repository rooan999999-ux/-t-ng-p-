import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications, userBadges, users } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { addXp, checkBadges } from "@/lib/gamify";
import { weekStartOf, weeklyChallenges } from "@/lib/stats";
import { BADGES } from "@/lib/subjects";

export const GET = authed(async (req, user) => {
  const q = query(req);
  const what = q.get("what") ?? "notifications";
  if (what === "notifications") {
    const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.id)).limit(60);
    return { notifications: rows, unread: rows.filter((r) => !r.read).length };
  }
  if (what === "unread") {
    const rows = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
    return { unread: rows.length };
  }
  if (what === "badges") {
    await checkBadges(user.id);
    const got = await db.select().from(userBadges).where(eq(userBadges.userId, user.id));
    const m = new Map(got.map((g) => [g.code, g.awardedAt]));
    return { badges: BADGES.map((b) => ({ ...b, earned: m.has(b.code), awardedAt: m.get(b.code) ?? null })) };
  }
  if (what === "challenges") {
    const today = str(q.get("today"), 10) || new Date().toISOString().slice(0, 10);
    const ws = weekStartOf(today);
    const list = await weeklyChallenges(user.id, today);
    const claimed = await db.select({ code: userBadges.code }).from(userBadges).where(eq(userBadges.userId, user.id));
    const cs = new Set(claimed.map((c) => c.code));
    return { challenges: list.map((c) => ({ ...c, claimed: cs.has(`ch:${c.id}:${ws}`), done: c.current >= c.target })), weekStart: ws };
  }
  return bad("Không hợp lệ");
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);
  if (action === "markRead") {
    if (b.id) await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, num(b.id)), eq(notifications.userId, user.id)));
    else await db.update(notifications).set({ read: true }).where(eq(notifications.userId, user.id));
    return { ok: true };
  }
  if (action === "updateProfile") {
    const patch: Partial<typeof users.$inferInsert> = {};
    if (typeof b.name === "string" && str(b.name, 60).length >= 2) patch.name = str(b.name, 60);
    if (typeof b.bio === "string") patch.bio = str(b.bio, 300);
    if ([10, 11, 12].includes(num(b.grade))) patch.grade = num(b.grade);
    if (b.theme === "dark" || b.theme === "light") patch.theme = b.theme;
    if (b.dailyGoalMin !== undefined) patch.dailyGoalMin = Math.min(Math.max(num(b.dailyGoalMin, 120), 10), 720);
    if (typeof b.avatar === "string" && /^#[0-9a-fA-F]{6}$/.test(b.avatar)) patch.avatar = b.avatar;
    if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, user.id));
    return { ok: true };
  }
  if (action === "changePassword") {
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    if (!verifyPassword(String(b.current ?? ""), u.passwordHash)) bad("Mật khẩu hiện tại không đúng", 401);
    const np = String(b.next ?? "");
    if (np.length < 8) bad("Mật khẩu mới cần tối thiểu 8 ký tự");
    await db.update(users).set({ passwordHash: hashPassword(np) }).where(eq(users.id, user.id));
    return { ok: true };
  }
  if (action === "claim") {
    const today = str(b.today, 10) || new Date().toISOString().slice(0, 10);
    const ws = weekStartOf(today);
    const list = await weeklyChallenges(user.id, today);
    const c = list.find((x) => x.id === b.id);
    if (!c || c.current < c.target) bad("Thử thách chưa hoàn thành");
    const r = await db.insert(userBadges).values({ userId: user.id, code: `ch:${c.id}:${ws}` }).onConflictDoNothing().returning({ code: userBadges.code });
    if (r.length === 0) bad("Bạn đã nhận thưởng rồi");
    await addXp(user.id, c.reward);
    return { ok: true, reward: c.reward };
  }
  return bad("Hành động không hợp lệ");
});
