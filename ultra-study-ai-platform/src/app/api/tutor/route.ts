import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, lessons } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { aiConfigured, llm, TUTOR_SYSTEM } from "@/lib/ai";
import { aiChat, aiGenerateQuestions } from "@/lib/aiTasks";
import { evalExpr, localTutor, searchKB, solveMath } from "@/lib/localAi";
import { weakTopics } from "@/lib/stats";
import { subjectOf } from "@/lib/subjects";

export const GET = authed(async (req, user) => {
  const thread = str(query(req).get("thread"), 40) || "main";
  const rows = await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.thread, thread))).orderBy(asc(chatMessages.id)).limit(200);
  return { messages: rows, ai: aiConfigured() };
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);

  if (action === "chat") {
    const message = str(b.message, 4000);
    if (!message) bad("Hãy nhập câu hỏi");
    const thread = str(b.thread, 40) || "main";
    const doc = str(b.doc, 60_000);
    const mode = str(b.mode, 10);
    await db.insert(chatMessages).values({ userId: user.id, thread, role: "user", content: message });
    const hist = (await db.select().from(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.thread, thread))).orderBy(desc(chatMessages.id)).limit(12)).reverse();
    let reply = await aiChat(hist.map((h) => ({ role: h.role as "user" | "assistant", content: h.content })), { doc, mode, grade: user.grade });
    const engine = reply ? "ai" : "local";
    if (!reply) reply = localTutor(message, { docText: doc, grade: user.grade, mode });
    await db.insert(chatMessages).values({ userId: user.id, thread, role: "assistant", content: reply });
    return { reply, engine };
  }

  if (action === "clear") {
    await db.delete(chatMessages).where(and(eq(chatMessages.userId, user.id), eq(chatMessages.thread, str(b.thread, 40) || "main")));
    return { ok: true };
  }

  if (action === "exercises") {
    const topic = str(b.topic, 200);
    if (!topic) bad("Hãy nhập chủ đề");
    const r = await aiGenerateQuestions({ topic, subject: str(b.subject, 20) || "toan", grade: num(b.grade, user.grade), level: str(b.level, 5) || "mix", count: Math.min(num(b.count, 5), 15) });
    return r;
  }

  if (action === "gaps") {
    const weak = await weakTopics(user.id, 6);
    const unfinished = await db.select({ title: lessons.title, progress: lessons.progress }).from(lessons).where(and(eq(lessons.userId, user.id), eq(lessons.completed, false))).limit(5);
    let advice: string | null = null;
    if (weak.length) {
      advice = await llm(
        [
          { role: "system", content: TUTOR_SYSTEM },
          { role: "user", content: `Dữ liệu học sinh lớp ${user.grade}. Chủ đề yếu (độ chính xác): ${weak.map((w) => `${w.topic} (${subjectOf(w.subject).name}) ${w.accuracy}%`).join("; ")}. Hãy phát hiện lỗ hổng kiến thức, nguyên nhân thường gặp và lộ trình ôn 7 ngày.` },
        ],
        { maxTokens: 1200 },
      );
    }
    if (!advice) {
      advice = weak.length
        ? "### 🔍 Lỗ hổng kiến thức phát hiện\n" + weak.map((w) => `- **${w.topic}** (${subjectOf(w.subject).name}): đúng ${w.accuracy}% – sai ${w.wrong}/${w.total} câu`).join("\n") + "\n\n### 📅 Gợi ý ôn tập 7 ngày\n" + weak.slice(0, 3).map((w, i) => `- Ngày ${i * 2 + 1}–${i * 2 + 2}: ôn lại lý thuyết **${w.topic}**, làm lại các câu sai trong *Sổ câu sai*, rồi tạo 10 câu luyện tập.`).join("\n") + "\n- Ngày 7: làm đề tổng hợp và so sánh kết quả."
        : "Bạn chưa có dữ liệu bài thi. Hãy làm một đề trong mục **Trộn đề thi** để mình phân tích điểm yếu chính xác nhé!";
    }
    return { weak, unfinished, advice };
  }

  if (action === "plan") {
    const goal = str(b.goal, 300) || "Ôn thi cuối kỳ";
    const days = Math.min(num(b.days, 14), 60);
    const hours = Math.min(num(b.hours, 2), 8);
    const subjects = Array.isArray(b.subjects) ? b.subjects.map((s) => str(s, 20)).filter(Boolean) : ["toan"];
    const weak = await weakTopics(user.id, 5);
    let plan = await llm(
      [
        { role: "system", content: TUTOR_SYSTEM },
        { role: "user", content: `Lập kế hoạch học cá nhân cho học sinh lớp ${user.grade}. Mục tiêu: ${goal}. Số ngày: ${days}. Thời gian/ngày: ${hours} giờ. Môn: ${subjects.map((s) => subjectOf(s).name).join(", ")}. Chủ đề yếu: ${weak.map((w) => w.topic).join(", ") || "chưa có dữ liệu"}. Trình bày bảng theo tuần bằng Markdown, có ngày nghỉ và ôn tập định kỳ.` },
      ],
      { maxTokens: 1800 },
    );
    if (!plan) {
      const per = Math.max(1, Math.round((hours * 60) / subjects.length));
      const lines = [`### 🗓️ Kế hoạch ${days} ngày – ${goal}`, `Mỗi ngày **${hours} giờ**, chia đều **${per} phút/môn** (${subjects.map((s) => subjectOf(s).name).join(", ")}).`, ""];
      for (let w = 0; w < Math.ceil(days / 7); w++) {
        lines.push(`**Tuần ${w + 1}:**`);
        lines.push(w === 0 ? "- Ôn lại lý thuyết nền tảng + làm bài tập cơ bản." : w === Math.ceil(days / 7) - 1 ? "- Làm đề tổng hợp bấm giờ, chữa lỗi sai, ôn công thức." : "- Luyện bài tập vận dụng theo chuyên đề, làm đề 45 phút cuối tuần.");
        if (weak.length) lines.push(`- Ưu tiên chủ đề yếu: ${weak.map((x) => x.topic).join(", ")}`);
        lines.push("- Chủ nhật: nghỉ nhẹ + xem lại sổ câu sai.\n");
      }
      plan = lines.join("\n");
    }
    return { plan };
  }

  if (action === "analyzeWork") {
    const q = str(b.question, 2000);
    const work = str(b.work, 6000);
    if (!q || !work) bad("Hãy nhập đề bài và bài làm");
    const ai = await llm(
      [
        { role: "system", content: TUTOR_SYSTEM },
        { role: "user", content: `Chấm bài làm sau và phân tích lỗi sai.\nĐề: ${q}\nBài làm: ${work}\nHãy nêu: (1) kết luận đúng/sai, (2) từng lỗi sai và nguyên nhân, (3) lời giải đúng từng bước, (4) cách tránh lỗi.` },
      ],
      { maxTokens: 1500 },
    );
    if (ai) return { feedback: ai, engine: "ai" };
    const m = solveMath(q);
    if (m) {
      const nums = [...work.matchAll(/-?\d+(?:[.,]\d+)?/g)].map((x) => Number(x[0].replace(",", ".")));
      const expected = [...m.answer.matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => Number(x[0]));
      const okAll = expected.length > 0 && expected.every((e) => nums.some((n) => Math.abs(n - e) < 1e-6));
      let ev = "";
      try { ev = evalExpr(q) ? "" : ""; } catch { ev = ""; }
      return { feedback: `${okAll ? "✅ **Kết quả của bạn khớp với đáp án chuẩn.**" : "⚠️ **Kết quả của bạn chưa khớp đáp án chuẩn – hãy kiểm tra lại các bước tính.**"}\n\n${m.title}\n${m.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\n**Đáp án chuẩn: ${m.answer}**${ev}`, engine: "local" };
    }
    const kb = searchKB(q, 1)[0];
    return { feedback: `Chế độ ngoại tuyến chưa thể chấm sâu bài này.${kb ? `\n\nĐối chiếu với kiến thức **${kb.title}**:\n${kb.content}` : ""}\n\nHãy cấu hình AI_API_KEY để AI phân tích chi tiết từng lỗi sai.`, engine: "local" };
  }
  return bad("Hành động không hợp lệ");
});
