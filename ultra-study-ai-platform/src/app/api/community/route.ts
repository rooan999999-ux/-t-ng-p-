import { and, asc, count, desc, eq, gt, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, comments, contests, exams, groupMembers, groupMessages, groups, postLikes, posts, studySessions, userBadges, users } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { addXp, checkBadges, notify } from "@/lib/gamify";
import { inviteCode } from "@/lib/seed";
import { weekStartOf } from "@/lib/stats";

async function membership(groupId: number, userId: number) {
  const [m] = await db.select().from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
  return m ?? null;
}

async function postsView(userId: number, where: ReturnType<typeof and>, limit = 40) {
  const rows = await db
    .select({ id: posts.id, kind: posts.kind, title: posts.title, body: posts.body, refId: posts.refId, likes: posts.likes, solved: posts.solved, createdAt: posts.createdAt, groupId: posts.groupId, userId: posts.userId, author: users.name, avatar: users.avatar, groupName: groups.name })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.userId))
    .leftJoin(groups, eq(groups.id, posts.groupId))
    .where(where)
    .orderBy(desc(posts.id))
    .limit(limit);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const cc = await db.select({ postId: comments.postId, n: count() }).from(comments).where(inArray(comments.postId, ids)).groupBy(comments.postId);
  const liked = await db.select({ postId: postLikes.postId }).from(postLikes).where(and(eq(postLikes.userId, userId), inArray(postLikes.postId, ids)));
  const cm = new Map(cc.map((c) => [c.postId, c.n]));
  const lk = new Set(liked.map((l) => l.postId));
  return rows.map((r) => ({ ...r, comments: cm.get(r.id) ?? 0, liked: lk.has(r.id) }));
}

export const GET = authed(async (req, user) => {
  const q = query(req);
  const view = q.get("view") ?? "groups";

  if (view === "groups") {
    const mine = await db.select({ id: groups.id, name: groups.name, description: groups.description, subject: groups.subject, role: groupMembers.role, inviteCode: groups.inviteCode }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(eq(groupMembers.userId, user.id));
    const myIds = mine.map((m) => m.id);
    const discover = await db.select({ id: groups.id, name: groups.name, description: groups.description, subject: groups.subject }).from(groups).where(and(eq(groups.isPublic, true), myIds.length ? sql`${groups.id} not in (${sql.join(myIds.map((i) => sql`${i}`), sql`, `)})` : sql`true`)).orderBy(desc(groups.id)).limit(30);
    const allIds = [...myIds, ...discover.map((d) => d.id)];
    const cnt = allIds.length ? await db.select({ groupId: groupMembers.groupId, n: count() }).from(groupMembers).where(inArray(groupMembers.groupId, allIds)).groupBy(groupMembers.groupId) : [];
    const cm = new Map(cnt.map((c) => [c.groupId, c.n]));
    return { mine: mine.map((m) => ({ ...m, members: cm.get(m.id) ?? 0 })), discover: discover.map((d) => ({ ...d, members: cm.get(d.id) ?? 0 })) };
  }

  if (view === "group") {
    const id = num(q.get("id"));
    const [g] = await db.select().from(groups).where(eq(groups.id, id));
    if (!g) bad("Không tìm thấy nhóm", 404);
    const m = await membership(id, user.id);
    if (!m && !g.isPublic) bad("Nhóm riêng tư", 403);
    const members = await db.select({ id: users.id, name: users.name, avatar: users.avatar, xp: users.xp, role: groupMembers.role }).from(groupMembers).innerJoin(users, eq(users.id, groupMembers.userId)).where(eq(groupMembers.groupId, id)).orderBy(desc(users.xp));
    const gp = m ? await postsView(user.id, eq(posts.groupId, id)) : [];
    const cs = await db.select({ id: contests.id, title: contests.title, examId: contests.examId, startAt: contests.startAt, endAt: contests.endAt, examTitle: exams.title }).from(contests).innerJoin(exams, eq(exams.id, contests.examId)).where(eq(contests.groupId, id)).orderBy(desc(contests.id));
    return { group: { ...g, inviteCode: m ? g.inviteCode : undefined }, member: m, members, posts: gp, contests: cs };
  }

  if (view === "feed") {
    const mine = await db.select({ id: groupMembers.groupId }).from(groupMembers).where(eq(groupMembers.userId, user.id));
    const ids = mine.map((m) => m.id);
    const kind = q.get("kind");
    const scope = ids.length ? or(isNull(posts.groupId), inArray(posts.groupId, ids)) : isNull(posts.groupId);
    const where = kind ? and(scope, eq(posts.kind, kind)) : scope;
    return { posts: await postsView(user.id, where, 60) };
  }

  if (view === "post") {
    const id = num(q.get("id"));
    const [p] = await postsView(user.id, eq(posts.id, id), 1);
    if (!p) bad("Không tìm thấy bài viết", 404);
    const cs = await db.select({ id: comments.id, body: comments.body, parentId: comments.parentId, createdAt: comments.createdAt, userId: comments.userId, author: users.name, avatar: users.avatar }).from(comments).innerJoin(users, eq(users.id, comments.userId)).where(eq(comments.postId, id)).orderBy(asc(comments.id));
    return { post: p, comments: cs };
  }

  if (view === "messages") {
    const gid = num(q.get("groupId"));
    if (!(await membership(gid, user.id))) bad("Bạn chưa tham gia nhóm", 403);
    const after = num(q.get("after"));
    const rows = await db.select({ id: groupMessages.id, body: groupMessages.body, createdAt: groupMessages.createdAt, userId: groupMessages.userId, author: users.name, avatar: users.avatar }).from(groupMessages).innerJoin(users, eq(users.id, groupMessages.userId)).where(and(eq(groupMessages.groupId, gid), gt(groupMessages.id, after))).orderBy(desc(groupMessages.id)).limit(after ? 100 : 60);
    return { messages: rows.reverse() };
  }

  if (view === "leaderboard") {
    const gid = num(q.get("groupId"));
    const today = str(q.get("today"), 10) || new Date().toISOString().slice(0, 10);
    const ws = weekStartOf(today);
    let userIds: number[] | null = null;
    if (gid) userIds = (await db.select({ id: groupMembers.userId }).from(groupMembers).where(eq(groupMembers.groupId, gid))).map((m) => m.id);
    const base = await db.select({ id: users.id, name: users.name, avatar: users.avatar, xp: users.xp }).from(users).where(userIds ? (userIds.length ? inArray(users.id, userIds) : sql`false`) : sql`true`).orderBy(desc(users.xp)).limit(50);
    const ids = base.map((u) => u.id);
    const wk = ids.length ? await db.select({ userId: studySessions.userId, s: sql<number>`sum(${studySessions.seconds})::int` }).from(studySessions).where(and(inArray(studySessions.userId, ids), gte(studySessions.day, ws))).groupBy(studySessions.userId) : [];
    const sc = ids.length ? await db.select({ userId: attempts.userId, avg: sql<number>`avg(${attempts.score})::float`, n: count() }).from(attempts).where(and(inArray(attempts.userId, ids), eq(attempts.status, "submitted"))).groupBy(attempts.userId) : [];
    const bd = ids.length ? await db.select({ userId: userBadges.userId, n: count() }).from(userBadges).where(inArray(userBadges.userId, ids)).groupBy(userBadges.userId) : [];
    const wm = new Map(wk.map((r) => [r.userId, r.s]));
    const sm = new Map(sc.map((r) => [r.userId, r]));
    const bm = new Map(bd.map((r) => [r.userId, r.n]));
    return { board: base.map((u, i) => ({ rank: i + 1, ...u, weekSeconds: wm.get(u.id) ?? 0, avgScore: Math.round((sm.get(u.id)?.avg ?? 0) * 100) / 100, exams: sm.get(u.id)?.n ?? 0, badges: bm.get(u.id) ?? 0 })) };
  }

  if (view === "contests") {
    const mine = await db.select({ id: groupMembers.groupId }).from(groupMembers).where(eq(groupMembers.userId, user.id));
    const ids = mine.map((m) => m.id);
    const rows = await db.select({ id: contests.id, title: contests.title, examId: contests.examId, groupId: contests.groupId, startAt: contests.startAt, endAt: contests.endAt, examTitle: exams.title, durationMin: exams.durationMin, groupName: groups.name }).from(contests).innerJoin(exams, eq(exams.id, contests.examId)).leftJoin(groups, eq(groups.id, contests.groupId)).where(ids.length ? or(isNull(contests.groupId), inArray(contests.groupId, ids)) : isNull(contests.groupId)).orderBy(desc(contests.endAt)).limit(40);
    const joined = await db.select({ contestId: attempts.contestId }).from(attempts).where(and(eq(attempts.userId, user.id), sql`${attempts.contestId} is not null`));
    const js = new Set(joined.map((j) => j.contestId));
    return { contests: rows.map((r) => ({ ...r, joined: js.has(r.id) })) };
  }

  if (view === "contest") {
    const id = num(q.get("id"));
    const rows = await db.select({ userId: attempts.userId, name: users.name, avatar: users.avatar, score: attempts.score, durationSec: attempts.durationSec, status: attempts.status }).from(attempts).innerJoin(users, eq(users.id, attempts.userId)).where(and(eq(attempts.contestId, id), eq(attempts.status, "submitted"))).orderBy(desc(attempts.score), asc(attempts.durationSec)).limit(100);
    return { board: rows.map((r, i) => ({ rank: i + 1, ...r })) };
  }

  if (view === "profile") {
    const id = num(q.get("id")) || user.id;
    const [u] = await db.select({ id: users.id, name: users.name, bio: users.bio, avatar: users.avatar, xp: users.xp, grade: users.grade, role: users.role, createdAt: users.createdAt }).from(users).where(eq(users.id, id));
    if (!u) bad("Không tìm thấy người dùng", 404);
    const badges = await db.select({ code: userBadges.code }).from(userBadges).where(eq(userBadges.userId, id));
    const [st] = await db.select({ s: sql<number>`coalesce(sum(${studySessions.seconds}),0)::int` }).from(studySessions).where(eq(studySessions.userId, id));
    const [ex] = await db.select({ n: count(), avg: sql<number>`coalesce(avg(${attempts.score}),0)::float` }).from(attempts).where(and(eq(attempts.userId, id), eq(attempts.status, "submitted")));
    const gs = await db.select({ id: groups.id, name: groups.name }).from(groupMembers).innerJoin(groups, eq(groups.id, groupMembers.groupId)).where(eq(groupMembers.userId, id));
    const pp = await postsView(user.id, and(eq(posts.userId, id), isNull(posts.groupId)), 10);
    return { profile: u, badges: badges.map((b) => b.code), studySeconds: st.s, exams: ex.n, avgScore: Math.round(ex.avg * 100) / 100, groups: gs, posts: pp };
  }
  return bad("View không hợp lệ");
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);

  if (action === "createGroup") {
    const name = str(b.name, 80);
    if (name.length < 3) bad("Tên nhóm cần ít nhất 3 ký tự");
    const [g] = await db.insert(groups).values({ name, description: str(b.description, 400), subject: str(b.subject, 20) || "all", ownerId: user.id, inviteCode: inviteCode(), isPublic: b.isPublic !== false }).returning({ id: groups.id });
    await db.insert(groupMembers).values({ groupId: g.id, userId: user.id, role: "owner" });
    await checkBadges(user.id);
    return { id: g.id };
  }

  if (action === "joinGroup") {
    let g;
    if (b.code) [g] = await db.select().from(groups).where(eq(groups.inviteCode, str(b.code, 20).toUpperCase()));
    else [g] = await db.select().from(groups).where(eq(groups.id, num(b.id)));
    if (!g) bad("Không tìm thấy nhóm hoặc mã mời sai", 404);
    if (!g.isPublic && !b.code) bad("Nhóm riêng tư – cần mã mời", 403);
    await db.insert(groupMembers).values({ groupId: g.id, userId: user.id, role: "member" }).onConflictDoNothing();
    if (g.ownerId !== user.id) await notify(g.ownerId, `${user.name} đã tham gia nhóm ${g.name}`, "", `/community/groups/${g.id}`);
    await checkBadges(user.id);
    return { id: g.id };
  }

  if (action === "leaveGroup") {
    const gid = num(b.id);
    const m = await membership(gid, user.id);
    if (m?.role === "owner") bad("Chủ nhóm không thể rời nhóm");
    await db.delete(groupMembers).where(and(eq(groupMembers.groupId, gid), eq(groupMembers.userId, user.id)));
    return { ok: true };
  }

  if (action === "kick") {
    const gid = num(b.groupId);
    const m = await membership(gid, user.id);
    if (!m || (m.role !== "owner" && m.role !== "mod" && user.role !== "admin")) bad("Bạn không có quyền", 403);
    const target = await membership(gid, num(b.userId));
    if (!target || target.role === "owner") bad("Không thể xóa thành viên này");
    await db.delete(groupMembers).where(and(eq(groupMembers.groupId, gid), eq(groupMembers.userId, num(b.userId))));
    return { ok: true };
  }

  if (action === "post") {
    const title = str(b.title, 200);
    if (!title) bad("Vui lòng nhập tiêu đề");
    const gid = b.groupId ? num(b.groupId) : null;
    if (gid && !(await membership(gid, user.id))) bad("Bạn chưa tham gia nhóm", 403);
    const kind = ["post", "question", "doc", "exam", "lecture"].includes(str(b.kind, 10)) ? str(b.kind, 10) : "post";
    const [p] = await db.insert(posts).values({ userId: user.id, groupId: gid, kind, title, body: str(b.body, 8000), refId: b.refId ? num(b.refId) : null }).returning({ id: posts.id });
    await addXp(user.id, 3);
    return { id: p.id };
  }

  if (action === "deletePost") {
    const [p] = await db.select().from(posts).where(eq(posts.id, num(b.id)));
    if (!p) bad("Không tìm thấy bài", 404);
    let allowed = p.userId === user.id || user.role === "admin";
    if (!allowed && p.groupId) {
      const m = await membership(p.groupId, user.id);
      allowed = m?.role === "owner" || m?.role === "mod";
    }
    if (!allowed) bad("Bạn không có quyền xóa", 403);
    await db.delete(comments).where(eq(comments.postId, p.id));
    await db.delete(postLikes).where(eq(postLikes.postId, p.id));
    await db.delete(posts).where(eq(posts.id, p.id));
    return { ok: true };
  }

  if (action === "comment") {
    const text = str(b.body, 3000);
    if (!text) bad("Bình luận trống");
    const [p] = await db.select().from(posts).where(eq(posts.id, num(b.postId)));
    if (!p) bad("Không tìm thấy bài", 404);
    if (p.groupId && !(await membership(p.groupId, user.id))) bad("Bạn chưa tham gia nhóm", 403);
    const [c] = await db.insert(comments).values({ postId: p.id, userId: user.id, parentId: b.parentId ? num(b.parentId) : null, body: text }).returning({ id: comments.id });
    if (p.userId !== user.id) await notify(p.userId, `${user.name} đã bình luận bài của bạn`, text.slice(0, 100), `/community/posts/${p.id}`);
    await addXp(user.id, p.kind === "question" ? 8 : 2);
    await checkBadges(user.id);
    return { id: c.id };
  }

  if (action === "like") {
    const pid = num(b.postId);
    const [ex] = await db.select().from(postLikes).where(and(eq(postLikes.postId, pid), eq(postLikes.userId, user.id)));
    if (ex) {
      await db.delete(postLikes).where(and(eq(postLikes.postId, pid), eq(postLikes.userId, user.id)));
      await db.update(posts).set({ likes: sql`greatest(${posts.likes} - 1, 0)` }).where(eq(posts.id, pid));
      return { liked: false };
    }
    await db.insert(postLikes).values({ postId: pid, userId: user.id });
    await db.update(posts).set({ likes: sql`${posts.likes} + 1` }).where(eq(posts.id, pid));
    return { liked: true };
  }

  if (action === "solve") {
    await db.update(posts).set({ solved: Boolean(b.solved) }).where(and(eq(posts.id, num(b.postId)), eq(posts.userId, user.id)));
    return { ok: true };
  }

  if (action === "sendMessage") {
    const gid = num(b.groupId);
    if (!(await membership(gid, user.id))) bad("Bạn chưa tham gia nhóm", 403);
    const text = str(b.body, 2000);
    if (!text) bad("Tin nhắn trống");
    await db.insert(groupMessages).values({ groupId: gid, userId: user.id, body: text });
    return { ok: true };
  }

  if (action === "createContest") {
    const gid = b.groupId ? num(b.groupId) : null;
    if (gid) {
      const m = await membership(gid, user.id);
      if (!m || (m.role === "member" && user.role === "student")) bad("Chỉ chủ nhóm/quản trị hoặc giáo viên mới tạo được cuộc thi nhóm", 403);
    } else if (user.role === "student") bad("Chỉ giáo viên hoặc quản trị viên mới tạo được cuộc thi toàn hệ thống", 403);
    const [ex] = await db.select().from(exams).where(and(eq(exams.id, num(b.examId)), eq(exams.userId, user.id)));
    if (!ex) bad("Bạn chỉ có thể dùng đề của chính mình");
    const startAt = new Date(String(b.startAt));
    const endAt = new Date(String(b.endAt));
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) bad("Thời gian cuộc thi không hợp lệ");
    await db.update(exams).set({ shared: true }).where(eq(exams.id, ex.id));
    const [c] = await db.insert(contests).values({ title: str(b.title, 160) || ex.title, examId: ex.id, groupId: gid, creatorId: user.id, startAt, endAt }).returning({ id: contests.id });
    if (gid) {
      const members = await db.select({ id: groupMembers.userId }).from(groupMembers).where(eq(groupMembers.groupId, gid));
      for (const m of members) if (m.id !== user.id) await notify(m.id, `🏁 Cuộc thi mới: ${str(b.title, 160) || ex.title}`, "Tham gia để leo bảng xếp hạng!", "/community?tab=contests");
    }
    return { id: c.id };
  }
  return bad("Hành động không hợp lệ");
});
