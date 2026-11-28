import crypto from "node:crypto";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { exams, flashDecks, flashcards, groupMembers, groups, posts, questions, users, type StoredQuestion } from "@/db/schema";
import { SAMPLE_QUESTIONS } from "./sampleData";
import { awardBadge, notify } from "./gamify";
import { variantCodes } from "./exam";

export function inviteCode(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

/** Tạo dữ liệu khởi đầu cho người dùng mới: ngân hàng câu hỏi, đề mẫu, flashcard, nhóm mặc định. */
export async function ensureSeed(userId: number, grade: number): Promise<void> {
  const [u] = await db.select({ seeded: users.seeded }).from(users).where(eq(users.id, userId));
  if (!u || u.seeded) return;
  await db.update(users).set({ seeded: true }).where(eq(users.id, userId));

  await db.insert(questions).values(
    SAMPLE_QUESTIONS.map((q) => ({
      userId,
      subject: q.subject,
      grade: q.grade,
      topic: q.topic,
      level: q.level,
      type: "mcq",
      text: q.text,
      options: q.options,
      answer: q.answer,
      explanation: q.explanation,
    })),
  );

  const toStored = (q: (typeof SAMPLE_QUESTIONS)[number]): StoredQuestion => ({
    text: q.text, options: q.options, answer: q.answer, explanation: q.explanation, level: q.level, type: "mcq", topic: q.topic, subject: q.subject,
  });
  const math = SAMPLE_QUESTIONS.filter((q) => q.subject === "toan");
  await db.insert(exams).values([
    { userId, title: "Đề thi thử THPT 2026 – Toán (mẫu)", subject: "toan", grade: 12, durationMin: 20, codes: variantCodes(4), questions: math.map(toStored), shared: true },
    { userId, title: "Đề tổng hợp Lý – Hóa – Sinh", subject: "khac", grade: 12, durationMin: 15, codes: variantCodes(2, 201), questions: SAMPLE_QUESTIONS.filter((q) => ["ly", "hoa", "sinh"].includes(q.subject)).map(toStored), shared: true },
    { userId, title: "Đề Anh – Văn cơ bản", subject: "anh", grade: 11, durationMin: 10, codes: variantCodes(2, 301), questions: SAMPLE_QUESTIONS.filter((q) => ["anh", "van"].includes(q.subject)).map(toStored), shared: true },
  ]);

  const [deck] = await db.insert(flashDecks).values({ userId, title: "Công thức cần nhớ", subject: "toan" }).returning({ id: flashDecks.id });
  const cards = [
    ["Công thức nghiệm phương trình bậc hai?", "x = (−b ± √Δ)/(2a), Δ = b² − 4ac"],
    ["Thể tích hình chóp?", "V = (1/3)·S_đáy·h"],
    ["Đạo hàm của xⁿ?", "n·xⁿ⁻¹"],
    ["Chu kì con lắc lò xo?", "T = 2π√(m/k)"],
    ["Công thức tính pH?", "pH = −log[H⁺]"],
    ["Nguyên tắc bổ sung ADN?", "A–T (2 liên kết H), G–X (3 liên kết H)"],
  ];
  await db.insert(flashcards).values(cards.map(([front, back]) => ({ deckId: deck.id, userId, front, back })));

  // nhóm mặc định (chỉ tạo một lần cho cả hệ thống)
  const [g] = await db.select({ n: count() }).from(groups);
  if (g.n === 0) {
    const defaults = [
      { name: "Team 12A1 – Cùng nhau tiến bộ", description: "Nhóm ôn thi tốt nghiệp THPT, chia sẻ đề và giải đáp thắc mắc.", subject: "all" },
      { name: "Luyện đề THPT Toán", description: "Thi đấu và trao đổi đề Toán mỗi tuần.", subject: "toan" },
      { name: "English Lovers", description: "Luyện ngữ pháp, từ vựng và đề tiếng Anh.", subject: "anh" },
    ];
    for (const d of defaults) {
      const [row] = await db.insert(groups).values({ ...d, ownerId: userId, inviteCode: inviteCode(), isPublic: true }).returning({ id: groups.id });
      await db.insert(groupMembers).values({ groupId: row.id, userId, role: "owner" });
      await db.insert(posts).values({ userId, groupId: row.id, kind: "post", title: "Chào mừng đến với nhóm!", body: "Hãy giới thiệu bản thân, đặt câu hỏi và chia sẻ tài liệu học tập nhé 🎉" });
    }
  }
  await awardBadge(userId, "first_login");
  await notify(userId, "Chào mừng đến Ultra Study AI 🎉", "Hãy thêm khóa học đầu tiên, làm đề thi mẫu và bắt đầu chuỗi học tập của bạn!", "/courses");
  void grade;
}
