import type { SlideData } from "@/db/schema";
import { llm, llmJson, TUTOR_SYSTEM } from "./ai";
import type { Q } from "./exam";
import { classifyLevel } from "./exam";
import { gradeEssayLocal, generateQuestionsFromText, localSlides, searchKB } from "./localAi";
import { SAMPLE_QUESTIONS } from "./sampleData";

type RawQ = { text?: string; options?: string[]; answer?: number | string; explanation?: string; level?: string };

function normalizeQ(r: RawQ, subject: string, topic: string): Q | null {
  if (!r.text || !Array.isArray(r.options) || r.options.length < 2) return null;
  const options = r.options.slice(0, 4).map((o) => String(o).replace(/^[A-D][.)]\s*/, ""));
  let answer = typeof r.answer === "number" ? r.answer : "ABCD".indexOf(String(r.answer ?? "A").trim().toUpperCase()[0]);
  if (answer < 0 || answer >= options.length) answer = 0;
  return { text: String(r.text), options, answer, explanation: String(r.explanation ?? ""), level: ["nb", "th", "vd", "vdc"].includes(r.level ?? "") ? r.level! : classifyLevel(String(r.text)), type: "mcq", topic, subject };
}

export async function aiGenerateQuestions(p: { topic: string; subject: string; grade: number; level: string; count: number; source?: string }): Promise<{ questions: Q[]; engine: "ai" | "local" }> {
  const levelTxt = { nb: "nhận biết", th: "thông hiểu", vd: "vận dụng", vdc: "vận dụng cao", mix: "đa dạng mức độ" }[p.level] ?? "đa dạng mức độ";
  const prompt = `Tạo ${p.count} câu hỏi trắc nghiệm 4 đáp án môn ${p.subject}, lớp ${p.grade}, chủ đề "${p.topic}", mức độ ${levelTxt}.${p.source ? `\nChỉ dựa trên tài liệu sau:\n"""${p.source.slice(0, 6000)}"""` : ""}
Trả JSON: {"questions":[{"text":"...","options":["...","...","...","..."],"answer":0,"level":"nb|th|vd|vdc","explanation":"lời giải ngắn gọn"}]} (answer là chỉ số 0-3 của đáp án đúng).`;
  const r = await llmJson<{ questions?: RawQ[] }>("Bạn là giáo viên ra đề THPT Việt Nam, đáp án phải chính xác.", prompt, 3500);
  const qs = (r?.questions ?? []).map((x) => normalizeQ(x, p.subject, p.topic)).filter((x): x is Q => x !== null);
  if (qs.length) return { questions: qs.slice(0, p.count), engine: "ai" };
  if (p.source && p.source.length > 100) return { questions: generateQuestionsFromText(p.source, p.count, p.subject, p.topic), engine: "local" };
  const kb = searchKB(p.topic, 1)[0];
  const pool = SAMPLE_QUESTIONS.filter((q) => (p.subject === "khac" || q.subject === p.subject) && (kb ? true : true));
  const byTopic = pool.filter((q) => q.topic.toLowerCase().includes(p.topic.toLowerCase()) || p.topic.toLowerCase().includes(q.topic.toLowerCase()));
  const chosen = (byTopic.length ? byTopic : pool).slice(0, p.count);
  return { questions: chosen.map((q) => ({ ...q })), engine: "local" };
}

export async function aiGradeEssay(question: string, answer: string, model: string): Promise<{ score: number; feedback: string }> {
  if (!answer.trim()) return { score: 0, feedback: "Chưa có bài làm." };
  const r = await llmJson<{ score?: number; feedback?: string }>(
    "Bạn là giáo viên chấm bài tự luận THPT. Chấm công bằng theo đáp án mẫu/barem.",
    `Câu hỏi: ${question}\nĐáp án mẫu/barem: ${model || "(không có – tự đánh giá)"}\nBài làm của học sinh: ${answer}\nTrả JSON {"score": số từ 0 đến 1, "feedback": "nhận xét ngắn: điểm đúng, lỗi sai, cách cải thiện"}`,
    600,
  );
  if (r && typeof r.score === "number") return { score: Math.min(1, Math.max(0, r.score)), feedback: r.feedback ?? "" };
  return gradeEssayLocal(answer, model);
}

export async function aiSlides(topic: string, source: string | undefined, count: number): Promise<{ slides: SlideData[]; engine: "ai" | "local" }> {
  const r = await llmJson<{ slides?: SlideData[] }>(
    "Bạn là chuyên gia thiết kế bài giảng PowerPoint cho học sinh THPT.",
    `Tạo bộ ${count} slide về chủ đề "${topic}".${source ? `\nDựa trên tài liệu:\n"""${source.slice(0, 7000)}"""` : ""}
Trả JSON: {"slides":[{"layout":"title|bullets|two-col|chart|mindmap|quote","title":"","bullets":["tối đa 5 ý ngắn"],"right":["(two-col) cột phải"],"notes":"lời thuyết trình","image":"một emoji minh họa","chart":{"kind":"bar|line|pie","labels":[],"values":[]},"mind":{"center":"","branches":[{"label":"","children":[""]}]},"transition":"fade|slide|zoom|flip"}]}
Slide đầu là title, có ít nhất 1 chart và 1 mindmap, slide cuối là tổng kết.`,
    4500,
  );
  if (r?.slides && r.slides.length >= 3) {
    const ok = r.slides.map((s, i) => ({ layout: s.layout ?? "bullets", title: String(s.title ?? `Slide ${i + 1}`), bullets: Array.isArray(s.bullets) ? s.bullets.map(String) : [], right: s.right, notes: s.notes, image: s.image, chart: s.chart, mind: s.mind, transition: s.transition ?? "fade" })) as SlideData[];
    return { slides: ok, engine: "ai" };
  }
  return { slides: localSlides(topic, source, count), engine: "local" };
}

export async function aiChat(history: { role: "user" | "assistant"; content: string }[], extra: { doc?: string; mode?: string; grade: number }): Promise<string | null> {
  const modeTxt = extra.mode === "step" ? "Hãy dạy theo từng bước nhỏ, chờ học sinh trả lời trước khi sang bước tiếp theo." : extra.mode === "advanced" ? "Giải thích nâng cao, mở rộng, kèm mẹo giải nhanh." : extra.mode === "basic" ? "Giải thích rất cơ bản, dễ hiểu, dùng ví dụ đời thường." : "";
  return llm(
    [
      { role: "system", content: `${TUTOR_SYSTEM}\nHọc sinh đang học lớp ${extra.grade}. ${modeTxt}${extra.doc ? `\n\nTÀI LIỆU HỌC SINH TẢI LÊN:\n"""${extra.doc.slice(0, 8000)}"""` : ""}` },
      ...history.slice(-12),
    ],
    { maxTokens: 1600 },
  );
}
