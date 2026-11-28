import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { addXp } from "@/lib/gamify";

export const GET = authed(async (req, user) => {
  const q = query(req);
  const id = num(q.get("id"));
  if (id) {
    const [d] = await db.select().from(documents).where(and(eq(documents.id, id), or(eq(documents.userId, user.id), eq(documents.shared, true))));
    if (!d) bad("Không tìm thấy tài liệu", 404);
    return { document: d };
  }
  const term = str(q.get("q"), 100);
  const subject = str(q.get("subject"), 20);
  const conds = [eq(documents.userId, user.id)];
  if (subject) conds.push(eq(documents.subject, subject));
  if (term) conds.push(or(ilike(documents.title, `%${term}%`), ilike(documents.content, `%${term}%`))!);
  const rows = await db
    .select({ id: documents.id, title: documents.title, kind: documents.kind, subject: documents.subject, grade: documents.grade, sourceUrl: documents.sourceUrl, sourceName: documents.sourceName, license: documents.license, snippet: documents.snippet, shared: documents.shared, createdAt: documents.createdAt, size: documents.content })
    .from(documents)
    .where(and(...conds))
    .orderBy(desc(documents.id))
    .limit(200);
  return { documents: rows.map((r) => ({ ...r, size: r.size.length })) };
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);
  if (action === "add") {
    const title = str(b.title, 200);
    if (!title) bad("Vui lòng nhập tiêu đề");
    const content = str(b.content, 400_000);
    const [d] = await db
      .insert(documents)
      .values({ userId: user.id, title, kind: str(b.kind, 10) || "text", subject: str(b.subject, 20) || "khac", grade: b.grade ? num(b.grade) : null, content, snippet: content.slice(0, 200) })
      .returning({ id: documents.id });
    await addXp(user.id, 5);
    return { id: d.id };
  }
  if (action === "delete") {
    await db.delete(documents).where(and(eq(documents.id, num(b.id)), eq(documents.userId, user.id)));
    return { ok: true };
  }
  if (action === "share") {
    await db.update(documents).set({ shared: Boolean(b.shared) }).where(and(eq(documents.id, num(b.id)), eq(documents.userId, user.id)));
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});
