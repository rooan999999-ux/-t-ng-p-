import JSZip from "jszip";
import mammoth from "mammoth";
import { extractText as pdfExtract, getDocumentProxy } from "unpdf";

export type Extracted = { text: string; kind: "pdf" | "docx" | "pptx" | "text" };

export const MAX_FILE = 15 * 1024 * 1024;

export async function extractFromBuffer(buf: Buffer, name: string): Promise<Extracted> {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await pdfExtract(pdf, { mergePages: true });
    return { text: (Array.isArray(text) ? text.join("\n") : text).trim(), kind: "pdf" };
  }
  if (lower.endsWith(".docx")) {
    const r = await mammoth.extractRawText({ buffer: buf });
    return { text: r.value.trim(), kind: "docx" };
  }
  if (lower.endsWith(".pptx")) {
    const zip = await JSZip.loadAsync(buf);
    const slideFiles = Object.keys(zip.files)
      .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
      .sort((a, b) => Number(a.match(/(\d+)\.xml/)![1]) - Number(b.match(/(\d+)\.xml/)![1]));
    const out: string[] = [];
    for (const f of slideFiles) {
      const xml = await zip.files[f].async("string");
      const paras = xml.split(/<\/a:p>/).map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(""));
      out.push(`--- Slide ${out.length + 1} ---\n` + paras.filter(Boolean).join("\n"));
    }
    return { text: out.join("\n\n").trim(), kind: "pptx" };
  }
  if (/\.(txt|md|csv|json|html?)$/.test(lower)) {
    let t = buf.toString("utf8");
    if (/\.html?$/.test(lower)) t = htmlToText(t);
    return { text: t.trim(), kind: "text" };
  }
  throw new Error("Định dạng chưa hỗ trợ. Hãy dùng PDF, DOCX, PPTX hoặc TXT.");
}

function decodeXml(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

export function htmlToText(html: string): string {
  return decodeXml(
    html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
