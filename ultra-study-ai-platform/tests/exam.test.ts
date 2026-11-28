import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVariant, classifyLevel, finalScore, gradeMcq, parseQuestions, pickByMatrix, variantCodes, type Q } from "../src/lib/exam";

const SAMPLE = `ĐỀ KIỂM TRA
Câu 1. Đỉnh của parabol y = x² − 4x + 3 là
A. I(2; −1)
B. I(−2; −1)
C. I(2; 1)
D. I(4; 3)
Đáp án: A
Lời giải: x = −b/2a = 2.
Câu 2: Tổng hai nghiệm của x² − 5x + 6 = 0 bằng A. 5 B. 6 C. −5 D. 1
Câu 3. Chứng minh rằng với mọi m, phương trình luôn có nghiệm.
BẢNG ĐÁP ÁN
1.A 2.A`;

test("parseQuestions nhận diện câu trắc nghiệm, đáp án, lời giải và tự luận", () => {
  const r = parseQuestions(SAMPLE, { subject: "toan" });
  assert.equal(r.questions.length, 3);
  assert.equal(r.questions[0].type, "mcq");
  assert.equal(r.questions[0].options.length, 4);
  assert.equal(r.questions[0].answer, 0);
  assert.match(r.questions[0].explanation, /−b\/2a/);
  assert.equal(r.questions[1].options.length, 4, "đáp án viết trên một dòng");
  assert.equal(r.questions[1].answer, 0, "đọc từ bảng đáp án cuối đề");
  assert.equal(r.questions[2].type, "essay");
  assert.equal(r.questions[2].level, "vdc");
});

test("parseQuestions cảnh báo khi không có câu hỏi", () => {
  const r = parseQuestions("xin chào");
  assert.equal(r.questions.length, 0);
  assert.ok(r.warnings.length > 0);
});

const bank: Q[] = Array.from({ length: 12 }, (_, i) => ({
  text: `Câu hỏi ${i}`,
  options: ["a", "b", "c", "d"],
  answer: i % 4,
  explanation: "",
  level: ["nb", "th", "vd", "vdc"][i % 4],
  type: "mcq" as const,
  topic: "t",
  subject: "toan",
}));

test("buildVariant: mã đề ổn định, trộn đáp án nhưng vẫn giữ đúng đáp án", () => {
  const a = buildVariant(bank, { code: "101", shuffleQuestions: true, shuffleOptions: true });
  const b = buildVariant(bank, { code: "101", shuffleQuestions: true, shuffleOptions: true });
  const c = buildVariant(bank, { code: "102", shuffleQuestions: true, shuffleOptions: true });
  assert.deepEqual(a.map((q) => q.orig), b.map((q) => q.orig), "cùng mã đề → cùng thứ tự");
  assert.notDeepEqual(a.map((q) => q.orig), c.map((q) => q.orig), "khác mã đề → khác thứ tự");
  for (const q of a) {
    const src = bank[q.orig];
    assert.equal(q.options[q.answer], src.options[src.answer], "đáp án đúng vẫn là nội dung cũ");
    assert.equal([...q.options].sort().join(), [...src.options].sort().join());
  }
});

test("buildVariant không trộn đáp án dạng 'Cả A và B đúng'", () => {
  const q: Q = { text: "x", options: ["một", "hai", "Cả A và B đều đúng", "không"], answer: 2, explanation: "", level: "th", type: "mcq", topic: "", subject: "toan" };
  for (const code of ["101", "102", "103", "104"]) assert.deepEqual(buildVariant([q], { code, shuffleQuestions: true, shuffleOptions: true })[0].options, q.options);
});

test("chấm điểm tự động và thang 10", () => {
  const v = buildVariant(bank.slice(0, 4), { code: "101", shuffleQuestions: false, shuffleOptions: false });
  const answers: Record<string, number> = { "0": v[0].answer, "1": v[1].answer, "2": (v[2].answer + 1) % 4 };
  const g = gradeMcq(v, answers);
  assert.equal(g.filter((x) => x.correct).length, 2);
  assert.equal(finalScore(v, g.map((x) => x.score)), 5);
});

test("pickByMatrix lấy đúng số câu theo mức độ và báo thiếu", () => {
  const r = pickByMatrix(bank, { nb: 2, th: 1, vdc: 1 }, 1);
  assert.equal(r.picked.length, 4);
  assert.equal(r.picked.filter((q) => q.level === "nb").length, 2);
  assert.equal(pickByMatrix(bank, { nb: 10 }, 1).shortage.length, 1);
});

test("variantCodes & classifyLevel", () => {
  assert.deepEqual(variantCodes(3), ["101", "102", "103"]);
  assert.equal(classifyLevel("Định nghĩa nào sau đây đúng?"), "nb");
  assert.equal(classifyLevel("Tìm m để hàm số đạt giá trị lớn nhất"), "vdc");
});
