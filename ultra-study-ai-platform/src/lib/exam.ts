/* Bộ xử lý đề thi thuần (không phụ thuộc server) – có thể dùng ở cả client lẫn server và được kiểm thử độc lập. */

export type Q = {
  text: string;
  options: string[];
  answer: number;
  explanation: string;
  level: string;
  type: "mcq" | "essay";
  topic: string;
  subject: string;
  points?: number;
};

export type VariantItem = Q & { orig: number };

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const FIXED_OPT = /(cả\s+[a-d]|tất cả|các (đáp án|phương án)|đều đúng|đều sai|không có (đáp án|phương án)|all of the above|none of the above|both [a-d])/i;

export function classifyLevel(text: string): string {
  const t = text.toLowerCase();
  if (/tham số|giá trị (lớn|nhỏ) nhất|tìm m\b|bao nhiêu giá trị nguyên|biện luận|chứng minh rằng|vận dụng cao/.test(t)) return "vdc";
  if (t.length < 150 && /là gì|nào sau đây (đúng|là)|định nghĩa|công thức|ký hiệu|tên gọi|chọn mệnh đề|đơn vị|which of the following|what is|thuộc loại/.test(t)) return "nb";
  if (/tính (thể tích|diện tích|giá trị|tích phân|đạo hàm)|giải (phương trình|bất phương trình|hệ)|tìm (tất cả|số|giá trị|điều kiện|tập)|bài toán|khảo sát|vận dụng/.test(t) || t.length > 260) return "vd";
  return "th";
}

export type ParseResult = { questions: Q[]; warnings: string[] };

function cleanText(s: string): string {
  return s.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

/** Nhận diện câu hỏi từ văn bản (PDF/Word/dán trực tiếp). */
export function parseQuestions(raw: string, defaults: { subject?: string; topic?: string } = {}): ParseResult {
  const warnings: string[] = [];
  let text = raw.replace(/\r/g, "\n").replace(/\u00a0/g, " ");

  // Bảng đáp án ở cuối
  const keyMap = new Map<number, number>();
  const keyIdx = text.search(/(B[ẢA]NG\s+)?Đ[ÁA]P\s+[ÁA]N\s*[:\n]|ANSWER\s+KEY/);
  if (keyIdx > 0 && keyIdx > text.length * 0.3) {
    const tail = text.slice(keyIdx);
    const re = /(\d{1,3})\s*[.\-:)]?\s*([A-D])\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(tail))) keyMap.set(Number(m[1]), "ABCD".indexOf(m[2]));
    if (keyMap.size > 0) text = text.slice(0, keyIdx);
  }

  const headRe = /(?:^|\n)\s*(?:Câu|Cau|CÂU|Question|Bài)\s*(\d{1,3})\s*[.:)\-]?\s*/gi;
  type Block = { n: number; body: string };
  const blocks: Block[] = [];
  const heads: { idx: number; len: number; n: number }[] = [];
  let hm: RegExpExecArray | null;
  while ((hm = headRe.exec(text))) heads.push({ idx: hm.index, len: hm[0].length, n: Number(hm[1]) });
  if (heads.length === 0) {
    const numRe = /(?:^|\n)\s*(\d{1,3})\s*[.)]\s+(?=\S)/g;
    while ((hm = numRe.exec(text))) heads.push({ idx: hm.index, len: hm[0].length, n: Number(hm[1]) });
  }
  heads.forEach((h, i) => {
    const end = i + 1 < heads.length ? heads[i + 1].idx : text.length;
    blocks.push({ n: h.n, body: text.slice(h.idx + h.len, end) });
  });

  const questions: Q[] = [];
  for (const b of blocks) {
    let body = b.body;
    let explanation = "";
    const ex = body.match(/(?:Lời giải|Giải thích|Hướng dẫn giải|HD|Giải)\s*[:：]\s*([\s\S]*)$/i);
    if (ex) {
      explanation = cleanText(ex[1]);
      body = body.slice(0, ex.index);
    }
    let answer = -1;
    const am = body.match(/(?:Đáp án|Dap an|Answer|ĐA)\s*(?:đúng)?\s*[:：\-]?\s*([A-D])\b/i);
    if (am) {
      answer = "ABCD".indexOf(am[1].toUpperCase());
      body = body.replace(am[0], "");
    }

    // tìm vị trí lựa chọn theo thứ tự A→D
    const pos: { letter: string; start: number; textStart: number; star: boolean }[] = [];
    let cursor = 0;
    for (const L of ["A", "B", "C", "D"]) {
      const re = new RegExp(`(^|\\s)(\\*?)${L}\\s*[.)]\\s*`, "g");
      re.lastIndex = cursor;
      const m = re.exec(body);
      if (!m) break;
      pos.push({ letter: L, start: m.index + m[1].length, textStart: m.index + m[0].length, star: m[2] === "*" });
      cursor = m.index + m[0].length;
    }

    if (pos.length >= 2) {
      const qText = cleanText(body.slice(0, pos[0].start));
      const options = pos.map((p, i) => {
        const end = i + 1 < pos.length ? pos[i + 1].start : body.length;
        return cleanText(body.slice(p.textStart, end));
      });
      pos.forEach((p, i) => {
        if (p.star && answer < 0) answer = i;
      });
      options.forEach((o, i) => {
        if (/\(đúng\)\s*$/i.test(o) && answer < 0) answer = i;
        options[i] = o.replace(/\s*\(đúng\)\s*$/i, "");
      });
      if (answer < 0 && keyMap.has(b.n)) answer = keyMap.get(b.n)!;
      if (answer < 0) {
        warnings.push(`Câu ${b.n}: chưa có đáp án – mặc định chọn A, hãy kiểm tra lại.`);
        answer = 0;
      }
      if (qText.length < 3) continue;
      questions.push({
        text: qText,
        options,
        answer: Math.min(answer, options.length - 1),
        explanation,
        level: classifyLevel(qText),
        type: "mcq",
        topic: defaults.topic ?? "",
        subject: defaults.subject ?? "toan",
      });
    } else {
      const qText = cleanText(body);
      if (qText.length < 12) continue;
      questions.push({
        text: qText,
        options: [],
        answer: 0,
        explanation,
        level: classifyLevel(qText),
        type: "essay",
        topic: defaults.topic ?? "",
        subject: defaults.subject ?? "toan",
        points: 2,
      });
    }
  }
  if (questions.length === 0) warnings.push("Không nhận diện được câu hỏi nào. Hãy dùng định dạng: 'Câu 1. ... A. ... B. ... C. ... D. ...'.");
  return { questions, warnings };
}

export function variantCodes(n: number, base = 101): string[] {
  return Array.from({ length: Math.max(1, n) }, (_, i) => String(base + i));
}

export function buildVariant(
  questions: Q[],
  opts: { code: string; shuffleQuestions: boolean; shuffleOptions: boolean },
): VariantItem[] {
  const rng = mulberry32(hashSeed("uda-" + opts.code));
  const indexed: VariantItem[] = questions.map((q, i) => ({ ...q, orig: i }));
  const ordered = opts.shuffleQuestions ? shuffle(indexed, rng) : indexed;
  return ordered.map((q) => {
    if (q.type !== "mcq" || !opts.shuffleOptions || q.options.some((o) => FIXED_OPT.test(o))) return { ...q };
    const idx = shuffle(
      q.options.map((_, i) => i),
      rng,
    );
    return { ...q, options: idx.map((i) => q.options[i]), answer: idx.indexOf(q.answer) };
  });
}

export function pickByMatrix(
  bank: Q[],
  matrix: Record<string, number>,
  seed = Date.now(),
): { picked: Q[]; shortage: string[] } {
  const rng = mulberry32(seed);
  const picked: Q[] = [];
  const shortage: string[] = [];
  for (const level of Object.keys(matrix)) {
    const need = matrix[level] ?? 0;
    if (need <= 0) continue;
    const pool = shuffle(
      bank.filter((q) => q.level === level),
      rng,
    );
    if (pool.length < need) shortage.push(`${level}: cần ${need}, chỉ có ${pool.length}`);
    picked.push(...pool.slice(0, need));
  }
  return { picked, shortage };
}

export type Graded = { orig: number; correct: boolean; score: number; type: string; level: string; topic: string; subject: string };

/** Chấm phần trắc nghiệm; tự luận để score=0 và được chấm riêng. */
export function gradeMcq(variant: VariantItem[], answers: Record<string, number | string>): Graded[] {
  return variant.map((q, i) => {
    const a = answers[String(i)];
    const correct = q.type === "mcq" && typeof a === "number" && a === q.answer;
    return { orig: q.orig, correct, score: correct ? 1 : 0, type: q.type, level: q.level, topic: q.topic, subject: q.subject };
  });
}

export function finalScore(variant: VariantItem[], scores: number[]): number {
  let got = 0;
  let total = 0;
  variant.forEach((q, i) => {
    const w = q.points ?? 1;
    total += w;
    got += (scores[i] ?? 0) * w;
  });
  if (total === 0) return 0;
  return Math.round((got / total) * 10 * 100) / 100;
}
