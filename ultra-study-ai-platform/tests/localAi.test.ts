import assert from "node:assert/strict";
import { test } from "node:test";
import { evalExpr, generateFlashcards, generateQuestionsFromText, gradeEssayLocal, localSlides, searchKB, solveMath } from "../src/lib/localAi";
import { parseQuery } from "../src/lib/web";

test("evalExpr: số học, hàm, nhân ngầm, độ", () => {
  assert.equal(evalExpr("2+3*4"), 14);
  assert.equal(evalExpr("(3+4)*5-sqrt(16)"), 31);
  assert.equal(evalExpr("2^3^2"), 512);
  assert.equal(evalExpr("5!"), 120);
  assert.ok(Math.abs(evalExpr("sin(30°)") - 0.5) < 1e-9);
  assert.equal(evalExpr("2x", { x: 4 }), 8);
  assert.throws(() => evalExpr("process.exit()"));
});

test("solveMath: phương trình bậc 2, bậc 1, đạo hàm, tích phân", () => {
  assert.match(solveMath("x^2 - 5x + 6 = 0")!.answer, /x = 3 hoặc x = 2/);
  assert.equal(solveMath("2x + 3 = 11")!.answer, "x = 4");
  assert.match(solveMath("x^2 + 1 = 0")!.answer, /Vô nghiệm thực/);
  assert.equal(solveMath("đạo hàm của x^3 + 2x - 5")!.answer, "f'(x) = 3x^2 + 2");
  assert.equal(solveMath("tích phân từ 0 đến 1 của 2x")!.answer, "1");
  assert.equal(solveMath("(3+4)*5")!.answer, "35");
  assert.equal(solveMath("xin chào bạn"), null);
});

test("searchKB tìm đúng chủ đề", () => {
  assert.equal(searchKB("công thức thể tích hình chóp")[0].id, "toan-hinhchop");
  assert.equal(searchKB("dao động điều hòa con lắc lò xo")[0].id, "ly-daodong");
});

test("parseQuery hiểu yêu cầu tìm đề", () => {
  const p = parseQuery("Đề thi cuối kỳ 1 Toán lớp 11");
  assert.equal(p.type, "exam");
  assert.equal(p.subject, "toan");
  assert.equal(p.grade, 11);
  assert.match(p.term ?? "", /Cuối kỳ 1/);
});

const TEXT = "Quang hợp là quá trình thực vật hấp thụ ánh sáng để tổng hợp chất hữu cơ từ khí cacbonic và nước. Hô hấp tế bào là quá trình phân giải chất hữu cơ để giải phóng năng lượng ATP cho tế bào. Lục lạp là bào quan thực hiện quang hợp ở tế bào thực vật có chứa diệp lục. Ti thể là bào quan thực hiện hô hấp tế bào và tạo ra phần lớn ATP.";

test("tạo câu hỏi, flashcard, slide từ văn bản", () => {
  const qs = generateQuestionsFromText(TEXT, 3);
  assert.ok(qs.length >= 2);
  for (const q of qs) assert.equal(q.options.length, 4);
  assert.ok(generateFlashcards(TEXT, 5).length >= 2);
  const slides = localSlides("Quang hợp", TEXT, 6);
  assert.ok(slides.length >= 5);
  assert.equal(slides[0].layout, "title");
});

test("chấm tự luận ngoại tuyến", () => {
  const model = "Quang hợp tạo chất hữu cơ từ cacbonic và nước nhờ ánh sáng";
  assert.ok(gradeEssayLocal("Quang hợp dùng ánh sáng biến cacbonic và nước thành chất hữu cơ", model).score > 0.5);
  assert.equal(gradeEssayLocal("", model).score, 0);
});
