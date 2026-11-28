import { db } from "@/db";
import { documents } from "@/db/schema";
import { authed, bad, body, query, str } from "@/lib/api";
import { addXp } from "@/lib/gamify";
import { extractFromBuffer, htmlToText } from "@/lib/extract";
import { curatedSources, liveSearch, parseQuery, safeFetch, type SearchItem } from "@/lib/web";

export const GET = authed(async (req) => {
  const q = str(query(req).get("q"), 200);
  if (q.length < 2) bad("Hãy nhập từ khóa tìm kiếm");
  const parsed = parseQuery(q);
  const [live] = await Promise.all([liveSearch(parsed)]);
  let items: SearchItem[] = [...curatedSources(parsed), ...live];
  const order: Record<string, number> = { exam: 0, solution: 1, exercise: 2, lecture: 3, video: 4, book: 5, any: 6 };
  items = items.sort((a, b) => {
    const wa = a.live ? 1 : 0;
    const wb = b.live ? 1 : 0;
    if (parsed.type === "video" || parsed.type === "lecture") return Number(b.kind === "video") - Number(a.kind === "video") || wa - wb;
    if (parsed.type === "book") return Number(b.kind === "book") - Number(a.kind === "book");
    return wa - wb;
  });
  void order;
  return { parsed, items, notice: "Ultra Study AI chỉ liệt kê nguồn công khai và dẫn tới trang gốc. Bạn chỉ nên nhập vào kho những tài liệu được phép sử dụng." };
});

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const title = str(b.title, 200);
  const url = str(b.url, 800);
  if (!title || !url) bad("Thiếu thông tin tài liệu");
  let content = "";
  let kind = str(b.kind, 10) || "link";
  let note = "";
  if (b.fetchContent === true) {
    try {
      const f = await safeFetch(url);
      const ct = f.contentType.toLowerCase();
      if (ct.includes("pdf") || url.toLowerCase().endsWith(".pdf")) {
        content = (await extractFromBuffer(f.buf, "x.pdf")).text;
        kind = "pdf";
      } else if (ct.includes("html") || ct.includes("text")) {
        content = htmlToText(f.buf.toString("utf8"));
      } else note = "Định dạng không hỗ trợ trích xuất – chỉ lưu liên kết.";
      content = content.slice(0, 200_000);
    } catch (e) {
      note = e instanceof Error ? e.message : "Không tải được nội dung – chỉ lưu liên kết.";
    }
  }
  const [d] = await db
    .insert(documents)
    .values({
      userId: user.id,
      title,
      kind,
      subject: str(b.subject, 20) || "khac",
      grade: b.grade ? Number(b.grade) : null,
      sourceUrl: url,
      sourceName: str(b.source, 100),
      license: str(b.license, 200),
      snippet: str(b.snippet, 300),
      content,
    })
    .returning({ id: documents.id });
  await addXp(user.id, 5);
  return { id: d.id, note, imported: content.length };
});
