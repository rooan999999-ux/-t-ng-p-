import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { body, bad, num, open, str } from "@/lib/api";
import { aiConfigured } from "@/lib/ai";
import { createSession, destroySession, getUser, hashPassword, rateLimit, verifyPassword } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COLORS = ["#6d5dfc", "#3b82f6", "#22d3ee", "#ec4899", "#f59e0b", "#10b981"];

export const GET = open(async () => {
  const user = await getUser();
  return { user, ai: aiConfigured() };
});

export const POST = open(async (req) => {
  const b = await body(req);
  const action = str(b.action, 20);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  if (action === "logout") {
    await destroySession();
    return { ok: true };
  }

  if (!rateLimit(`auth:${ip}`, 20, 10 * 60_000)) bad("Bạn thử quá nhiều lần, vui lòng đợi vài phút", 429);
  const email = str(b.email, 200).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  if (!EMAIL.test(email)) bad("Email không hợp lệ");

  if (action === "register") {
    const name = str(b.name, 60);
    if (name.length < 2) bad("Vui lòng nhập họ tên");
    if (password.length < 8) bad("Mật khẩu cần tối thiểu 8 ký tự");
    const exist = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (exist.length) bad("Email này đã được đăng ký", 409);
    const [cnt] = await db.select({ n: sql<number>`count(*)::int` }).from(users);
    const role = cnt.n === 0 ? "admin" : b.role === "teacher" ? "teacher" : "student";
    const grade = [10, 11, 12].includes(num(b.grade)) ? num(b.grade) : 11;
    const [u] = await db
      .insert(users)
      .values({ email, name, passwordHash: hashPassword(password), role, grade, avatar: COLORS[Math.floor(Math.random() * COLORS.length)] })
      .returning({ id: users.id });
    await createSession(u.id);
    await ensureSeed(u.id, grade);
    return { ok: true };
  }

  if (action === "login") {
    if (!rateLimit(`login:${email}`, 8, 10 * 60_000)) bad("Tài khoản tạm khóa do thử sai nhiều lần", 429);
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!u || !verifyPassword(password, u.passwordHash)) bad("Email hoặc mật khẩu không đúng", 401);
    await createSession(u.id);
    await ensureSeed(u.id, u.grade);
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});
