import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, courses, events, exams, groupMembers, groups, lessons, notifications, studySessions, userBadges, users } from "@/db/schema";
import { authed, query, str } from "@/lib/api";
import { aiConfigured } from "@/lib/ai";
import { computeStreak } from "@/lib/gamify";
import { weakTopics } from "@/lib/stats";
import { COURSE_TEMPLATES } from "@/lib/knowledge";

export const GET = authed(async (req, user) => {
  const q = query(req);
  const today = str(q.get("today"), 10) || new Date().toISOString().slice(0, 10);
  const from = new Date(today + "T00:00:00");
  from.setDate(from.getDate() - 6);
  const fk = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`;

  const week = await db.select({ day: studySessions.day, kind: studySessions.kind, seconds: sql<number>`sum(${studySessions.seconds})::int` }).from(studySessions).where(and(eq(studySessions.userId, user.id), gte(studySessions.day, fk))).groupBy(studySessions.day, studySessions.kind);
  const allDays = await db.selectDistinct({ d: studySessions.day }).from(studySessions).where(eq(studySessions.userId, user.id));
  const myCourses = await db
    .select({ id: courses.id, title: courses.title, subject: courses.subject, grade: courses.grade, tagline: courses.tagline, total: sql<number>`count(${lessons.id})::int`, done: sql<number>`count(${lessons.id}) filter (where ${lessons.completed})::int` })
    .from(courses)
    .leftJoin(lessons, eq(lessons.courseId, courses.id))
    .where(eq(courses.userId, user.id))
    .groupBy(courses.id)
    .orderBy(desc(courses.id))
    .limit(6);
  const [ls] = await db.select({ total: count(), done: sql<number>`count(*) filter (where ${lessons.completed})::int` }).from(lessons).where(eq(lessons.userId, user.id));
  const [att] = await db.select({ n: count(), avg: sql<number>`coalesce(avg(${attempts.score}),0)::float` }).from(attempts).where(and(eq(attempts.userId, user.id), eq(attempts.status, "submitted")));
  const upcoming = await db.select().from(events).where(and(eq(events.userId, user.id), gte(events.endAt, new Date()))).orderBy(asc(events.startAt)).limit(5);
  const myGroups = await db.select({ id: groups.id, name: groups.name, description: groups.description }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(eq(groupMembers.userId, user.id)).limit(3);
  const gc = myGroups.length ? await db.select({ groupId: groupMembers.groupId, n: count() }).from(groupMembers).groupBy(groupMembers.groupId) : [];
  const myExams = await db.select({ id: exams.id, title: exams.title, durationMin: exams.durationMin, subject: exams.subject, count: sql<number>`jsonb_array_length(${exams.questions})::int` }).from(exams).where(eq(exams.userId, user.id)).orderBy(desc(exams.id)).limit(3);
  const [unread] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
  const [bd] = await db.select({ n: count() }).from(userBadges).where(eq(userBadges.userId, user.id));
  const [rank] = await db.select({ r: sql<number>`count(*)::int + 1` }).from(users).where(sql`${users.xp} > ${user.xp}`);
  const weak = await weakTopics(user.id, 3);
  const [resume] = await db
    .select({ id: lessons.id, title: lessons.title, courseId: lessons.courseId, progress: lessons.progress, courseTitle: courses.title })
    .from(lessons)
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .where(and(eq(lessons.userId, user.id), eq(lessons.completed, false)))
    .orderBy(desc(lessons.progress), desc(lessons.updatedAt))
    .limit(1);
  const [nextLesson] = resume ? [resume] : [];
  return {
    week,
    streak: computeStreak(allDays.map((a) => a.d), today),
    courses: myCourses,
    templates: COURSE_TEMPLATES.slice(0, 5).map((t) => ({ id: t.id, title: t.title, subject: t.subject, tagline: t.tagline, lessons: t.kb.length })),
    lessons: ls,
    exams: { count: att.n, avg: Math.round(att.avg * 10) / 10 },
    upcoming,
    groups: myGroups.map((g) => ({ ...g, members: gc.find((c) => c.groupId === g.id)?.n ?? 1 })),
    myExams,
    unread: unread.n,
    goalMin: user.dailyGoalMin,
    userName: user.name,
    badges: bd.n,
    rank: rank.r,
    weak,
    resume: nextLesson ?? null,
    ai: aiConfigured(),
  };
});
