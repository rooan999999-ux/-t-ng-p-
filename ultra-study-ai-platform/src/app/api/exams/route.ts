import { and, desc, eq, inArray, ilike, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { attempts, contests, exams, questions, studySessions, users, wrongBook, type AttemptItem, type AttemptResultItem, type StoredQuestion } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { aiGenerateQuestions, aiGradeEssay } from "@/lib/aiTasks";
import { buildVariant, finalScore, gradeMcq, parseQuestions, pickByMatrix, variantCodes, type Q } from "@/lib/exam";
import { addXp, checkBadges, notify } from "@/lib/gamify";
import { generateQuestionsFromText } from "@/lib/localAi";

const toStored = (q: Q): StoredQuestion => ({ text: q.text, options: q.options, answer: q.answer, explanation: q.explanation, level: q.level, type: q.type, topic: q.topic, subject: q.subject, points: q.points });

function sanitize(variant: AttemptItem[]) {
  return variant.map((q) => ({ text: q.text, options: q.options, type: q.type, level: q.level, topic: q.topic, subject: q.subject, points: q.points ?? 1 }));
}

export const GET = authed(async (req, user) => {
  const q = query(req);
  if (q.get("bank")) {
    const conds = [eq(questions.userId, user.id)];
    if (q.get("subject")) conds.push(eq(questions.subject, q.get("subject")!));
    if (q.get("grade")) conds.push(eq(questions.grade, num(q.get("grade"))));
    if (q.get("level")) conds.push(eq(questions.level, q.get("level")!));
    if (q.get("q")) conds.push(ilike(questions.text, `%${str(q.get("q"), 80)}%`));
    const rows = await db.select().from(questions).where(and(...conds)).orderBy(desc(questions.id)).limit(500);
    return { questions: rows };
  }
  if (q.get("wrong")) {
    const rows = await db.select().from(wrongBook).where(eq(wrongBook.userId, user.id)).orderBy(desc(wrongBook.id)).limit(200);
    return { wrong: rows };
  }
  if (q.get("history")) {
    const rows = await db
      .select({ id: attempts.id, examId: attempts.examId, title: exams.title, subject: exams.subject, score: attempts.score, code: attempts.code, status: attempts.status, startedAt: attempts.startedAt, submittedAt: attempts.submittedAt, durationSec: attempts.durationSec })
      .from(attempts)
      .innerJoin(exams, eq(exams.id, attempts.examId))
      .where(eq(attempts.userId, user.id))
      .orderBy(desc(attempts.id))
      .limit(100);
    return { history: rows };
  }
  if (q.get("shared")) {
    const rows = await db
      .select({ id: exams.id, title: exams.title, subject: exams.subject, grade: exams.grade, durationMin: exams.durationMin, plays: exams.plays, author: users.name, count: sql<number>`jsonb_array_length(${exams.questions})::int` })
      .from(exams)
      .innerJoin(users, eq(users.id, exams.userId))
      .where(and(eq(exams.shared, true), ne(exams.userId, user.id)))
      .orderBy(desc(exams.plays), desc(exams.id))
      .limit(60);
    return { exams: rows };
  }
  const attemptId = num(q.get("attempt"));
  if (attemptId) {
    const [a] = await db.select().from(attempts).where(and(eq(attempts.id, attemptId), eq(attempts.userId, user.id)));
    if (!a) bad("Không tìm thấy bài làm", 404);
    const [ex] = await db.select({ title: exams.title, durationMin: exams.durationMin, subject: exams.subject }).from(exams).where(eq(exams.id, a.examId));
    if (a.status === "running") {
      return { attempt: { id: a.id, status: a.status, code: a.code, endsAt: a.endsAt, startedAt: a.startedAt, answers: a.answers, title: ex?.title, subject: ex?.subject }, items: sanitize(a.variant), serverNow: Date.now() };
    }
    return { attempt: { id: a.id, status: a.status, code: a.code, score: a.score, answers: a.answers, startedAt: a.startedAt, submittedAt: a.submittedAt, durationSec: a.durationSec, title: ex?.title, subject: ex?.subject }, items: a.variant, result: a.result };
  }
  const id = num(q.get("id"));
  if (id) {
    const [ex] = await db.select().from(exams).where(eq(exams.id, id));
    if (!ex) bad("Không tìm thấy đề thi", 404);
    if (ex.userId !== user.id) {
      if (!ex.shared) bad("Bạn không có quyền xem đề này", 403);
      return { exam: { ...ex, questions: undefined, count: ex.questions.length }, owner: false };
    }
    return { exam: ex, owner: true };
  }
  const rows = await db
    .select({ id: exams.id, title: exams.title, subject: exams.subject, grade: exams.grade, durationMin: exams.durationMin, shared: exams.shared, plays: exams.plays, codes: exams.codes, createdAt: exams.createdAt, count: sql<number>`jsonb_array_length(${exams.questions})::int` })
    .from(exams)
    .where(eq(exams.userId, user.id))
    .orderBy(desc(exams.id));
  const open = await db.select({ id: attempts.id, examId: attempts.examId }).from(attempts).where(and(eq(attempts.userId, user.id), eq(attempts.status, "running")));
  return { exams: rows, running: open };
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 30);

  if (action === "addQuestion") {
    const text = str(b.text, 4000);
    const type = b.type === "essay" ? "essay" : "mcq";
    const options = Array.isArray(b.options) ? b.options.map((o) => str(o, 500)).filter(Boolean) : [];
    if (!text) bad("Vui lòng nhập nội dung câu hỏi");
    if (type === "mcq" && options.length < 2) bad("Câu trắc nghiệm cần ít nhất 2 đáp án");
    const [r] = await db.insert(questions).values({ userId: user.id, subject: str(b.subject, 20) || "toan", grade: num(b.grade, 11), topic: str(b.topic, 100), level: str(b.level, 5) || "th", type, text, options: type === "mcq" ? options : [], answer: Math.min(Math.max(num(b.answer), 0), Math.max(options.length - 1, 0)), explanation: str(b.explanation, 4000) }).returning();
    return { question: r };
  }

  if (action === "deleteQuestion") {
    await db.delete(questions).where(and(eq(questions.id, num(b.id)), eq(questions.userId, user.id)));
    return { ok: true };
  }

  if (action === "parse" || action === "genFromText" || action === "aiQuestions") {
    const subject = str(b.subject, 20) || "toan";
    const topic = str(b.topic, 100);
    const grade = num(b.grade, 11);
    let qs: Q[] = [];
    let warnings: string[] = [];
    let engine = "parser";
    if (action === "parse") {
      const r = parseQuestions(str(b.text, 400_000), { subject, topic });
      qs = r.questions;
      warnings = r.warnings;
    } else if (action === "genFromText") {
      const text = str(b.text, 400_000);
      if (text.length < 80) bad("Tài liệu quá ngắn để tạo câu hỏi");
      const r = await aiGenerateQuestions({ topic: topic || "Tài liệu", subject, grade, level: str(b.level, 5) || "mix", count: Math.min(num(b.count, 10), 40), source: text });
      qs = r.questions;
      engine = r.engine;
      if (r.engine === "local") warnings.push("Đang dùng chế độ ngoại tuyến: câu hỏi điền khuyết được tạo từ tài liệu. Cấu hình AI_API_KEY để có câu hỏi chất lượng cao hơn.");
      if (qs.length === 0) qs = generateQuestionsFromText(text, 10, subject, topic);
    } else {
      if (!topic) bad("Hãy nhập chủ đề");
      const r = await aiGenerateQuestions({ topic, subject, grade, level: str(b.level, 5) || "mix", count: Math.min(num(b.count, 10), 30) });
      qs = r.questions;
      engine = r.engine;
      if (r.engine === "local") warnings.push("Chưa cấu hình AI_API_KEY – hiển thị câu hỏi phù hợp nhất từ ngân hàng mẫu.");
    }
    let saved = 0;
    if (b.save === true && qs.length) {
      await db.insert(questions).values(qs.map((x) => ({ userId: user.id, subject: x.subject || subject, grade, topic: x.topic || topic, level: x.level, type: x.type, text: x.text, options: x.options, answer: x.answer, explanation: x.explanation })));
      saved = qs.length;
    }
    return { questions: qs, warnings, saved, engine };
  }

  if (action === "createExam") {
    const title = str(b.title, 200);
    if (!title) bad("Vui lòng nhập tên đề thi");
    let list: Q[] = [];
    if (Array.isArray(b.questionIds) && b.questionIds.length) {
      const ids = b.questionIds.map((x) => num(x)).filter(Boolean);
      const rows = await db.select().from(questions).where(and(eq(questions.userId, user.id), inArray(questions.id, ids)));
      const map = new Map(rows.map((r) => [r.id, r]));
      list = ids.map((i) => map.get(i)).filter((r): r is NonNullable<typeof r> => Boolean(r)).map((r) => ({ text: r.text, options: r.options, answer: r.answer, explanation: r.explanation, level: r.level, type: r.type as "mcq" | "essay", topic: r.topic, subject: r.subject }));
    } else if (Array.isArray(b.questions) && b.questions.length) {
      list = (b.questions as Q[]).slice(0, 200).map((x) => ({ text: str(x.text, 4000), options: Array.isArray(x.options) ? x.options.map((o) => str(o, 500)) : [], answer: num(x.answer), explanation: str(x.explanation, 4000), level: str(x.level, 5) || "th", type: x.type === "essay" ? "essay" : "mcq", topic: str(x.topic, 100), subject: str(x.subject, 20) || "toan", points: x.type === "essay" ? 2 : undefined }));
    } else if (b.matrix && typeof b.matrix === "object") {
      const conds = [eq(questions.userId, user.id)];
      if (b.matrixSubject) conds.push(eq(questions.subject, str(b.matrixSubject, 20)));
      if (b.matrixGrade) conds.push(eq(questions.grade, num(b.matrixGrade)));
      if (b.matrixTopic) conds.push(ilike(questions.topic, `%${str(b.matrixTopic, 80)}%`));
      const bank = (await db.select().from(questions).where(and(...conds))).map((r) => ({ text: r.text, options: r.options, answer: r.answer, explanation: r.explanation, level: r.level, type: r.type as "mcq" | "essay", topic: r.topic, subject: r.subject }));
      const m: Record<string, number> = {};
      for (const [k, v] of Object.entries(b.matrix as Record<string, unknown>)) m[k] = Math.min(num(v), 100);
      const r = pickByMatrix(bank, m);
      if (r.shortage.length) bad("Ngân hàng không đủ câu theo ma trận (" + r.shortage.join("; ") + ")");
      list = r.picked;
    }
    list = list.filter((x) => x.text && (x.type === "essay" || x.options.length >= 2));
    if (list.length === 0) bad("Đề thi chưa có câu hỏi nào");
    const codeCount = Math.min(Math.max(num(b.codeCount, 4), 1), 24);
    const [ex] = await db
      .insert(exams)
      .values({ userId: user.id, title, subject: str(b.subject, 20) || list[0].subject, grade: num(b.grade, 11), durationMin: Math.min(Math.max(num(b.durationMin, 45), 1), 240), shuffleQuestions: b.shuffleQuestions !== false, shuffleOptions: b.shuffleOptions !== false, codes: variantCodes(codeCount), questions: list.map(toStored), shared: b.shared === true })
      .returning({ id: exams.id });
    return { id: ex.id, count: list.length };
  }

  if (action === "deleteExam") {
    await db.delete(exams).where(and(eq(exams.id, num(b.id)), eq(exams.userId, user.id)));
    return { ok: true };
  }
  if (action === "shareExam") {
    await db.update(exams).set({ shared: Boolean(b.shared) }).where(and(eq(exams.id, num(b.id)), eq(exams.userId, user.id)));
    return { ok: true };
  }
  if (action === "cloneExam") {
    const [ex] = await db.select().from(exams).where(eq(exams.id, num(b.id)));
    if (!ex || (!ex.shared && ex.userId !== user.id)) bad("Không tìm thấy đề", 404);
    const [n] = await db.insert(exams).values({ userId: user.id, title: ex.title + " (bản sao)", subject: ex.subject, grade: ex.grade, durationMin: ex.durationMin, shuffleQuestions: ex.shuffleQuestions, shuffleOptions: ex.shuffleOptions, codes: ex.codes, questions: ex.questions }).returning({ id: exams.id });
    return { id: n.id };
  }

  if (action === "start") {
    const [ex] = await db.select().from(exams).where(eq(exams.id, num(b.examId)));
    if (!ex || (ex.userId !== user.id && !ex.shared)) bad("Không tìm thấy đề thi", 404);
    const [running] = await db.select({ id: attempts.id }).from(attempts).where(and(eq(attempts.userId, user.id), eq(attempts.examId, ex.id), eq(attempts.status, "running")));
    if (running && b.fresh !== true) return { attemptId: running.id, resumed: true };
    const contestId = b.contestId ? num(b.contestId) : null;
    let durationMin = ex.durationMin;
    if (contestId) {
      const [c] = await db.select().from(contests).where(eq(contests.id, contestId));
      if (!c || c.examId !== ex.id) bad("Cuộc thi không hợp lệ");
      const now = new Date();
      if (now < c.startAt) bad("Cuộc thi chưa bắt đầu");
      if (now > c.endAt) bad("Cuộc thi đã kết thúc");
      const [done] = await db.select({ id: attempts.id }).from(attempts).where(and(eq(attempts.userId, user.id), eq(attempts.contestId, contestId)));
      if (done) bad("Bạn đã tham gia cuộc thi này");
      durationMin = Math.min(durationMin, Math.max(1, Math.floor((c.endAt.getTime() - now.getTime()) / 60000)));
    }
    const codes = ex.codes.length ? ex.codes : ["101"];
    const code = typeof b.code === "string" && codes.includes(b.code) ? b.code : codes[Math.floor(Math.random() * codes.length)];
    const variant = buildVariant(ex.questions, { code, shuffleQuestions: ex.shuffleQuestions, shuffleOptions: ex.shuffleOptions });
    const [a] = await db.insert(attempts).values({ userId: user.id, examId: ex.id, code, variant, endsAt: new Date(Date.now() + durationMin * 60_000), contestId }).returning({ id: attempts.id });
    await db.update(exams).set({ plays: sql`${exams.plays} + 1` }).where(eq(exams.id, ex.id));
    return { attemptId: a.id, code };
  }

  if (action === "save" || action === "submit") {
    const [a] = await db.select().from(attempts).where(and(eq(attempts.id, num(b.attemptId)), eq(attempts.userId, user.id)));
    if (!a) bad("Không tìm thấy bài làm", 404);
    if (a.status !== "running") return { submitted: true, already: true };
    const incoming = (typeof b.answers === "object" && b.answers ? b.answers : {}) as Record<string, number | string>;
    const clean: Record<string, number | string> = {};
    a.variant.forEach((q, i) => {
      const v = incoming[String(i)];
      if (q.type === "mcq" && typeof v === "number" && v >= 0 && v < q.options.length) clean[String(i)] = v;
      if (q.type === "essay" && typeof v === "string") clean[String(i)] = v.slice(0, 8000);
    });
    const late = Date.now() > a.endsAt.getTime() + 30_000;
    const answers = late && action === "submit" ? a.answers : clean;
    if (action === "save") {
      if (Date.now() > a.endsAt.getTime() + 30_000) return { expired: true };
      await db.update(attempts).set({ answers: clean }).where(eq(attempts.id, a.id));
      return { saved: true };
    }
    // chấm điểm
    const graded = gradeMcq(a.variant, answers);
    const result: AttemptResultItem[] = [];
    for (let i = 0; i < a.variant.length; i++) {
      const q = a.variant[i];
      const g = graded[i];
      if (q.type === "essay") {
        const r = await aiGradeEssay(q.text, String(answers[String(i)] ?? ""), q.explanation);
        result.push({ orig: g.orig, topic: q.topic, subject: q.subject, level: q.level, type: "essay", correct: r.score >= 0.6, score: r.score, feedback: r.feedback });
      } else result.push({ orig: g.orig, topic: q.topic, subject: q.subject, level: q.level, type: "mcq", correct: g.correct, score: g.score });
    }
    const score = finalScore(a.variant, result.map((r) => r.score));
    const now = new Date();
    const durationSec = Math.min(Math.round((now.getTime() - a.startedAt.getTime()) / 1000), 24 * 3600);
    await db.update(attempts).set({ status: "submitted", answers, score, result, submittedAt: now, durationSec }).where(eq(attempts.id, a.id));
    const wrongs = a.variant.filter((q, i) => q.type === "mcq" && !result[i].correct);
    if (wrongs.length) await db.insert(wrongBook).values(wrongs.map((q) => ({ userId: user.id, subject: q.subject, topic: q.topic, text: q.text, options: q.options, answer: q.answer, explanation: q.explanation })));
    await db.insert(studySessions).values({ userId: user.id, subject: a.variant[0]?.subject ?? "khac", kind: "exam", seconds: Math.max(durationSec, 30), day: str(b.day, 10) || now.toISOString().slice(0, 10) });
    await addXp(user.id, 10 + Math.round(score * 4));
    await notify(user.id, `Kết quả bài thi: ${score}/10`, `Bạn đúng ${result.filter((r) => r.correct).length}/${result.length} câu.`, `/exams/attempt/${a.id}`);
    await checkBadges(user.id);
    return { submitted: true, attemptId: a.id, score };
  }
  return bad("Hành động không hợp lệ");
});
