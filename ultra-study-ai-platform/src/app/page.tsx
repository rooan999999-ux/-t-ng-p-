import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const FEATURES = [
  ["🎓", "Khóa học cá nhân", "Tạo khóa học, ghi chú trong bài, tự lưu tiến độ và tiếp tục đúng vị trí đã dừng."],
  ["🔎", "AI tìm tài liệu", "Tìm đề thi, bài giảng, sách từ nguồn công khai và nhập hợp pháp vào kho học tập."],
  ["📝", "Trộn đề thi AI", "Nhận diện câu hỏi từ PDF/Word, trộn mã đề, ma trận, đồng hồ, chấm điểm tự động."],
  ["🤖", "Gia sư AI 24/7", "Giải toán từng bước, giải thích công thức, phân tích tài liệu và lỗi sai."],
  ["🧊", "Mô phỏng 3D", "Hình chóp, Oxyz, sóng, nguyên tử, phân tử, tế bào và ADN – xoay & phóng to."],
  ["🖥️", "Tạo Slide AI", "AI viết nội dung, sơ đồ tư duy, biểu đồ, xuất PPTX/PDF."],
  ["🗓️", "Lịch & Pomodoro", "Thời khóa biểu, nhắc lịch, đồng hồ học và thống kê theo tuần/tháng."],
  ["👥", "Cộng đồng học tập", "Nhóm, chat, hỏi đáp, thi đấu và bảng xếp hạng."],
];

export default async function Home() {
  const user = await getUser();
  if (user) redirect("/dashboard");
  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-2xl">🎓</span>
          <span className="text-xl font-extrabold text-grad">Ultra Study AI</span>
        </div>
        <div className="flex gap-2">
          <Link href="/login" className="btn">Đăng nhập</Link>
          <Link href="/login?mode=register" className="btn btn-primary">Đăng ký miễn phí</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-8 md:grid-cols-2 md:py-14">
        <div className="anim-in">
          <span className="chip mb-4">✨ Nền tảng học tập AI toàn diện cho học sinh lớp 10 – 11 – 12</span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
            <span className="text-grad">Học thông minh</span>
            <br />
            Thi dễ dàng
            <br />
            Vươn tới ước mơ
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">Học trực tiếp, luyện đề trộn mã, hỏi gia sư AI, xem mô phỏng 3D, tạo slide và học cùng bạn bè – tất cả trong một website duy nhất.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/login?mode=register" className="btn btn-primary !px-6 !py-3 text-base">🚀 Bắt đầu học ngay</Link>
            <Link href="/login" className="btn !px-6 !py-3 text-base">Tôi đã có tài khoản</Link>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-2 text-sm text-muted">
            {["Học online mọi lúc", "Trộn đề thi thông minh", "Mô phỏng 3D trực quan", "Chia sẻ & thảo luận"].map((t) => (
              <li key={t}>✅ {t}</li>
            ))}
          </ul>
        </div>
        <div className="glass glow-ring overflow-hidden p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hero.jpg" alt="Ultra Study AI – học sinh với tai nghe và các biểu tượng khoa học" className="aspect-[16/10] w-full rounded-2xl object-cover" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([i, t, d]) => (
            <div key={t} className="glass p-5 transition hover:-translate-y-1">
              <div className="mb-3 text-3xl">{i}</div>
              <h3 className="font-bold">{t}</h3>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">© Ultra Study AI – Học thông minh, thi dễ dàng.</footer>
    </main>
  );
}
