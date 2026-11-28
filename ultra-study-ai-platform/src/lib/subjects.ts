export type Subject = { id: string; name: string; color: string; emoji: string; grad: string };

export const SUBJECTS: Subject[] = [
  { id: "toan", name: "Toán", color: "#3b82f6", emoji: "📐", grad: "linear-gradient(135deg,#1d4ed8,#22d3ee)" },
  { id: "ly", name: "Vật Lý", color: "#8b5cf6", emoji: "⚛️", grad: "linear-gradient(135deg,#6d28d9,#ec4899)" },
  { id: "hoa", name: "Hóa học", color: "#10b981", emoji: "🧪", grad: "linear-gradient(135deg,#047857,#a3e635)" },
  { id: "sinh", name: "Sinh học", color: "#14b8a6", emoji: "🧬", grad: "linear-gradient(135deg,#0f766e,#22d3ee)" },
  { id: "van", name: "Ngữ văn", color: "#f59e0b", emoji: "📖", grad: "linear-gradient(135deg,#b45309,#f472b6)" },
  { id: "anh", name: "Tiếng Anh", color: "#ec4899", emoji: "🔤", grad: "linear-gradient(135deg,#be185d,#8b5cf6)" },
  { id: "su", name: "Lịch sử", color: "#a16207", emoji: "🏛️", grad: "linear-gradient(135deg,#92400e,#fbbf24)" },
  { id: "dia", name: "Địa lý", color: "#0ea5e9", emoji: "🌏", grad: "linear-gradient(135deg,#0369a1,#34d399)" },
  { id: "tin", name: "Tin học", color: "#6366f1", emoji: "💻", grad: "linear-gradient(135deg,#4338ca,#22d3ee)" },
  { id: "gdcd", name: "GDKT&PL", color: "#ef4444", emoji: "⚖️", grad: "linear-gradient(135deg,#b91c1c,#f59e0b)" },
  { id: "khac", name: "Khác", color: "#64748b", emoji: "📚", grad: "linear-gradient(135deg,#334155,#6366f1)" },
];

export const GRADES = [10, 11, 12];

export const LEVELS: { id: string; name: string; color: string }[] = [
  { id: "nb", name: "Nhận biết", color: "#22c55e" },
  { id: "th", name: "Thông hiểu", color: "#3b82f6" },
  { id: "vd", name: "Vận dụng", color: "#f59e0b" },
  { id: "vdc", name: "Vận dụng cao", color: "#ef4444" },
];

export function subjectOf(id: string): Subject {
  return SUBJECTS.find((s) => s.id === id) ?? SUBJECTS[SUBJECTS.length - 1];
}

export function levelName(id: string): string {
  return LEVELS.find((l) => l.id === id)?.name ?? id;
}

export const BADGES: { code: string; name: string; desc: string; emoji: string }[] = [
  { code: "first_login", name: "Khởi đầu", desc: "Tạo tài khoản Ultra Study AI", emoji: "🚀" },
  { code: "first_course", name: "Nhà sáng lập", desc: "Tạo hoặc thêm khóa học đầu tiên", emoji: "🎓" },
  { code: "first_lesson", name: "Học viên chăm chỉ", desc: "Hoàn thành bài học đầu tiên", emoji: "📗" },
  { code: "ten_lessons", name: "Mọt sách", desc: "Hoàn thành 10 bài học", emoji: "📚" },
  { code: "first_exam", name: "Chiến binh phòng thi", desc: "Nộp bài thi đầu tiên", emoji: "📝" },
  { code: "ace_exam", name: "Điểm 9+", desc: "Đạt từ 9 điểm trong một bài thi", emoji: "🏆" },
  { code: "perfect", name: "Tuyệt đối", desc: "Đạt điểm 10 trong một bài thi", emoji: "💯" },
  { code: "focus_1h", name: "Tập trung cao độ", desc: "Học tổng cộng 1 giờ", emoji: "⏱️" },
  { code: "focus_10h", name: "Marathon", desc: "Học tổng cộng 10 giờ", emoji: "🔥" },
  { code: "streak_3", name: "Chuỗi 3 ngày", desc: "Học 3 ngày liên tiếp", emoji: "📆" },
  { code: "streak_7", name: "Chuỗi 7 ngày", desc: "Học 7 ngày liên tiếp", emoji: "🌟" },
  { code: "social", name: "Người kết nối", desc: "Tham gia một nhóm học tập", emoji: "🤝" },
  { code: "helper", name: "Người giúp đỡ", desc: "Trả lời một câu hỏi trong cộng đồng", emoji: "💬" },
  { code: "cards_20", name: "Bậc thầy ghi nhớ", desc: "Tạo 20 flashcard", emoji: "🃏" },
  { code: "slide_maker", name: "Nhà thuyết trình", desc: "Tạo bộ slide đầu tiên", emoji: "🖥️" },
];

export const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}p`;
  return `${m}p`;
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${p(h)}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}

export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
