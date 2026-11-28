import { count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, courses, groups, posts, users } from "@/db/schema";
import { authed, bad, body, num, str } from "@/lib/api";

export const GET = authed(async (_req, user) => {
  if (user.role !== "admin") bad("Chỉ quản trị viên mới truy cập được", 403);
  const list = await db.select({ id: users.id, name: users.name, email: users.email, role: users.role, xp: users.xp, createdAt: users.createdAt }).from(users).orderBy(desc(users.id)).limit(200);
  const [u] = await db.select({ n: count() }).from(users);
  const [c] = await db.select({ n: count() }).from(courses);
  const [g] = await db.select({ n: count() }).from(groups);
  const [p] = await db.select({ n: count() }).from(posts);
  const [a] = await db.select({ n: count() }).from(attempts);
  return { users: list, totals: { users: u.n, courses: c.n, groups: g.n, posts: p.n, attempts: a.n } };
});

export const POST = authed(async (req, user) => {
  if (user.role !== "admin") bad("Chỉ quản trị viên mới thực hiện được", 403);
  const b = await body(req);
  if (str(b.action, 20) === "setRole") {
    const role = str(b.role, 10);
    if (!["student", "teacher", "admin"].includes(role)) bad("Vai trò không hợp lệ");
    if (num(b.id) === user.id) bad("Không thể đổi vai trò của chính bạn");
    await db.update(users).set({ role }).where(eq(users.id, num(b.id)));
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});
