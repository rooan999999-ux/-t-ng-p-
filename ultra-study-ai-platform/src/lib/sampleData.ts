import type { Q } from "./exam";

function q(
  subject: string,
  topic: string,
  level: string,
  text: string,
  options: string[],
  answer: number,
  explanation: string,
): Q {
  return { subject, topic, level, text, options, answer, explanation, type: "mcq" };
}

export const SAMPLE_QUESTIONS: (Q & { grade: number })[] = [
  { ...q("toan", "Hàm số bậc hai", "nb", "Đỉnh của parabol y = x² − 4x + 3 là điểm nào sau đây?", ["I(2; −1)", "I(−2; −1)", "I(2; 1)", "I(4; 3)"], 0, "x = −b/2a = 2; y = 4 − 8 + 3 = −1."), grade: 10 },
  { ...q("toan", "Phương trình bậc hai", "th", "Tổng hai nghiệm của phương trình x² − 5x + 6 = 0 bằng", ["5", "6", "−5", "1"], 0, "Theo Viète: x₁ + x₂ = −b/a = 5."), grade: 10 },
  { ...q("toan", "Phương trình bậc hai", "th", "Phương trình x² − 2x + m = 0 có nghiệm kép khi m bằng", ["1", "−1", "2", "0"], 0, "Δ = 4 − 4m = 0 ⇒ m = 1."), grade: 10 },
  { ...q("toan", "Phương trình bậc hai", "vd", "Có bao nhiêu giá trị nguyên của m ∈ [−5; 5] để phương trình x² − 2x + m = 0 vô nghiệm?", ["4", "5", "6", "7"], 0, "Δ' = 1 − m < 0 ⇒ m > 1 ⇒ m ∈ {2, 3, 4, 5}: có 4 giá trị."), grade: 10 },
  { ...q("toan", "Lượng giác", "nb", "Công thức nào sau đây đúng?", ["sin²x + cos²x = 1", "sin²x − cos²x = 1", "sin x + cos x = 1", "tan x·cot x = 0"], 0, "Đẳng thức lượng giác cơ bản."), grade: 11 },
  { ...q("toan", "Cấp số cộng", "th", "Cấp số cộng có u₁ = 2, d = 3. Số hạng u₁₀ bằng", ["29", "32", "27", "30"], 0, "u₁₀ = 2 + 9·3 = 29."), grade: 11 },
  { ...q("toan", "Hình chóp", "vd", "Hình chóp S.ABCD có đáy là hình vuông cạnh a, SA ⊥ (ABCD), SA = a. Thể tích khối chóp bằng", ["a³/3", "a³", "a³/2", "a³/6"], 0, "V = (1/3)·a²·a = a³/3."), grade: 11 },
  { ...q("toan", "Tổ hợp", "th", "Có bao nhiêu cách chọn 3 học sinh từ 10 học sinh?", ["120", "720", "30", "1000"], 0, "C(10,3) = 120."), grade: 11 },
  { ...q("toan", "Đạo hàm", "nb", "Đạo hàm của hàm số y = x³ là", ["3x²", "x²", "3x", "x³/3"], 0, "(xⁿ)' = n·xⁿ⁻¹."), grade: 11 },
  { ...q("toan", "Tích phân", "th", "Tích phân ∫₀¹ 2x dx bằng", ["1", "2", "0", "1/2"], 0, "[x²]₀¹ = 1."), grade: 12 },
  { ...q("toan", "Oxyz", "th", "Trong Oxyz, cho A(1;2;3), B(3;2;1). Độ dài AB bằng", ["2√2", "4", "√2", "8"], 0, "AB = √(4 + 0 + 4) = 2√2."), grade: 12 },
  { ...q("toan", "Logarit", "th", "Giá trị của log₂ 8 bằng", ["3", "2", "4", "8"], 0, "2³ = 8."), grade: 12 },
  { ...q("toan", "Số phức", "vd", "Mô-đun của số phức z = 3 + 4i bằng", ["5", "7", "25", "1"], 0, "√(9 + 16) = 5."), grade: 12 },
  { ...q("ly", "Dao động điều hòa", "nb", "Trong dao động điều hòa, đại lượng nào sau đây không đổi theo thời gian?", ["Biên độ", "Li độ", "Vận tốc", "Gia tốc"], 0, "Biên độ A là hằng số."), grade: 12 },
  { ...q("ly", "Dao động điều hòa", "th", "Con lắc lò xo có m = 0,1 kg, k = 40 N/m. Chu kì dao động xấp xỉ", ["0,314 s", "0,628 s", "3,14 s", "0,1 s"], 0, "T = 2π√(m/k) = 2π√0,0025 = 0,314 s."), grade: 12 },
  { ...q("ly", "Sóng cơ", "th", "Sóng có tần số 50 Hz, vận tốc 20 m/s thì bước sóng bằng", ["0,4 m", "2,5 m", "40 m", "1000 m"], 0, "λ = v/f = 0,4 m."), grade: 12 },
  { ...q("ly", "Điện xoay chiều", "vd", "Mạch RLC có R = 30 Ω, Z_L = 60 Ω, Z_C = 20 Ω. Tổng trở bằng", ["50 Ω", "70 Ω", "110 Ω", "30 Ω"], 0, "Z = √(30² + 40²) = 50 Ω."), grade: 12 },
  { ...q("ly", "Newton", "nb", "Biểu thức nào mô tả định luật II Newton?", ["F = m·a", "F = m/a", "F = a/m", "F = m·v"], 0, "Gia tốc tỉ lệ với hợp lực."), grade: 10 },
  { ...q("hoa", "Nguyên tử", "nb", "Nguyên tử Na (Z = 11) có cấu hình electron là", ["1s²2s²2p⁶3s¹", "1s²2s²2p⁶3s²", "1s²2s²2p⁵3s²", "1s²2s²2p⁶3p¹"], 0, "11 electron điền theo thứ tự mức năng lượng."), grade: 10 },
  { ...q("hoa", "pH", "th", "Dung dịch HCl 0,01M có pH bằng", ["2", "1", "12", "7"], 0, "[H⁺] = 10⁻² ⇒ pH = 2."), grade: 11 },
  { ...q("hoa", "Mol", "th", "Số mol của 5,6 gam Fe (M = 56) là", ["0,1 mol", "1 mol", "0,01 mol", "10 mol"], 0, "n = m/M = 0,1."), grade: 10 },
  { ...q("hoa", "Este", "vd", "Thủy phân este trong dung dịch NaOH (đun nóng) được gọi là phản ứng", ["xà phòng hóa", "este hóa", "trùng hợp", "hiđro hóa"], 0, "Tạo muối của axit cacboxylic và ancol."), grade: 12 },
  { ...q("sinh", "ADN", "nb", "Nguyên tắc bổ sung trong cấu trúc ADN là", ["A – T, G – X", "A – G, T – X", "A – X, T – G", "A – U, G – X"], 0, "A liên kết T bằng 2 liên kết H, G liên kết X bằng 3 liên kết H."), grade: 12 },
  { ...q("sinh", "Menđen", "th", "Phép lai Aa × Aa (trội hoàn toàn) cho tỉ lệ kiểu hình ở đời con là", ["3 trội : 1 lặn", "1 : 1", "1 : 2 : 1", "9 : 3 : 3 : 1"], 0, "Kiểu gen 1AA : 2Aa : 1aa ⇒ 3 : 1."), grade: 12 },
  { ...q("sinh", "Tế bào", "nb", "Bào quan nào được gọi là 'nhà máy năng lượng' của tế bào?", ["Ti thể", "Lục lạp", "Ribôxôm", "Nhân"], 0, "Ti thể thực hiện hô hấp tạo ATP."), grade: 10 },
  { ...q("sinh", "Phân bào", "th", "Một tế bào nguyên phân 3 lần liên tiếp tạo ra số tế bào con là", ["8", "6", "4", "16"], 0, "2³ = 8."), grade: 10 },
  { ...q("anh", "Conditionals", "th", "If I ___ more time, I would learn another language.", ["had", "have", "will have", "had had"], 0, "Câu điều kiện loại 2 dùng quá khứ đơn ở mệnh đề If."), grade: 11 },
  { ...q("anh", "Tenses", "nb", "She ___ in Hanoi since 2015.", ["has lived", "lived", "is living", "lives"], 0, "since + mốc thời gian ⇒ hiện tại hoàn thành."), grade: 10 },
  { ...q("anh", "Passive", "th", "The report ___ by the manager yesterday.", ["was written", "is written", "wrote", "has written"], 0, "Bị động quá khứ đơn: was/were + V3."), grade: 12 },
  { ...q("van", "Nghị luận", "nb", "Trong đoạn văn nghị luận xã hội, phần 'bàn luận' có nhiệm vụ chính là gì?", ["Phân tích, chứng minh, đánh giá vấn đề bằng lí lẽ và dẫn chứng", "Giới thiệu tác giả", "Chỉ nêu cảm xúc cá nhân", "Chép lại đề bài"], 0, "Bàn luận gồm lí lẽ, dẫn chứng, mở rộng, phản đề."), grade: 12 },
];
