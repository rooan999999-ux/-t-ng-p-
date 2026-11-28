/* Bộ máy AI ngoại tuyến: giải toán, tra cứu kiến thức, tạo câu hỏi/flashcard/slide từ văn bản.
   Được dùng khi chưa cấu hình AI_API_KEY hoặc khi API lỗi. */
import { KNOWLEDGE, type KB } from "./knowledge";
import type { Q } from "./exam";
import { classifyLevel, mulberry32, shuffle } from "./exam";
import type { SlideData } from "@/db/schema";

/* ───────── Bộ tính biểu thức an toàn ───────── */
type Tok = { t: "num" | "id" | "op"; v: string };

function tokenize(src: string): Tok[] {
  const s = src
    .replace(/×|·/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/,/g, ".")
    .replace(/\*\*/g, "^");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      out.push({ t: "num", v: s.slice(i, j) });
      i = j;
    } else if (/[a-zA-Z]/.test(c)) {
      let j = i;
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      out.push({ t: "id", v: s.slice(i, j).toLowerCase() });
      i = j;
    } else if ("+-*/^()!%°".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else throw new Error("Ký tự không hợp lệ: " + c);
  }
  return out;
}

const FUNCS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  log: Math.log10, lg: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp, cbrt: Math.cbrt,
};

export function evalExpr(src: string, vars: Record<string, number> = {}): number {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === "op" && peek().v === v;
  function expr(): number {
    let v = term();
    while (isOp("+") || isOp("-")) {
      const op = toks[p++].v;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp("*") || isOp("/")) {
        const op = toks[p++].v;
        const r = unary();
        v = op === "*" ? v * r : v / r;
      } else if (peek() && (peek().t === "num" || peek().t === "id" || isOp("("))) {
        v = v * unary(); // nhân ngầm: 2x, 3(x+1)
      } else break;
    }
    return v;
  }
  function unary(): number {
    if (isOp("-")) { p++; return -unary(); }
    if (isOp("+")) { p++; return unary(); }
    return power();
  }
  function power(): number {
    let b = postfix();
    if (isOp("^")) {
      p++;
      const e = unary();
      b = Math.pow(b, e);
    }
    return b;
  }
  function postfix(): number {
    let v = atom();
    while (isOp("!") || isOp("°") || isOp("%")) {
      const op = toks[p++].v;
      if (op === "!") {
        if (v < 0 || v > 170 || !Number.isInteger(v)) throw new Error("Giai thừa không hợp lệ");
        let f = 1;
        for (let i = 2; i <= v; i++) f *= i;
        v = f;
      } else if (op === "°") v = (v * Math.PI) / 180;
      else v = v / 100;
    }
    return v;
  }
  function atom(): number {
    const t = toks[p++];
    if (!t) throw new Error("Biểu thức chưa hoàn chỉnh");
    if (t.t === "num") {
      const n = Number(t.v);
      if (Number.isNaN(n)) throw new Error("Số không hợp lệ");
      return n;
    }
    if (t.t === "id") {
      if (t.v === "pi") return Math.PI;
      if (t.v === "e") return Math.E;
      if (t.v in vars) return vars[t.v];
      const f = FUNCS[t.v];
      if (f) {
        let arg: number;
        if (isOp("(")) { p++; arg = expr(); if (!isOp(")")) throw new Error("Thiếu )"); p++; } else arg = power();
        return f(arg);
      }
      throw new Error("Biến/hàm không xác định: " + t.v);
    }
    if (t.v === "(") {
      const v = expr();
      if (!isOp(")")) throw new Error("Thiếu )");
      p++;
      return v;
    }
    throw new Error("Cú pháp không hợp lệ gần '" + t.v + "'");
  }
  const r = expr();
  if (p < toks.length) throw new Error("Cú pháp không hợp lệ");
  return r;
}

export const fmtNum = (n: number): string => {
  if (!Number.isFinite(n)) return String(n);
  const r = Math.round(n * 1e9) / 1e9;
  return Number.isInteger(r) ? String(r) : String(parseFloat(r.toPrecision(10)));
};

/* ───────── Đa thức: nội suy hệ số từ hàm ───────── */
function polyCoeffs(f: (x: number) => number, maxDeg = 6): number[] | null {
  const n = maxDeg + 1;
  const xs = Array.from({ length: n }, (_, i) => i - 3);
  const A = xs.map((x) => Array.from({ length: n }, (_, j) => Math.pow(x, j)));
  const b = xs.map(f);
  if (b.some((v) => !Number.isFinite(v))) return null;
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
    [A[i], A[piv]] = [A[piv], A[i]];
    [b[i], b[piv]] = [b[piv], b[i]];
    for (let r = i + 1; r < n; r++) {
      const k = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= k * A[i][c];
      b[r] -= k * b[i];
    }
  }
  const c = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * c[j];
    c[i] = s / A[i][i];
  }
  const co = c.map((v) => Math.round(v * 1e6) / 1e6);
  for (const x of [5.5, -4.5, 7]) {
    const val = co.reduce((s, a, i) => s + a * Math.pow(x, i), 0);
    if (Math.abs(val - f(x)) > 1e-4 * Math.max(1, Math.abs(val))) return null;
  }
  while (co.length > 1 && co[co.length - 1] === 0) co.pop();
  return co;
}

function polyStr(co: number[]): string {
  const parts: string[] = [];
  for (let i = co.length - 1; i >= 0; i--) {
    const a = co[i];
    if (a === 0) continue;
    const mag = Math.abs(a);
    const coef = mag === 1 && i > 0 ? "" : fmtNum(mag);
    const x = i === 0 ? "" : i === 1 ? "x" : `x^${i}`;
    const term = coef + x;
    parts.push((parts.length ? (a < 0 ? " − " : " + ") : a < 0 ? "−" : "") + term);
  }
  return parts.length ? parts.join("") : "0";
}

export type MathResult = { title: string; steps: string[]; answer: string };

function toFn(expr: string): (x: number) => number {
  return (x) => evalExpr(expr, { x });
}

function cleanExpr(s: string): string {
  return s.replace(/^(f\(x\)|y|g\(x\))\s*=\s*/i, "").replace(/[?.]+$/, "").trim();
}

export function solveMath(input: string): MathResult | null {
  const raw = input.trim();
  const low = raw.toLowerCase();
  try {
    // tích phân xác định
    const di = low.match(/tích phân.*?từ\s*(-?[\d.,]+)\s*đến\s*(-?[\d.,]+)\s*(?:của|:)?\s*(.+)$/);
    if (di) {
      const a = Number(di[1].replace(",", "."));
      const b = Number(di[2].replace(",", "."));
      const expr = cleanExpr(di[3].replace(/dx$/, ""));
      const f = toFn(expr);
      const co = polyCoeffs(f);
      if (co) {
        const F = [0, ...co.map((c, i) => c / (i + 1))];
        const val = (x: number) => F.reduce((s, c, i) => s + c * Math.pow(x, i), 0);
        const res = val(b) - val(a);
        return {
          title: `Tích phân xác định ∫ từ ${a} đến ${b} của ${expr}`,
          steps: [`Nguyên hàm: F(x) = ${polyStr(F)} + C`, `F(${b}) = ${fmtNum(val(b))}, F(${a}) = ${fmtNum(val(a))}`, `Tích phân = F(b) − F(a) = ${fmtNum(res)}`],
          answer: fmtNum(res),
        };
      }
      const n = 2000;
      const h = (b - a) / n;
      let s = f(a) + f(b);
      for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
      const res = (s * h) / 3;
      return { title: `Tích phân số (Simpson) của ${expr}`, steps: [`Dùng quy tắc Simpson với n = ${n}`], answer: fmtNum(res) };
    }
    const dm = low.match(/(?:đạo hàm|dao ham)(?: của| cua)?\s*:?\s*(.+)$/);
    if (dm) {
      const expr = cleanExpr(dm[1]);
      const co = polyCoeffs(toFn(expr));
      if (co) {
        const d = co.slice(1).map((c, i) => c * (i + 1));
        const steps = co
          .map((c, i) => ({ c, i }))
          .filter((t) => t.c !== 0 && t.i > 0)
          .map((t) => `(${fmtNum(t.c)}x^${t.i})' = ${fmtNum(t.c * t.i)}x^${t.i - 1}`);
        return { title: `Đạo hàm của f(x) = ${polyStr(co)}`, steps: ["Dùng quy tắc (xⁿ)' = n·xⁿ⁻¹ cho từng số hạng, hằng số có đạo hàm 0:", ...steps], answer: `f'(x) = ${polyStr(d.length ? d : [0])}` };
      }
      const x0 = 1;
      const hh = 1e-6;
      const f = toFn(expr);
      return { title: `Đạo hàm số của ${expr}`, steps: [`Hàm không phải đa thức nên tính xấp xỉ tại x = 1`], answer: `f'(1) ≈ ${fmtNum((f(x0 + hh) - f(x0 - hh)) / (2 * hh))}` };
    }
    const im = low.match(/(?:nguyên hàm|tích phân)(?: của| cua)?\s*:?\s*(.+)$/);
    if (im) {
      const expr = cleanExpr(im[1].replace(/dx$/, ""));
      const co = polyCoeffs(toFn(expr));
      if (co) {
        const F = [0, ...co.map((c, i) => c / (i + 1))];
        return { title: `Nguyên hàm của ${polyStr(co)}`, steps: ["Dùng ∫xⁿ dx = xⁿ⁺¹/(n+1) + C cho từng số hạng"], answer: `F(x) = ${polyStr(F)} + C` };
      }
    }
    // Phương trình một ẩn x
    if (raw.includes("=") && /x/i.test(raw)) {
      const eq = raw.replace(/^(giải|giai|tìm nghiệm|tìm|tim)\s*(phương trình|pt)?\s*:?\s*/i, "").replace(/^(phương trình|pt)\s*:?\s*/i, "");
      const [l, r] = eq.split("=");
      if (l !== undefined && r !== undefined) {
        const f = (x: number) => evalExpr(l, { x }) - evalExpr(r || "0", { x });
        const c0 = f(0);
        const a = (f(1) + f(-1)) / 2 - c0;
        const b = (f(1) - f(-1)) / 2;
        if (Math.abs(f(2) - (4 * a + 2 * b + c0)) > 1e-6 || Math.abs(f(3) - (9 * a + 3 * b + c0)) > 1e-6) {
          // thử tìm nghiệm số bằng Newton/quét
          const roots: number[] = [];
          let prev = f(-50);
          for (let x = -49.9; x <= 50; x += 0.1) {
            const cur = f(x);
            if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur <= 0) {
              let lo = x - 0.1, hi = x;
              for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
              const rt = Math.round(((lo + hi) / 2) * 1e6) / 1e6;
              if (!roots.some((v) => Math.abs(v - rt) < 1e-4)) roots.push(rt);
            }
            prev = cur;
          }
          if (roots.length) return { title: `Giải phương trình ${eq}`, steps: ["Phương trình không phải bậc ≤ 2 nên tìm nghiệm số bằng phương pháp chia đôi trên [−50; 50]"], answer: "x ≈ " + roots.map(fmtNum).join("; ") };
          return null;
        }
        if (Math.abs(a) < 1e-12) {
          if (Math.abs(b) < 1e-12) return { title: `Giải ${eq}`, steps: ["Sau khi rút gọn: 0 = " + fmtNum(-c0)], answer: Math.abs(c0) < 1e-9 ? "Vô số nghiệm" : "Vô nghiệm" };
          const x = -c0 / b;
          return { title: `Giải phương trình bậc nhất ${eq}`, steps: [`Chuyển vế, rút gọn: ${fmtNum(b)}x + ${fmtNum(c0)} = 0`, `x = −(${fmtNum(c0)})/${fmtNum(b)}`], answer: `x = ${fmtNum(x)}` };
        }
        const d = b * b - 4 * a * c0;
        const steps = [`Đưa về dạng ${polyStr([c0, b, a])} = 0 (a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c0)})`, `Δ = b² − 4ac = (${fmtNum(b)})² − 4·(${fmtNum(a)})·(${fmtNum(c0)}) = ${fmtNum(d)}`];
        if (d > 0) {
          const x1 = (-b + Math.sqrt(d)) / (2 * a);
          const x2 = (-b - Math.sqrt(d)) / (2 * a);
          steps.push("Δ > 0 ⇒ phương trình có hai nghiệm phân biệt:", `x₁ = (−b + √Δ)/(2a) = ${fmtNum(x1)}`, `x₂ = (−b − √Δ)/(2a) = ${fmtNum(x2)}`, `Kiểm tra Viète: x₁ + x₂ = ${fmtNum(x1 + x2)} = −b/a ✔`);
          return { title: `Giải phương trình bậc hai ${eq}`, steps, answer: `x = ${fmtNum(x1)} hoặc x = ${fmtNum(x2)}` };
        }
        if (Math.abs(d) < 1e-12) {
          steps.push("Δ = 0 ⇒ nghiệm kép x = −b/(2a)");
          return { title: `Giải phương trình bậc hai ${eq}`, steps, answer: `x = ${fmtNum(-b / (2 * a))} (nghiệm kép)` };
        }
        const re = -b / (2 * a);
        const im2 = Math.sqrt(-d) / (2 * Math.abs(a));
        steps.push("Δ < 0 ⇒ vô nghiệm thực; trong tập số phức:");
        return { title: `Giải phương trình bậc hai ${eq}`, steps, answer: `Vô nghiệm thực; nghiệm phức x = ${fmtNum(re)} ± ${fmtNum(im2)}i` };
      }
    }
    // Biểu thức số học
    if (/^[\d\s+\-*/^().,√π×÷−!%°a-z]+$/i.test(raw) && /[\d]/.test(raw) && !/[a-z]{4,}\s+[a-z]{3,}/i.test(raw)) {
      const cleaned = raw.replace(/^(tính|tinh|calc|=)\s*:?\s*/i, "").replace(/=\s*\??$/, "");
      const v = evalExpr(cleaned);
      return { title: "Tính giá trị biểu thức", steps: [`${cleaned}`], answer: fmtNum(v) };
    }
  } catch {
    return null;
  }
  return null;
}

export function formatMath(r: MathResult): string {
  return `### 🧮 ${r.title}\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\n**Kết quả: ${r.answer}**`;
}

/* ───────── Tra cứu kiến thức ───────── */
const strip = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

export function searchKB(query: string, limit = 3): KB[] {
  const q = strip(query);
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  const scored = KNOWLEDGE.map((k) => {
    let s = 0;
    for (const key of k.keys) {
      const kk = strip(key);
      if (kk.length > 2 && q.includes(kk)) s += 6 + kk.length / 4;
    }
    const title = strip(k.title);
    for (const w of words) {
      if (w.length > 2 && title.includes(w)) s += 2;
      if (w.length > 2 && k.keys.some((key) => strip(key).includes(w))) s += 1;
    }
    return { k, s };
  })
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map((x) => x.k);
}

/* ───────── Văn bản → câu / từ khóa ───────── */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s+(?=[A-ZÀ-Ỵ0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 320);
}

const STOP = new Set("là và của cho các những một được trong với khi này đó cũng như thì để có không từ theo về tại bởi hay hoặc nên rằng đã sẽ rất hơn the and for are was were that this with from have has been will not can its".split(" "));

function keywords(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
}

export function bestSentences(text: string, query: string, n = 3): string[] {
  const qk = new Set(keywords(query));
  if (qk.size === 0) return sentences(text).slice(0, n);
  return sentences(text)
    .map((s) => ({ s, score: keywords(s).filter((w) => qk.has(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.s);
}

export function summarize(text: string, n = 5): string[] {
  const ss = sentences(text);
  if (ss.length <= n) return ss;
  const freq = new Map<string, number>();
  ss.forEach((s) => keywords(s).forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1)));
  return ss
    .map((s, i) => ({ s, i, sc: keywords(s).reduce((a, w) => a + (freq.get(w) ?? 0), 0) / Math.sqrt(keywords(s).length + 1) }))
    .sort((a, b) => b.sc - a.sc)
    .slice(0, n)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s);
}

/* ───────── Gia sư ngoại tuyến ───────── */
export function localTutor(message: string, opts: { docText?: string; grade?: number; mode?: string } = {}): string {
  const parts: string[] = [];
  const m = solveMath(message);
  if (m) parts.push(formatMath(m));
  const kbs = searchKB(message, m ? 1 : 2);
  if (opts.docText) {
    const hits = bestSentences(opts.docText, message, 3);
    if (hits.length) parts.push("### 📄 Trong tài liệu của bạn\n" + hits.map((h) => `- ${h}`).join("\n"));
  }
  if (kbs.length) {
    parts.push(...kbs.map((k) => `### 📚 ${k.title}\n${k.content}`));
    if (opts.mode === "step") parts.push("**Cách học theo từng bước:** (1) đọc định nghĩa/công thức → (2) làm ví dụ mẫu → (3) tự làm 3 bài cùng dạng → (4) tổng kết lỗi sai. Hãy bấm *Tạo bài tập* để mình ra đề đúng chủ đề này.");
    else parts.push("💡 *Bạn muốn mình giải thích sâu hơn, cho ví dụ hay tạo bài tập luyện tập cho chủ đề này không?*");
  }
  if (!parts.length) {
    return `Mình chưa tìm thấy nội dung khớp trong kho kiến thức ngoại tuyến cho câu hỏi này.\n\nBạn có thể:\n- Gõ phép tính / phương trình / "đạo hàm của x^3 + 2x" / "tích phân từ 0 đến 1 của 2x" để mình giải từng bước.\n- Hỏi theo chủ đề: *hàm số bậc hai, lượng giác, hình chóp, dao động điều hòa, ADN, câu điều kiện…*\n- Cấu hình **AI_API_KEY** (OpenAI-compatible) trong biến môi trường để gia sư AI trả lời mọi chủ đề.`;
  }
  return parts.join("\n\n");
}

/* ───────── Tạo câu hỏi từ tài liệu ───────── */
export function generateQuestionsFromText(text: string, count: number, subject = "khac", topic = ""): Q[] {
  const ss = sentences(text);
  const rng = mulberry32(ss.length * 7919 + text.length);
  const pool: { s: string; kw: string }[] = [];
  const allKw = new Set<string>();
  for (const s of ss) {
    const toks = s.match(/[\p{L}\p{N}][\p{L}\p{N}\-²³⁰¹⁴⁵⁶⁷⁸⁹]*/gu) ?? [];
    const cands = toks.filter((w) => !STOP.has(w.toLowerCase()) && (w.length > 3 || /^[A-Z0-9]{2,}$/.test(w)));
    if (cands.length === 0) continue;
    const kw = cands.sort((a, b) => b.length - a.length)[0];
    pool.push({ s, kw });
    allKw.add(kw);
  }
  const kwList = [...allKw];
  const out: Q[] = [];
  for (const it of shuffle(pool, rng)) {
    if (out.length >= count) break;
    const distract = shuffle(kwList.filter((k) => k !== it.kw && Math.abs(k.length - it.kw.length) < 6), rng).slice(0, 3);
    while (distract.length < 3) distract.push(["Không xác định", "Tất cả đều sai", "Không có thông tin"][distract.length]);
    const opts = shuffle([it.kw, ...distract], rng);
    const qt = "Điền vào chỗ trống: " + it.s.replace(it.kw, "_____");
    out.push({ text: qt, options: opts, answer: opts.indexOf(it.kw), explanation: `Trích từ tài liệu: "${it.s}"`, level: classifyLevel(it.s), type: "mcq", topic, subject });
  }
  return out;
}

export function generateFlashcards(text: string, count = 12): { front: string; back: string }[] {
  const cards: { front: string; back: string }[] = [];
  for (const s of sentences(text)) {
    const m = s.match(/^(.{3,60}?)\s+(?:là|được gọi là|được định nghĩa là|means|is defined as|refers to)\s+(.{8,220})$/i);
    if (m) cards.push({ front: `${m[1].replace(/^[-•*\d.\s]+/, "")} là gì?`, back: m[2].replace(/[.]$/, "") });
    if (cards.length >= count) break;
  }
  if (cards.length < Math.min(count, 4)) {
    for (const s of summarize(text, count)) {
      if (cards.length >= count) break;
      const kw = keywords(s).sort((a, b) => b.length - a.length)[0];
      if (kw) cards.push({ front: s.replace(new RegExp(kw, "i"), "_____"), back: kw });
    }
  }
  return cards.slice(0, count);
}

/* ───────── Slide ngoại tuyến ───────── */
export function localSlides(topic: string, source?: string, count = 8): SlideData[] {
  const slides: SlideData[] = [];
  const trans: SlideData["transition"][] = ["fade", "slide", "zoom", "flip"];
  slides.push({ layout: "title", title: topic, bullets: ["Bài giảng do Ultra Study AI tạo", new Date().toLocaleDateString("vi-VN")], image: "🎓", transition: "fade" });
  const kbs = searchKB(topic, 2);
  if (source && source.trim().length > 80) {
    const paras = source.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p.length > 40);
    const chunks = paras.length >= 3 ? paras : summarize(source, count * 3);
    const per = Math.max(1, Math.ceil(chunks.length / Math.max(1, count - 2)));
    for (let i = 0; i < chunks.length && slides.length < count - 1; i += per) {
      const grp = chunks.slice(i, i + per);
      const bl = grp.flatMap((p) => sentences(p).slice(0, 2).length ? sentences(p).slice(0, 2) : [p.slice(0, 160)]).slice(0, 5).map((b) => (b.length > 150 ? b.slice(0, 147) + "…" : b));
      slides.push({ layout: "bullets", title: grp[0].split(/[.:\n]/)[0].slice(0, 60) || `Phần ${slides.length}`, bullets: bl, transition: trans[slides.length % 4] });
    }
  } else if (kbs.length) {
    for (const k of kbs) {
      const lines = k.content.split("\n").map((l) => l.trim()).filter(Boolean);
      const body = lines.filter((l) => !l.startsWith("##"));
      slides.push({ layout: "bullets", title: k.title, bullets: body.slice(0, 5).map((l) => l.replace(/^[-\d.\s]+/, "").replace(/\*\*/g, "")), transition: trans[slides.length % 4] });
      if (body.length > 5) slides.push({ layout: "two-col", title: k.title + " (tiếp)", bullets: body.slice(5, 8).map((l) => l.replace(/^[-\d.\s]+/, "").replace(/\*\*/g, "")), right: ["Ví dụ minh họa", "Bài tập vận dụng", "Lưu ý khi làm bài"], transition: "slide" });
    }
  } else {
    const gen = ["Mục tiêu bài học", "Khái niệm cốt lõi", "Công thức / nguyên lí quan trọng", "Ví dụ minh họa", "Lỗi sai thường gặp", "Bài tập vận dụng"];
    gen.forEach((g, i) => slides.push({ layout: "bullets", title: g, bullets: [`${g} của chủ đề "${topic}"`, "Nêu định nghĩa rõ ràng, ngắn gọn", "Liên hệ ví dụ thực tế", "Chuẩn bị câu hỏi thảo luận"], transition: trans[i % 4] }));
  }
  slides.push({ layout: "chart", title: "Mức độ nắm vững qua từng phần (ví dụ)", bullets: [], chart: { kind: "bar", labels: ["Nhận biết", "Thông hiểu", "Vận dụng", "VD cao"], values: [90, 75, 55, 30] }, transition: "zoom" });
  slides.push({ layout: "mindmap", title: "Sơ đồ tư duy", bullets: [], mind: { center: topic, branches: [{ label: "Khái niệm", children: ["Định nghĩa", "Tính chất"] }, { label: "Công thức", children: ["Cơ bản", "Mở rộng"] }, { label: "Bài tập", children: ["Nhận biết", "Vận dụng"] }, { label: "Ứng dụng", children: ["Thực tế", "Liên môn"] }] }, transition: "flip" });
  slides.push({ layout: "title", title: "Cảm ơn đã lắng nghe!", bullets: ["Câu hỏi & thảo luận"], image: "🙌", transition: "fade" });
  return slides.slice(0, Math.max(count, 5));
}

/* ───────── Chấm tự luận ngoại tuyến ───────── */
export function gradeEssayLocal(answer: string, model: string): { score: number; feedback: string } {
  const a = new Set(keywords(answer));
  const mk = [...new Set(keywords(model))];
  if (!answer.trim()) return { score: 0, feedback: "Chưa có bài làm." };
  if (mk.length === 0) return { score: 0.5, feedback: "Không có đáp án mẫu – cần giáo viên chấm." };
  const hit = mk.filter((w) => a.has(w));
  const ratio = hit.length / mk.length;
  const lenFactor = Math.min(1, answer.trim().length / Math.max(60, model.length * 0.5));
  const score = Math.round(Math.min(1, ratio * 1.15) * (0.6 + 0.4 * lenFactor) * 100) / 100;
  const miss = mk.filter((w) => !a.has(w)).slice(0, 6);
  return { score, feedback: `Bạn đã nêu ${hit.length}/${mk.length} ý khóa của đáp án mẫu.${miss.length ? " Còn thiếu: " + miss.join(", ") + "." : ""}` };
}

/* ───────── Dịch vụ tự điển nhỏ ───────── */
export const DICTIONARY: Record<string, { type: string; vi: string; ex: string }> = {
  hypothesis: { type: "n.", vi: "giả thuyết", ex: "The hypothesis was tested in the lab." },
  theorem: { type: "n.", vi: "định lí", ex: "Pythagoras' theorem relates the sides of a right triangle." },
  equation: { type: "n.", vi: "phương trình", ex: "Solve the quadratic equation." },
  derivative: { type: "n.", vi: "đạo hàm", ex: "The derivative of x² is 2x." },
  integral: { type: "n.", vi: "tích phân", ex: "Evaluate the definite integral." },
  molecule: { type: "n.", vi: "phân tử", ex: "A water molecule has two hydrogen atoms." },
  atom: { type: "n.", vi: "nguyên tử", ex: "An atom consists of protons, neutrons and electrons." },
  photosynthesis: { type: "n.", vi: "quang hợp", ex: "Photosynthesis occurs in chloroplasts." },
  velocity: { type: "n.", vi: "vận tốc", ex: "Velocity is a vector quantity." },
  acceleration: { type: "n.", vi: "gia tốc", ex: "Acceleration equals force divided by mass." },
  ecosystem: { type: "n.", vi: "hệ sinh thái", ex: "A forest is a complex ecosystem." },
  inheritance: { type: "n.", vi: "sự di truyền / thừa kế", ex: "Genetic inheritance follows Mendel's laws." },
  literature: { type: "n.", vi: "văn học", ex: "She studies Vietnamese literature." },
  conditional: { type: "adj./n.", vi: "(câu) điều kiện", ex: "Use the second conditional for unreal situations." },
  vocabulary: { type: "n.", vi: "từ vựng", ex: "Build your vocabulary every day." },
  analyze: { type: "v.", vi: "phân tích", ex: "Analyze the poem's imagery." },
  evidence: { type: "n.", vi: "bằng chứng", ex: "Provide evidence to support your claim." },
  frequency: { type: "n.", vi: "tần số", ex: "The frequency of the wave is 50 Hz." },
  wavelength: { type: "n.", vi: "bước sóng", ex: "Wavelength = speed / frequency." },
  catalyst: { type: "n.", vi: "chất xúc tác", ex: "A catalyst speeds up a reaction." },
  enzyme: { type: "n.", vi: "enzim", ex: "Enzymes are biological catalysts." },
  vector: { type: "n.", vi: "vectơ", ex: "A vector has magnitude and direction." },
  probability: { type: "n.", vi: "xác suất", ex: "The probability of heads is 1/2." },
  pyramid: { type: "n.", vi: "hình chóp", ex: "The volume of a pyramid is one third base times height." },
};
