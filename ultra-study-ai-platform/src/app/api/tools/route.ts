import { and, asc, count, desc, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { flashDecks, flashcards, notes } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { llmJson } from "@/lib/ai";
import { aiGenerateQuestions } from "@/lib/aiTasks";
import { addXp, checkBadges } from "@/lib/gamify";
import { DICTIONARY, formatMath, generateFlashcards, searchKB, solveMath, summarize } from "@/lib/localAi";

export const GET = authed(async (req, user) => {
  const q = query(req);
  const what = q.get("what");
  if (what === "decks") {
    const rows = await db
      .select({ id: flashDecks.id, title: flashDecks.title, subject: flashDecks.subject, total: count(flashcards.id), due: sql<number>`count(${flashcards.id}) filter (where ${flashcards.dueAt} <= now())::int` })
      .from(flashDecks)
      .leftJoin(flashcards, eq(flashcards.deckId, flashDecks.id))
      .where(eq(flashDecks.userId, user.id))
      .groupBy(flashDecks.id)
      .orderBy(desc(flashDecks.id));
    return { decks: rows };
  }
  if (what === "cards") {
    const deckId = num(q.get("deckId"));
    const due = q.get("due") === "1";
    const rows = await db.select().from(flashcards).where(and(eq(flashcards.userId, user.id), eq(flashcards.deckId, deckId), due ? lte(flashcards.dueAt, new Date()) : sql`true`)).orderBy(asc(flashcards.dueAt)).limit(200);
    return { cards: rows };
  }
  if (what === "notes") {
    const rows = await db.select().from(notes).where(eq(notes.userId, user.id)).orderBy(desc(notes.pinned), desc(notes.updatedAt));
    return { notes: rows };
  }
  if (what === "dictionary") {
    const w = str(q.get("w"), 60).toLowerCase();
    if (!w) bad("Nhập từ cần tra");
    const local = DICTIONARY[w];
    let web: { phonetic?: string; meanings: { pos: string; defs: string[] }[] } | null = null;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w)}`, { signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        const d = (await r.json()) as { phonetic?: string; meanings?: { partOfSpeech: string; definitions: { definition: string }[] }[] }[];
        web = { phonetic: d[0]?.phonetic, meanings: (d[0]?.meanings ?? []).slice(0, 3).map((m) => ({ pos: m.partOfSpeech, defs: m.definitions.slice(0, 2).map((x) => x.definition) })) };
      }
    } catch {
      web = null;
    }
    const kb = searchKB(w, 1)[0];
    return { word: w, local: local ?? null, web, kb: kb ? { title: kb.title, content: kb.content } : null, suggestions: Object.keys(DICTIONARY).filter((k) => k.startsWith(w.slice(0, 2))).slice(0, 8) };
  }
  return bad("Không hợp lệ");
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);

  if (action === "createDeck") {
    const title = str(b.title, 100);
    if (!title) bad("Nhập tên bộ thẻ");
    const [d] = await db.insert(flashDecks).values({ userId: user.id, title, subject: str(b.subject, 20) || "khac" }).returning({ id: flashDecks.id });
    return { id: d.id };
  }
  if (action === "deleteDeck") {
    const id = num(b.id);
    await db.delete(flashcards).where(and(eq(flashcards.deckId, id), eq(flashcards.userId, user.id)));
    await db.delete(flashDecks).where(and(eq(flashDecks.id, id), eq(flashDecks.userId, user.id)));
    return { ok: true };
  }
  if (action === "addCards") {
    const [d] = await db.select().from(flashDecks).where(and(eq(flashDecks.id, num(b.deckId)), eq(flashDecks.userId, user.id)));
    if (!d) bad("Không tìm thấy bộ thẻ", 404);
    const arr = (Array.isArray(b.cards) ? b.cards : []) as { front?: unknown; back?: unknown }[];
    const rows = arr.map((c) => ({ deckId: d.id, userId: user.id, front: str(c.front, 600), back: str(c.back, 1200) })).filter((c) => c.front && c.back);
    if (!rows.length) bad("Thẻ trống");
    await db.insert(flashcards).values(rows);
    await checkBadges(user.id);
    return { created: rows.length };
  }
  if (action === "deleteCard") {
    await db.delete(flashcards).where(and(eq(flashcards.id, num(b.id)), eq(flashcards.userId, user.id)));
    return { ok: true };
  }
  if (action === "review") {
    // SM-2 đơn giản: quality 0..5 (0 = quên, 3 = khó, 4 = tốt, 5 = dễ)
    const [c] = await db.select().from(flashcards).where(and(eq(flashcards.id, num(b.id)), eq(flashcards.userId, user.id)));
    if (!c) bad("Không tìm thấy thẻ", 404);
    const quality = Math.min(5, Math.max(0, num(b.quality, 3)));
    let { ease, intervalDays, reps } = c;
    if (quality < 3) {
      reps = 0;
      intervalDays = 0;
    } else {
      reps += 1;
      intervalDays = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(intervalDays * ease);
    }
    ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    const dueAt = quality < 3 ? new Date(Date.now() + 5 * 60_000) : new Date(Date.now() + intervalDays * 86400_000);
    await db.update(flashcards).set({ ease, intervalDays, reps, dueAt }).where(eq(flashcards.id, c.id));
    await addXp(user.id, 1);
    return { intervalDays, dueAt };
  }
  if (action === "genCards") {
    const text = str(b.text, 60_000);
    if (text.length < 40) bad("Tài liệu quá ngắn");
    const n = Math.min(num(b.count, 12), 30);
    const ai = await llmJson<{ cards?: { front: string; back: string }[] }>("Bạn tạo flashcard học tập cho học sinh THPT.", `Tạo ${n} flashcard (mặt trước là câu hỏi/thuật ngữ, mặt sau là đáp án ngắn gọn) từ nội dung:\n"""${text.slice(0, 8000)}"""\nTrả JSON {"cards":[{"front":"","back":""}]}`);
    if (ai?.cards?.length) return { cards: ai.cards.slice(0, n), engine: "ai" };
    return { cards: generateFlashcards(text, n), engine: "local" };
  }

  if (action === "saveNote") {
    const data = { title: str(b.title, 160) || "Ghi chú mới", body: str(b.body, 50_000), color: /^#[0-9a-f]{6}$/i.test(str(b.color, 7)) ? str(b.color, 7) : "#6d5dfc", pinned: Boolean(b.pinned), tags: str(b.tags, 120), updatedAt: new Date() };
    if (b.id) {
      await db.update(notes).set(data).where(and(eq(notes.id, num(b.id)), eq(notes.userId, user.id)));
      return { id: num(b.id) };
    }
    const [n] = await db.insert(notes).values({ userId: user.id, ...data }).returning({ id: notes.id });
    return { id: n.id };
  }
  if (action === "deleteNote") {
    await db.delete(notes).where(and(eq(notes.id, num(b.id)), eq(notes.userId, user.id)));
    return { ok: true };
  }

  if (action === "solve") {
    const r = solveMath(str(b.input, 500));
    if (!r) return { ok: false, message: "Chưa nhận diện được bài toán. Thử: 'x^2 - 5x + 6 = 0', '2x + 3 = 11', 'đạo hàm của x^3 + 2x', 'tích phân từ 0 đến 1 của 2x', hoặc biểu thức như (3+4)*5." };
    return { ok: true, result: r, markdown: formatMath(r) };
  }

  if (action === "mindmap") {
    const topic = str(b.topic, 200);
    const text = str(b.text, 20_000);
    if (!topic && !text) bad("Nhập chủ đề hoặc dán văn bản");
    const ai = await llmJson<{ center?: string; branches?: { label: string; children: string[] }[] }>("Bạn tạo sơ đồ tư duy học tập.", `Tạo sơ đồ tư duy 5-7 nhánh, mỗi nhánh 2-4 ý con, cho chủ đề "${topic}"${text ? ` dựa trên:\n"""${text.slice(0, 6000)}"""` : ""}. Trả JSON {"center":"","branches":[{"label":"","children":[""]}]}`);
    if (ai?.branches?.length) return { mind: { center: ai.center || topic, branches: ai.branches.slice(0, 8) }, engine: "ai" };
    if (text.length > 100) {
      const paras = text.split(/\n{1,}/).map((p) => p.trim()).filter((p) => p.length > 20);
      const sums = summarize(text, 12);
      const heads = paras.filter((p) => p.length < 70).slice(0, 6);
      const groupsArr = (heads.length >= 3 ? heads : sums.slice(0, 5)).map((h, i) => ({ label: h.slice(0, 40), children: sums.slice(i * 2, i * 2 + 2).map((s) => s.slice(0, 55)) }));
      return { mind: { center: topic || "Tài liệu", branches: groupsArr }, engine: "local" };
    }
    const kb = searchKB(topic, 1)[0];
    if (kb) {
      const lines = kb.content.split("\n").filter((l) => l.trim() && !l.startsWith("##")).map((l) => l.replace(/^[-\d.\s]+/, "").replace(/\*\*/g, ""));
      return { mind: { center: kb.title, branches: lines.slice(0, 6).map((l) => ({ label: l.split(/[:.(]/)[0].slice(0, 36), children: [l.slice(0, 70)] })) }, engine: "local" };
    }
    return { mind: { center: topic, branches: ["Định nghĩa", "Tính chất", "Công thức", "Ví dụ", "Bài tập", "Ứng dụng"].map((x) => ({ label: x, children: [`${x} của ${topic}`] })) }, engine: "local" };
  }

  if (action === "genQuestions") {
    const r = await aiGenerateQuestions({ topic: str(b.topic, 200) || "Tài liệu", subject: str(b.subject, 20) || "khac", grade: num(b.grade, user.grade), level: str(b.level, 5) || "mix", count: Math.min(num(b.count, 8), 20), source: str(b.text, 60_000) });
    return r;
  }
  return bad("Hành động không hợp lệ");
});
