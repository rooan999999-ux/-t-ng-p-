import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { courses, lessons } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { llm, TUTOR_SYSTEM } from "@/lib/ai";
import { addXp, checkBadges } from "@/lib/gamify";
import { COURSE_TEMPLATES, findKB } from "@/lib/knowledge";
import { searchKB } from "@/lib/localAi";

export const GET = authed(async (req, user) => {
  const q = query(req);
  if (q.get("templates")) {
    const mine = await db.select({ template: courses.template }).from(courses).where(eq(courses.userId, user.id));
    const have = new Set(mine.map((m) => m.template));
    return {
      templates: COURSE_TEMPLATES.map((t) => ({ ...t, lessons: t.kb.length, added: have.has(t.id) })),
    };
  }
  if (q.get("favorites")) {
    const rows = await db
      .select({ id: lessons.id, title: lessons.title, courseId: lessons.courseId, courseTitle: courses.title, subject: courses.subject })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .where(and(eq(lessons.userId, user.id), eq(lessons.favorite, true)))
      .orderBy(desc(lessons.updatedAt));
    return { favorites: rows };
  }
  if (q.get("resume")) {
    const [row] = await db
      .select({ id: lessons.id, title: lessons.title, courseId: lessons.courseId, progress: lessons.progress, courseTitle: courses.title, subject: courses.subject })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .where(and(eq(lessons.userId, user.id), eq(lessons.completed, false), sql`${lessons.progress} > 0`))
      .orderBy(desc(lessons.updatedAt))
      .limit(1);
    return { resume: row ?? null };
  }
  const id = num(q.get("id"));
  if (id) {
    const [course] = await db.select().from(courses).where(and(eq(courses.id, id), eq(courses.userId, user.id)));
    if (!course) bad("Không tìm thấy khóa học", 404);
    const ls = await db.select().from(lessons).where(eq(lessons.courseId, id)).orderBy(asc(lessons.position), asc(lessons.id));
    return { course, lessons: ls };
  }
  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      subject: courses.subject,
      grade: courses.grade,
      description: courses.description,
      tagline: courses.tagline,
      total: sql<number>`count(${lessons.id})::int`,
      done: sql<number>`count(${lessons.id}) filter (where ${lessons.completed})::int`,
    })
    .from(courses)
    .leftJoin(lessons, eq(lessons.courseId, courses.id))
    .where(eq(courses.userId, user.id))
    .groupBy(courses.id)
    .orderBy(desc(courses.id));
  return { courses: rows };
});

async function ownCourse(userId: number, id: number) {
  const [c] = await db.select().from(courses).where(and(eq(courses.id, id), eq(courses.userId, userId)));
  if (!c) bad("Không tìm thấy khóa học", 404);
  return c;
}

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 30);

  if (action === "createCourse") {
    const title = str(b.title, 120);
    if (!title) bad("Vui lòng nhập tên khóa học");
    const [c] = await db
      .insert(courses)
      .values({ userId: user.id, title, subject: str(b.subject, 20) || "khac", grade: num(b.grade, 11), description: str(b.description, 500), tagline: str(b.tagline, 120) })
      .returning();
    await checkBadges(user.id);
    return { course: c };
  }

  if (action === "addTemplate") {
    const t = COURSE_TEMPLATES.find((x) => x.id === b.id);
    if (!t) bad("Không có mẫu khóa học này");
    const [exist] = await db.select({ id: courses.id }).from(courses).where(and(eq(courses.userId, user.id), eq(courses.template, t.id)));
    if (exist) return { course: exist, existed: true };
    const [c] = await db.insert(courses).values({ userId: user.id, title: t.title, subject: t.subject, grade: t.grade, tagline: t.tagline, template: t.id, description: `Khóa học mẫu ${t.title}` }).returning();
    const rows = t.kb.map((k, i) => ({ id: k, kb: findKB(k)!, i })).filter((x) => x.kb);
    if (rows.length) await db.insert(lessons).values(rows.map((r) => ({ courseId: c.id, userId: user.id, title: r.kb.title, content: r.kb.content, position: r.i })));
    await checkBadges(user.id);
    return { course: c };
  }

  if (action === "deleteCourse") {
    const c = await ownCourse(user.id, num(b.id));
    await db.delete(lessons).where(eq(lessons.courseId, c.id));
    await db.delete(courses).where(eq(courses.id, c.id));
    return { ok: true };
  }

  if (action === "addLesson" || action === "aiLesson") {
    const c = await ownCourse(user.id, num(b.courseId));
    let title = str(b.title, 160);
    let content = str(b.content, 60_000);
    if (action === "aiLesson") {
      const topic = str(b.topic, 200);
      if (!topic) bad("Hãy nhập chủ đề bài giảng");
      title = title || topic;
      const ai = await llm(
        [
          { role: "system", content: TUTOR_SYSTEM },
          { role: "user", content: `Soạn bài giảng chi tiết cho học sinh lớp ${c.grade}, môn ${c.subject}, chủ đề "${topic}". Gồm: mục tiêu, kiến thức cốt lõi, công thức, 2 ví dụ có lời giải từng bước, lỗi sai thường gặp, 3 bài tập tự luyện. Dùng Markdown.` },
        ],
        { maxTokens: 2000 },
      );
      if (ai) content = ai;
      else {
        const kb = searchKB(topic, 1)[0];
        content = kb
          ? kb.content + "\n\n## Bài tập tự luyện\n1. Tự lấy một ví dụ và áp dụng công thức trên.\n2. Giải thích vì sao công thức đúng bằng lời của bạn.\n3. Tạo đề trắc nghiệm 5 câu về chủ đề này trong mục *Trộn đề thi*."
          : `## ${topic}\n- Mục tiêu bài học\n- Kiến thức cốt lõi\n- Ví dụ minh họa\n- Bài tập tự luyện\n\n*(Cấu hình AI_API_KEY để AI soạn bài giảng đầy đủ.)*`;
      }
    }
    if (!title) bad("Vui lòng nhập tên bài học");
    const [mx] = await db.select({ m: sql<number>`coalesce(max(${lessons.position}),-1)` }).from(lessons).where(eq(lessons.courseId, c.id));
    const [l] = await db.insert(lessons).values({ courseId: c.id, userId: user.id, title, content, videoUrl: str(b.videoUrl, 500), position: Number(mx.m) + 1 }).returning();
    return { lesson: l };
  }

  if (action === "updateLesson") {
    const id = num(b.id);
    const [cur] = await db.select().from(lessons).where(and(eq(lessons.id, id), eq(lessons.userId, user.id)));
    if (!cur) bad("Không tìm thấy bài học", 404);
    const patch: Partial<typeof lessons.$inferInsert> = { updatedAt: new Date() };
    if (typeof b.title === "string") patch.title = str(b.title, 160) || cur.title;
    if (typeof b.content === "string") patch.content = str(b.content, 60_000);
    if (typeof b.note === "string") patch.note = str(b.note, 20_000);
    if (typeof b.videoUrl === "string") patch.videoUrl = str(b.videoUrl, 500);
    if (typeof b.favorite === "boolean") patch.favorite = b.favorite;
    if (b.progress !== undefined) patch.progress = Math.min(100, Math.max(0, Math.round(num(b.progress))));
    if (typeof b.completed === "boolean") {
      patch.completed = b.completed;
      if (b.completed) patch.progress = 100;
    }
    await db.update(lessons).set(patch).where(eq(lessons.id, id));
    if (b.completed === true && !cur.completed) {
      await addXp(user.id, 20);
      await checkBadges(user.id);
    }
    return { ok: true };
  }

  if (action === "deleteLesson") {
    await db.delete(lessons).where(and(eq(lessons.id, num(b.id)), eq(lessons.userId, user.id)));
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});
