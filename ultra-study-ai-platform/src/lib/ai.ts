/* Tích hợp AI cấu hình được qua biến môi trường (tương thích OpenAI Chat Completions):
   AI_API_KEY, AI_BASE_URL (mặc định https://api.openai.com/v1), AI_MODEL (mặc định gpt-4o-mini) */

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY || process.env.OPENAI_API_KEY);
}

export async function llm(messages: ChatMsg[], opts: { json?: boolean; maxTokens?: number; temperature?: number } = {}): Promise<string | null> {
  const key = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45_000);
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages,
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxTokens ?? 1500,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.error("[ai] HTTP", res.status, (await res.text()).slice(0, 200));
      return null;
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? null;
  } catch (e) {
    console.error("[ai] error", e);
    return null;
  }
}

export async function llmJson<T>(system: string, user: string, maxTokens = 2500): Promise<T | null> {
  const out = await llm(
    [
      { role: "system", content: system + "\nChỉ trả về JSON hợp lệ, không kèm giải thích." },
      { role: "user", content: user },
    ],
    { json: true, maxTokens },
  );
  if (!out) return null;
  try {
    const cleaned = out.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export const TUTOR_SYSTEM = `Bạn là Gia sư AI của nền tảng Ultra Study AI dành cho học sinh THPT Việt Nam (lớp 10, 11, 12).
Quy tắc: trả lời bằng tiếng Việt (trừ khi học Tiếng Anh), thân thiện, chính xác, dùng Markdown.
Giải thích từ cơ bản đến nâng cao, dạy theo từng bước, nêu công thức và phương pháp giải, cho ví dụ, kết thúc bằng một câu hỏi kiểm tra ngắn.
Nếu có tài liệu học sinh tải lên, ưu tiên bám sát tài liệu. Không bịa số liệu; nếu không chắc hãy nói rõ.`;
