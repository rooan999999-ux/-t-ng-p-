import { db } from "@/db";
import { documents } from "@/db/schema";
import { authed, bad, num, str } from "@/lib/api";
import { extractFromBuffer, MAX_FILE } from "@/lib/extract";
import { addXp } from "@/lib/gamify";

export const runtime = "nodejs";

/** Tải lên PDF/DOCX/PPTX/TXT: trích xuất văn bản; tùy chọn lưu vào kho tài liệu. */
export const POST = authed(async (req, user) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) bad("Chưa chọn tệp");
  if (file.size > MAX_FILE) bad("Tệp quá lớn (tối đa 15MB)");
  const buf = Buffer.from(await file.arrayBuffer());
  let ex;
  try {
    ex = await extractFromBuffer(buf, file.name);
  } catch (e) {
    bad(e instanceof Error ? e.message : "Không đọc được tệp");
  }
  if (!ex.text) bad("Không trích xuất được văn bản (tệp có thể là ảnh scan – hãy dùng công cụ Nhận diện chữ viết).");
  const text = ex.text.slice(0, 400_000);
  let id: number | null = null;
  if (form.get("save") === "1") {
    const [d] = await db
      .insert(documents)
      .values({ userId: user.id, title: file.name.replace(/\.[^.]+$/, ""), kind: ex.kind, subject: str(form.get("subject"), 20) || "khac", grade: form.get("grade") ? num(form.get("grade")) : null, content: text, snippet: text.slice(0, 200), sourceName: "Tải lên" })
      .returning({ id: documents.id });
    id = d.id;
    await addXp(user.id, 5);
  }
  return { text, kind: ex.kind, name: file.name, chars: text.length, id };
});
