# Ultra Study AI

Nền tảng học tập – thi cử – gia sư AI – mô phỏng 3D – tạo slide – lịch học – cộng đồng cho học sinh THPT (lớp 10, 11, 12).
Xây dựng bằng **Next.js (App Router) + TypeScript + PostgreSQL (Drizzle ORM) + Three.js**.

> Về quy mô mã nguồn: dự án được viết thành các module thực sự hoạt động (không sinh code lặp để "đủ dòng"). Hãy đếm bằng
> `find src tests -name '*.ts*' | xargs wc -l`. Kiến trúc được chia module rõ ràng để mở rộng tiếp.

## Tính năng đã hoạt động

| Module | Nội dung |
|---|---|
| **Hệ thống học tập** | Tạo khóa học, thêm khóa mẫu (Toán/Lý/Hóa/Sinh/Văn/Anh, lớp 10–12), soạn bài bằng AI, nhúng video, ghi chú trong bài (tự lưu), yêu thích, tự lưu tiến độ cuộn, **tiếp tục học từ vị trí đã dừng**, tải PDF/DOCX/PPTX để trích xuất nội dung |
| **AI tìm tài liệu** | Phân tích câu truy vấn (loại tài liệu, môn, lớp, năm, kỳ thi) → liệt kê nguồn công khai (Bộ GD&ĐT, VietJack, Loigiaihay, YouTube, Khan Academy…) + kết quả trực tiếp từ Wikipedia/Open Library/Internet Archive. Nhập vào kho: chỉ tải khi trang cho phép (**tuân thủ robots.txt**, chặn địa chỉ nội bộ/SSRF) |
| **Trộn đề thi** | Nhận diện câu hỏi từ PDF/DOCX/PPTX/văn bản (đáp án, bảng đáp án cuối đề, lời giải), phân loại mức độ, ma trận đề, nhiều mã đề, trộn câu & đáp án A–D (giữ nguyên "Cả A và B đúng"), trắc nghiệm + tự luận (AI chấm), đồng hồ đếm ngược theo máy chủ, tự lưu, tự nộp khi hết giờ, chấm điểm, lời giải, sổ câu sai, **xuất PDF** |
| **Gia sư AI** | Hỏi đáp nhiều chế độ (cơ bản / từng bước / nâng cao), phân tích tài liệu đính kèm, giải toán từng bước (bậc 1–2, đạo hàm, tích phân…), bài tập theo trình độ, phát hiện lỗ hổng kiến thức, kế hoạch học, chấm bài & phân tích lỗi, nhập/đọc bằng giọng nói |
| **Mô phỏng 3D** | 14 mô hình Three.js: hình chóp, lăng trụ, vectơ Oxyz, mặt cầu cắt mặt phẳng, con lắc lò xo, sóng & giao thoa, điện trường, ném xiên, nguyên tử Bohr, phân tử, phản ứng hóa học, tế bào, ADN, quang hợp. Xoay/zoom, chỉnh thông số, bấm vào vật thể để xem giải thích |
| **Tạo slide** | AI viết nội dung từ chủ đề hoặc tài liệu, 7 bố cục, biểu đồ, sơ đồ tư duy, hiệu ứng chuyển slide, chỉnh sửa từng thành phần, trình chiếu, **xuất PPTX** & **PDF** |
| **Lịch & đồng hồ** | Lịch tháng/tuần/ngày, lặp hằng tuần, thời khóa biểu tự động, nhắc lịch (thông báo trong app + trình duyệt), Pomodoro / bấm giờ / đếm ngược chạy xuyên trang, chế độ tập trung, thống kê giờ học tuần/tháng, mục tiêu |
| **Mạng xã hội học tập** | Đăng ký/đăng nhập, hồ sơ, nhóm (mã mời), phòng chat nhóm, đăng câu hỏi/tài liệu/đề/bài giảng, bình luận lồng nhau, thích, đánh dấu đã giải, cuộc thi có thời hạn, bảng xếp hạng (XP / giờ học tuần / điểm TB) |
| **Phân tích** | Biểu đồ điểm, theo môn, theo mức độ, kiến thức yếu, tiến độ khóa học, mục tiêu, báo cáo hằng ngày, dự đoán nội dung cần ôn |
| **Mở rộng** | Flashcard lặp lại ngắt quãng (SM-2) + AI tạo thẻ, sổ tay, từ điển, máy tính khoa học, OCR (Tesseract chạy trên trình duyệt), sơ đồ tư duy, tạo câu hỏi từ tài liệu, kho đề cộng đồng, huy hiệu (15), thử thách tuần, thông báo, Dark/Light mode, quản trị & phân quyền |

## Cài đặt

Yêu cầu: Node.js ≥ 20, PostgreSQL ≥ 14.

```bash
npm install
cp .env.example .env            # chỉnh DATABASE_URL (và AI_API_KEY nếu có)
npx drizzle-kit push            # tạo bảng
npm run build && npm start      # hoặc: npm run dev
```

Mở http://localhost:3000, đăng ký tài khoản. **Tài khoản đầu tiên tự động là quản trị viên (admin).** Mỗi người dùng mới được tạo sẵn
ngân hàng câu hỏi mẫu, 3 đề thi mẫu, bộ flashcard và nhóm mặc định.

### Bật AI (tuỳ chọn nhưng khuyến nghị)

Đặt biến môi trường (tương thích OpenAI Chat Completions, dùng được với OpenAI, OpenRouter, Groq, Ollama…):

```
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1   # mặc định
AI_MODEL=gpt-4o-mini                     # mặc định
```

Không có khóa, ứng dụng vẫn chạy bằng **bộ máy ngoại tuyến**: giải toán từng bước, kho kiến thức 35 chủ đề, tạo câu hỏi/flashcard/slide từ văn bản.

### Kiểm thử

```bash
npx tsx --test tests/*.test.ts   # 13 test: bộ đọc đề, trộn mã đề, chấm điểm, ma trận, giải toán, tạo câu hỏi…
npx tsc --noEmit                 # kiểm tra kiểu
```

## Kiến trúc

```
src/
  app/
    (app)/…            # các trang cần đăng nhập (layout kiểm tra phiên, bọc Shell + Timer)
    api/…              # route handler: auth, courses, library, upload, search, exams, tutor, slides,
                       #   schedule, community, analytics, dashboard, tools, me, admin, health
  components/          # Shell, Timer (toàn cục), SlideView, Lab3D, PostCard, ui (Card, Modal, biểu đồ SVG…)
  db/schema.ts         # toàn bộ bảng Drizzle (PostgreSQL)
  lib/
    exam.ts            # nhận diện câu hỏi, trộn mã đề, chấm điểm (thuần, có test)
    localAi.ts         # bộ máy AI ngoại tuyến (bộ tính biểu thức an toàn, giải toán, tóm tắt…)
    ai.ts / aiTasks.ts # tích hợp LLM cấu hình được + dự phòng ngoại tuyến
    web.ts             # phân tích truy vấn, nguồn tìm kiếm, tải URL an toàn (SSRF + robots.txt)
    scenes3d.ts        # 14 cảnh Three.js
    auth.ts            # scrypt + phiên cookie HttpOnly lưu băm SHA-256 trong DB
```

**Bảo mật:** mật khẩu băm scrypt; phiên cookie HttpOnly/SameSite=Lax; giới hạn thử đăng nhập; mọi truy vấn kiểm tra quyền sở hữu theo `user_id`;
đáp án đề thi chỉ gửi về client sau khi nộp bài; kiểm tra quyền trong nhóm (owner/mod/member) và vai trò (student/teacher/admin);
bộ tính biểu thức tự viết (không dùng `eval`); tải URL chặn IP nội bộ và tôn trọng robots.txt; tệp tải lên giới hạn 15MB.

**Thời gian thực:** chat nhóm cập nhật bằng truy vấn ngắn (2,5 giây) để chạy được trên mọi môi trường hosting (serverless/PaaS). Có thể thay bằng
SSE/WebSocket khi triển khai trên máy chủ Node riêng.

## Chạy trên điện thoại Android

**Cách 1 – cùng mạng Wi-Fi (khi đang phát triển):**
1. Trên máy tính: `npm run dev -- -H 0.0.0.0` (hoặc `npm run build && npm start -- -H 0.0.0.0`).
2. Xem IP máy tính (`ipconfig` / `ifconfig`), ví dụ `192.168.1.10`.
3. Trên Android mở Chrome → `http://192.168.1.10:3000`. Mở tường lửa cổng 3000 nếu cần.

**Cách 2 – cài như ứng dụng (PWA):** mở website đã triển khai bằng Chrome → menu ⋮ → **Thêm vào Màn hình chính**. Ứng dụng có manifest, chạy toàn màn hình, giao diện responsive (thanh điều hướng dưới cùng trên điện thoại). Camera dùng cho OCR (`Công cụ → Nhận diện chữ`) và micro cho nhập giọng nói cần HTTPS khi dùng qua Internet.

**Cách 3 – chạy trực tiếp trên Android bằng Termux** (nâng cao): cài Termux, `pkg install nodejs postgresql git`, khởi tạo CSDL rồi chạy như phần Cài đặt.

## Triển khai & chia sẻ liên kết cho bạn bè

1. Tạo CSDL PostgreSQL miễn phí (Neon, Supabase, Railway…) và lấy `DATABASE_URL`.
2. Đẩy mã nguồn lên GitHub.
3. Triển khai trên **Railway / Render / Fly.io / VPS** (Node 20): build `npm run build`, start `npm start`, đặt biến môi trường
   `DATABASE_URL`, `AI_API_KEY` (tuỳ chọn), `COOKIE_SECURE=true` (khi dùng HTTPS).
4. Chạy `npx drizzle-kit push` một lần để tạo bảng.
5. Gửi đường link `https://ten-mien-cua-ban` cho bạn bè; trong ứng dụng có nút **Mời bạn bè** (thanh bên) và **mã mời nhóm** để chia sẻ qua Zalo/Messenger.

Kiểm tra sức khỏe: `GET /api/health`.
