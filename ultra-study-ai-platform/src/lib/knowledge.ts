export type KB = { id: string; subject: string; grade: number; title: string; keys: string[]; content: string };

export const KNOWLEDGE: KB[] = [
  {
    id: "toan-bac2", subject: "toan", grade: 10, title: "Hàm số bậc hai & Parabol",
    keys: ["hàm số bậc hai", "parabol", "đỉnh parabol", "y=ax2", "trục đối xứng"],
    content: `## Hàm số bậc hai y = ax² + bx + c (a ≠ 0)
- **Đồ thị** là một parabol, trục đối xứng **x = −b/(2a)**.
- **Đỉnh** I(−b/2a ; −Δ/4a) với Δ = b² − 4ac.
- a > 0: parabol quay lên, hàm số có giá trị nhỏ nhất tại đỉnh; a < 0: quay xuống, có giá trị lớn nhất tại đỉnh.
- Giao Oy tại (0 ; c); giao Ox khi Δ ≥ 0.
**Ví dụ:** y = x² − 4x + 3 có đỉnh I(2 ; −1), cắt Ox tại x = 1 và x = 3.`,
  },
  {
    id: "toan-pt2", subject: "toan", grade: 10, title: "Phương trình bậc hai & định lý Viète",
    keys: ["phương trình bậc hai", "delta", "viète", "viet", "nghiệm", "biệt thức"],
    content: `## Phương trình ax² + bx + c = 0
1. Tính **Δ = b² − 4ac**.
2. Δ > 0: hai nghiệm phân biệt x = (−b ± √Δ)/(2a).
3. Δ = 0: nghiệm kép x = −b/(2a).
4. Δ < 0: vô nghiệm thực.
**Viète:** x₁ + x₂ = −b/a ; x₁·x₂ = c/a.
**Mẹo:** nếu a + b + c = 0 thì x = 1 là nghiệm, nghiệm còn lại là c/a.`,
  },
  {
    id: "toan-luonggiac", subject: "toan", grade: 11, title: "Công thức lượng giác",
    keys: ["lượng giác", "sin", "cos", "tan", "công thức cộng", "nhân đôi", "sin2+cos2"],
    content: `## Công thức lượng giác cơ bản
- sin²x + cos²x = 1 ; tan x = sin x / cos x ; 1 + tan²x = 1/cos²x.
- **Cộng:** sin(a ± b) = sin a cos b ± cos a sin b ; cos(a ± b) = cos a cos b ∓ sin a sin b.
- **Nhân đôi:** sin 2a = 2 sin a cos a ; cos 2a = cos²a − sin²a = 2cos²a − 1 = 1 − 2sin²a.
- **Phương trình cơ bản:** sin x = sin α ⇔ x = α + k2π hoặc x = π − α + k2π ; cos x = cos α ⇔ x = ±α + k2π.`,
  },
  {
    id: "toan-capso", subject: "toan", grade: 11, title: "Cấp số cộng & cấp số nhân",
    keys: ["cấp số cộng", "cấp số nhân", "công sai", "công bội", "dãy số"],
    content: `## Cấp số cộng (CSC)
- uₙ = u₁ + (n − 1)d ; Sₙ = n(u₁ + uₙ)/2 = n[2u₁ + (n − 1)d]/2.
## Cấp số nhân (CSN)
- uₙ = u₁·qⁿ⁻¹ ; Sₙ = u₁(1 − qⁿ)/(1 − q) (q ≠ 1).
- Tổng vô hạn khi |q| < 1: S = u₁/(1 − q).
**Ví dụ:** CSC có u₁ = 2, d = 3 thì u₁₀ = 2 + 9·3 = 29.`,
  },
  {
    id: "toan-hinhchop", subject: "toan", grade: 11, title: "Hình chóp & quan hệ vuông góc",
    keys: ["hình chóp", "thể tích hình chóp", "vuông góc", "góc giữa", "khoảng cách", "hình học không gian"],
    content: `## Hình chóp
- **Thể tích:** V = (1/3)·S_đáy·h.
- Hình chóp đều: đáy là đa giác đều, chân đường cao trùng tâm đáy.
## Quan hệ vuông góc
- d ⊥ (P) nếu d vuông góc với hai đường thẳng cắt nhau nằm trong (P).
- **Góc giữa đường thẳng và mặt phẳng:** góc giữa đường thẳng và hình chiếu của nó lên mặt phẳng.
- **Khoảng cách từ điểm đến mặt phẳng:** độ dài đoạn vuông góc hạ từ điểm xuống mặt phẳng.
**Ví dụ:** S.ABCD đáy hình vuông cạnh a, SA ⊥ đáy, SA = a ⇒ V = a³/3.`,
  },
  {
    id: "toan-xacsuat", subject: "toan", grade: 11, title: "Tổ hợp & Xác suất",
    keys: ["tổ hợp", "chỉnh hợp", "hoán vị", "xác suất", "biến cố"],
    content: `## Đếm
- Hoán vị: Pₙ = n!.
- Chỉnh hợp: Aₙᵏ = n!/(n − k)!.
- Tổ hợp: Cₙᵏ = n!/(k!(n − k)!).
## Xác suất
- P(A) = n(A)/n(Ω) ; P(Ā) = 1 − P(A).
- Hai biến cố xung khắc: P(A ∪ B) = P(A) + P(B). Độc lập: P(AB) = P(A)P(B).
**Ví dụ:** chọn 3 bạn từ 10 bạn: C₁₀³ = 120 cách.`,
  },
  {
    id: "toan-langtru", subject: "toan", grade: 11, title: "Hình lăng trụ",
    keys: ["lăng trụ", "thể tích lăng trụ", "hình hộp", "diện tích xung quanh"],
    content: `## Hình lăng trụ
- **Thể tích:** V = S_đáy · h.
- Lăng trụ đứng: cạnh bên vuông góc đáy, h = độ dài cạnh bên.
- Diện tích xung quanh lăng trụ đứng: S_xq = chu vi đáy × chiều cao.
- Hình hộp chữ nhật a, b, c: V = abc ; đường chéo d = √(a² + b² + c²).`,
  },
  {
    id: "toan-daoham", subject: "toan", grade: 11, title: "Đạo hàm & ứng dụng",
    keys: ["đạo hàm", "quy tắc đạo hàm", "tiếp tuyến", "đồng biến", "nghịch biến", "cực trị", "khảo sát hàm số"],
    content: `## Bảng đạo hàm
- (C)' = 0 ; (xⁿ)' = n·xⁿ⁻¹ ; (√x)' = 1/(2√x).
- (sin x)' = cos x ; (cos x)' = −sin x ; (eˣ)' = eˣ ; (ln x)' = 1/x.
- (u·v)' = u'v + uv' ; (u/v)' = (u'v − uv')/v².
## Ứng dụng
- f'(x) > 0 trên khoảng ⇒ hàm đồng biến ; f'(x) < 0 ⇒ nghịch biến.
- Cực trị: f' đổi dấu tại x₀.
- **Tiếp tuyến** tại x₀: y = f'(x₀)(x − x₀) + f(x₀).`,
  },
  {
    id: "toan-tichphan", subject: "toan", grade: 12, title: "Nguyên hàm & Tích phân",
    keys: ["nguyên hàm", "tích phân", "diện tích hình phẳng", "∫"],
    content: `## Nguyên hàm cơ bản
- ∫xⁿ dx = xⁿ⁺¹/(n + 1) + C (n ≠ −1) ; ∫1/x dx = ln|x| + C.
- ∫eˣ dx = eˣ + C ; ∫sin x dx = −cos x + C ; ∫cos x dx = sin x + C.
## Tích phân
- ∫ₐᵇ f(x)dx = F(b) − F(a).
- Diện tích hình phẳng giới hạn bởi y = f(x), y = g(x), x = a, x = b: S = ∫ₐᵇ |f(x) − g(x)| dx.
- Thể tích khối tròn xoay quanh Ox: V = π∫ₐᵇ [f(x)]² dx.
- Đổi biến: đặt t = u(x); từng phần: ∫u dv = uv − ∫v du.`,
  },
  {
    id: "toan-oxyz", subject: "toan", grade: 12, title: "Hình học tọa độ Oxyz",
    keys: ["oxyz", "vectơ", "vecto", "mặt phẳng", "mặt cầu", "đường thẳng trong không gian", "tích có hướng"],
    content: `## Vectơ trong Oxyz
- a·b = x₁x₂ + y₁y₂ + z₁z₂ ; |a| = √(x² + y² + z²).
- Tích có hướng [a, b] = (y₁z₂ − z₁y₂ ; z₁x₂ − x₁z₂ ; x₁y₂ − y₁x₂).
- Khoảng cách hai điểm AB = √((xB − xA)² + (yB − yA)² + (zB − zA)²).
## Mặt phẳng, mặt cầu
- Mặt phẳng: Ax + By + Cz + D = 0, vectơ pháp tuyến n = (A ; B ; C).
- Khoảng cách M đến (P): |Ax₀ + By₀ + Cz₀ + D|/√(A² + B² + C²).
- Mặt cầu tâm I(a;b;c), bán kính R: (x−a)² + (y−b)² + (z−c)² = R².`,
  },
  {
    id: "toan-mulogarit", subject: "toan", grade: 12, title: "Hàm số mũ & Logarit",
    keys: ["logarit", "hàm mũ", "log", "ln", "phương trình mũ"],
    content: `## Logarit
- log_a(xy) = log_a x + log_a y ; log_a(x/y) = log_a x − log_a y ; log_a(xᵅ) = α·log_a x.
- Đổi cơ số: log_a b = ln b / ln a.
- a^(log_a b) = b.
## Phương trình
- aᶠ⁽ˣ⁾ = aᵍ⁽ˣ⁾ ⇔ f(x) = g(x) (a > 0, a ≠ 1).
- log_a f(x) = b ⇔ f(x) = aᵇ (điều kiện f(x) > 0).`,
  },
  {
    id: "toan-sophuc", subject: "toan", grade: 12, title: "Số phức",
    keys: ["số phức", "mô đun", "liên hợp", "i2"],
    content: `## Số phức z = a + bi (i² = −1)
- Mô-đun |z| = √(a² + b²) ; số phức liên hợp z̄ = a − bi.
- z·z̄ = |z|² ; |z₁z₂| = |z₁||z₂|.
- Chia: z₁/z₂ = z₁·z̄₂ / |z₂|².
- Điểm biểu diễn z trên mặt phẳng phức là M(a ; b).`,
  },
  {
    id: "ly-daodong", subject: "ly", grade: 12, title: "Dao động điều hòa",
    keys: ["dao động điều hòa", "con lắc lò xo", "con lắc đơn", "chu kỳ", "tần số", "biên độ", "pha ban đầu"],
    content: `## Phương trình dao động
- x = A·cos(ωt + φ) ; v = −ωA·sin(ωt + φ) ; a = −ω²x.
- ω = 2π/T = 2πf ; v_max = ωA ; a_max = ω²A.
- Hệ thức độc lập: A² = x² + v²/ω².
## Con lắc
- Lò xo: T = 2π√(m/k) ; Cơ năng W = ½kA² = ½mω²A².
- Đơn: T = 2π√(ℓ/g).
**Ví dụ:** m = 0,1 kg, k = 40 N/m ⇒ T = 2π√(0,1/40) ≈ 0,314 s.`,
  },
  {
    id: "ly-song", subject: "ly", grade: 12, title: "Sóng cơ & sóng dừng",
    keys: ["sóng cơ", "bước sóng", "sóng dừng", "giao thoa", "vận tốc truyền sóng"],
    content: `## Sóng cơ
- Bước sóng λ = v·T = v/f.
- Phương trình sóng tại M cách nguồn d: u = A·cos(ωt − 2πd/λ).
## Giao thoa
- Cực đại: d₂ − d₁ = kλ ; cực tiểu: d₂ − d₁ = (k + ½)λ (hai nguồn cùng pha).
## Sóng dừng
- Hai đầu cố định: ℓ = k·λ/2 ; một đầu cố định, một đầu tự do: ℓ = (2k + 1)λ/4.`,
  },
  {
    id: "ly-xoaychieu", subject: "ly", grade: 12, title: "Dòng điện xoay chiều",
    keys: ["xoay chiều", "mạch rlc", "cảm kháng", "dung kháng", "tổng trở", "công suất", "cộng hưởng"],
    content: `## Mạch RLC nối tiếp
- Z_L = ωL ; Z_C = 1/(ωC) ; Z = √(R² + (Z_L − Z_C)²).
- I = U/Z ; tan φ = (Z_L − Z_C)/R.
- Công suất P = UI·cos φ = I²R ; hệ số công suất cos φ = R/Z.
- **Cộng hưởng** khi Z_L = Z_C: Z = R nhỏ nhất, I lớn nhất, ω² = 1/(LC).`,
  },
  {
    id: "ly-newton", subject: "ly", grade: 10, title: "Ba định luật Newton",
    keys: ["newton", "lực", "gia tốc", "quán tính", "động lực học", "f=ma"],
    content: `## Ba định luật Newton
1. **Quán tính:** vật không chịu lực hoặc tổng lực bằng 0 thì giữ nguyên trạng thái đứng yên/chuyển động thẳng đều.
2. **F = m·a:** gia tốc cùng hướng với hợp lực, tỉ lệ thuận với lực, tỉ lệ nghịch với khối lượng.
3. **Tác dụng – phản lực:** F₁₂ = −F₂₁ (hai lực cùng độ lớn, ngược chiều, đặt lên hai vật khác nhau).
Trọng lực P = mg ; lực ma sát trượt F = μN.`,
  },
  {
    id: "ly-dientruong", subject: "ly", grade: 11, title: "Điện trường & định luật Coulomb",
    keys: ["coulomb", "điện trường", "điện tích", "tụ điện", "điện thế", "cường độ điện trường"],
    content: `## Điện tích
- Định luật Coulomb: F = k|q₁q₂|/(εr²), k = 9·10⁹ N·m²/C².
- Cường độ điện trường: E = F/q ; điện trường của điện tích điểm E = k|Q|/(εr²).
- Điện trường đều: U = E·d.
- Tụ điện: C = Q/U ; năng lượng W = ½CU².`,
  },
  {
    id: "hoa-nguyentu", subject: "hoa", grade: 10, title: "Cấu tạo nguyên tử",
    keys: ["nguyên tử", "proton", "electron", "neutron", "cấu hình electron", "đồng vị", "số hiệu"],
    content: `## Nguyên tử
- Gồm hạt nhân (proton p⁺, neutron n⁰) và vỏ electron e⁻.
- Số hiệu nguyên tử Z = số p = số e ; số khối A = Z + N.
- **Cấu hình electron:** điền theo thứ tự 1s 2s 2p 3s 3p 4s 3d 4p…
  Ví dụ: Na (Z=11): 1s² 2s² 2p⁶ 3s¹ ; Cl (Z=17): 1s² 2s² 2p⁶ 3s² 3p⁵.
- Đồng vị: cùng Z, khác N.`,
  },
  {
    id: "hoa-bangtuanhoan", subject: "hoa", grade: 10, title: "Bảng tuần hoàn & liên kết hóa học",
    keys: ["bảng tuần hoàn", "chu kỳ", "nhóm", "độ âm điện", "liên kết ion", "liên kết cộng hóa trị"],
    content: `## Quy luật
- Trong một chu kỳ (trái → phải): bán kính nguyên tử giảm, độ âm điện tăng, tính kim loại giảm.
- Trong một nhóm A (trên → dưới): bán kính tăng, độ âm điện giảm, tính kim loại tăng.
## Liên kết
- **Ion:** kim loại điển hình + phi kim điển hình (Δχ ≥ 1,7), ví dụ NaCl.
- **Cộng hóa trị:** dùng chung cặp electron (Δχ < 1,7), ví dụ H₂O, CO₂.`,
  },
  {
    id: "hoa-mol", subject: "hoa", grade: 10, title: "Mol & nồng độ dung dịch",
    keys: ["mol", "nồng độ", "khối lượng mol", "thể tích khí", "cm", "c%"],
    content: `## Công thức cần nhớ
- n = m/M ; V(khí, đktc) = 22,4·n (lít) ; V(khí, 25°C, 1 bar) = 24,79·n.
- C_M = n/V (mol/L) ; C% = m_ct/m_dd × 100%.
- C_M = 10·D·C%/M.
**Ví dụ:** hòa 5,85 g NaCl vào nước được 500 mL dung dịch ⇒ n = 0,1 mol, C_M = 0,2M.`,
  },
  {
    id: "hoa-ph", subject: "hoa", grade: 11, title: "pH & sự điện li",
    keys: ["ph", "điện li", "axit", "bazơ", "dung dịch", "[h+]", "chất điện li"],
    content: `## pH
- pH = −log[H⁺] ; pOH = −log[OH⁻] ; pH + pOH = 14 (25°C).
- pH < 7: axit ; pH = 7: trung tính ; pH > 7: bazơ.
- Axit mạnh HA: [H⁺] = C_M. Bazơ mạnh: [OH⁻] = C_M × số nhóm OH.
**Ví dụ:** HCl 0,01M ⇒ pH = 2.`,
  },
  {
    id: "hoa-este", subject: "hoa", grade: 12, title: "Este – Lipit",
    keys: ["este", "lipit", "xà phòng hóa", "chất béo", "phản ứng este hóa"],
    content: `## Este RCOOR'
- Phản ứng este hóa (thuận nghịch): RCOOH + R'OH ⇌ RCOOR' + H₂O (H₂SO₄ đặc, t°).
- Thủy phân trong NaOH (xà phòng hóa, một chiều): RCOOR' + NaOH → RCOONa + R'OH.
- Chất béo = trieste của glixerol với axit béo; xà phòng hóa tạo glixerol + muối của axit béo (xà phòng).
- Đốt cháy este no, đơn chức, mạch hở: n(CO₂) = n(H₂O).`,
  },
  {
    id: "hoa-oxihoakhu", subject: "hoa", grade: 10, title: "Phản ứng oxi hóa – khử & cân bằng",
    keys: ["oxi hóa khử", "cân bằng phương trình", "số oxi hóa", "chất khử", "chất oxi hóa", "electron"],
    content: `## Cân bằng bằng phương pháp thăng bằng electron
1. Xác định số oxi hóa, tìm nguyên tố thay đổi.
2. Viết quá trình oxi hóa (nhường e) và khử (nhận e).
3. Nhân hệ số để **tổng e nhường = tổng e nhận**.
4. Đặt hệ số vào phương trình, kiểm tra cân bằng nguyên tử.
**Nhớ:** chất khử → nhường e → số oxi hóa tăng; chất oxi hóa → nhận e → số oxi hóa giảm.`,
  },
  {
    id: "sinh-adn", subject: "sinh", grade: 12, title: "ADN – Nhân đôi, phiên mã, dịch mã",
    keys: ["adn", "nhân đôi adn", "phiên mã", "dịch mã", "gen", "codon", "arn", "đột biến gen"],
    content: `## Cơ chế di truyền cấp phân tử
- **Nhân đôi ADN:** theo nguyên tắc bổ sung (A–T, G–X) và bán bảo tồn; enzim ADN-polimeraza tổng hợp mạch mới theo chiều 5' → 3'.
- **Phiên mã:** ADN → mARN (A–U, T–A, G–X), enzim ARN-polimeraza.
- **Dịch mã:** mARN → chuỗi polipeptit tại ribôxôm, mỗi bộ ba (codon) mã hóa một axit amin; AUG mở đầu, UAA/UAG/UGA kết thúc.
- Công thức: N = 2A + 2G ; liên kết hiđrô H = 2A + 3G ; chiều dài L = (N/2)·3,4 Å.`,
  },
  {
    id: "sinh-menden", subject: "sinh", grade: 12, title: "Quy luật di truyền Menđen",
    keys: ["menđen", "mendel", "phân li", "phân li độc lập", "lai một cặp", "lai hai cặp", "kiểu gen", "kiểu hình"],
    content: `## Quy luật Menđen
- **Phân li:** lai một cặp tính trạng, F₂ phân li kiểu hình 3 : 1, kiểu gen 1 : 2 : 1.
- **Phân li độc lập:** lai hai cặp tính trạng (các gen nằm trên các NST khác nhau), F₂ phân li 9 : 3 : 3 : 1.
- Phép lai phân tích: lai với cá thể đồng hợp lặn để xác định kiểu gen.
- Số loại giao tử của kiểu gen có n cặp dị hợp: 2ⁿ.`,
  },
  {
    id: "sinh-quanghop", subject: "sinh", grade: 11, title: "Quang hợp & hô hấp",
    keys: ["quang hợp", "hô hấp", "pha sáng", "chu trình calvin", "atp", "glucôzơ", "hô hấp tế bào"],
    content: `## Quang hợp
- 6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O (có ánh sáng, diệp lục).
- **Pha sáng** (màng tilacôit): quang phân li nước, tạo ATP, NADPH, O₂.
- **Pha tối – chu trình Calvin** (chất nền lục lạp): cố định CO₂ tạo đường.
## Hô hấp tế bào
- C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + năng lượng (≈ 38 ATP).
- Giai đoạn: đường phân (tế bào chất) → chu trình Krebs (chất nền ti thể) → chuỗi truyền electron (màng trong ti thể).`,
  },
  {
    id: "sinh-tebao", subject: "sinh", grade: 10, title: "Cấu trúc tế bào",
    keys: ["tế bào", "nhân", "ti thể", "lục lạp", "ribôxôm", "màng sinh chất", "tế bào nhân thực"],
    content: `## Tế bào nhân thực
- **Nhân:** chứa ADN, điều khiển hoạt động tế bào.
- **Ti thể:** "nhà máy năng lượng", hô hấp tạo ATP.
- **Lục lạp:** quang hợp (chỉ có ở thực vật).
- **Ribôxôm:** tổng hợp prôtêin. **Lưới nội chất, bộ máy Gôngi:** vận chuyển, đóng gói, biến đổi sản phẩm.
- **Màng sinh chất:** bán thấm, vận chuyển thụ động (khuếch tán, thẩm thấu) và chủ động (tiêu tốn ATP).`,
  },
  {
    id: "sinh-phanbao", subject: "sinh", grade: 10, title: "Nguyên phân & giảm phân",
    keys: ["nguyên phân", "giảm phân", "nhiễm sắc thể", "chu kỳ tế bào", "kì giữa"],
    content: `## Nguyên phân
- 1 tế bào mẹ (2n) → 2 tế bào con (2n); gồm 4 kì: đầu, giữa, sau, cuối.
- Sau k lần nguyên phân: 2ᵏ tế bào con.
## Giảm phân
- 1 tế bào 2n → 4 tế bào n; gồm hai lần phân bào liên tiếp, nhiễm sắc thể nhân đôi một lần.
- Kì giữa I: các cặp NST kép tương đồng xếp 2 hàng; kì giữa II: NST kép xếp 1 hàng.
- Trao đổi chéo và phân li độc lập tạo biến dị tổ hợp.`,
  },
  {
    id: "van-nlxh", subject: "van", grade: 12, title: "Cấu trúc bài nghị luận xã hội (200 chữ)",
    keys: ["nghị luận xã hội", "nlxh", "đoạn văn", "tư tưởng đạo lí", "hiện tượng đời sống", "nghị luận"],
    content: `## Đoạn văn nghị luận xã hội
1. **Mở đoạn:** nêu vấn đề nghị luận (câu chủ đề) – trích dẫn nếu cần.
2. **Giải thích:** từ khóa, nghĩa đen/nghĩa bóng.
3. **Bàn luận:** vì sao đúng? biểu hiện? dẫn chứng thực tế; phản đề (mặt trái).
4. **Bài học nhận thức & hành động** cho bản thân.
5. **Kết đoạn:** khẳng định lại vấn đề.
**Lưu ý:** lập luận chặt, dẫn chứng đa dạng và cập nhật, diễn đạt trong sáng.`,
  },
  {
    id: "van-nlvh", subject: "van", grade: 12, title: "Phân tích tác phẩm văn học",
    keys: ["nghị luận văn học", "phân tích", "nhân vật", "thơ", "truyện ngắn", "nghệ thuật", "nội dung"],
    content: `## Dàn ý phân tích
- **Mở bài:** tác giả, tác phẩm, vấn đề cần nghị luận.
- **Thân bài:** (1) hoàn cảnh sáng tác, vị trí; (2) phân tích nội dung theo luận điểm có dẫn chứng; (3) phân tích đặc sắc nghệ thuật (hình ảnh, ngôn ngữ, giọng điệu, kết cấu).
- **Kết bài:** giá trị tư tưởng – nhân văn, ý nghĩa với hiện tại.
**Mẹo:** mỗi luận điểm theo mô hình *câu chủ đề → dẫn chứng → phân tích → liên hệ*.`,
  },
  {
    id: "anh-dieukien", subject: "anh", grade: 11, title: "Câu điều kiện (Conditionals)",
    keys: ["câu điều kiện", "conditional", "if", "type 1", "type 2", "type 3", "if clause"],
    content: `## Conditionals
- **Type 0:** If + S + V(s/es), S + V(s/es) – sự thật hiển nhiên.
- **Type 1:** If + S + V(s/es), S + will + V – có thể xảy ra ở tương lai.
- **Type 2:** If + S + V-ed/were, S + would + V – không có thật ở hiện tại.
- **Type 3:** If + S + had + V3, S + would have + V3 – không có thật ở quá khứ.
- Đảo ngữ: Should/Were/Had + S… (VD: *Had I known, I would have called.*)`,
  },
  {
    id: "anh-cacthi", subject: "anh", grade: 10, title: "Các thì cơ bản trong tiếng Anh",
    keys: ["thì", "tense", "present perfect", "hiện tại hoàn thành", "quá khứ", "tương lai", "past simple"],
    content: `## Tenses
- Present simple: thói quen, sự thật (S + V(s/es)).
- Present continuous: đang xảy ra (S + am/is/are + V-ing).
- Present perfect: have/has + V3 – liên quan hiện tại; dấu hiệu *already, yet, since, for, ever*.
- Past simple: hành động đã chấm dứt (V-ed) – *yesterday, ago, last…*
- Past perfect: had + V3 – hành động xảy ra trước một hành động khác trong quá khứ.
- Future simple: will + V.`,
  },
  {
    id: "anh-bidong", subject: "anh", grade: 12, title: "Câu bị động & mệnh đề quan hệ",
    keys: ["bị động", "passive", "mệnh đề quan hệ", "relative clause", "who", "which", "whose"],
    content: `## Passive voice
- S + be + V3 (+ by O). Be chia theo thì: *is written, was written, has been written, will be written*.
- Động từ tường thuật bị động: *It is said that…* / *S is said to V*.
## Relative clauses
- **who** (người), **which** (vật), **that** (cả hai, mệnh đề xác định), **whose** (sở hữu), **where/when/why**.
- Mệnh đề không xác định đặt giữa dấu phẩy, không dùng *that*.`,
  },
  {
    id: "ly-khi", subject: "ly", grade: 10, title: "Chất khí lí tưởng",
    keys: ["chất khí", "khí lí tưởng", "boyle", "charles", "đẳng nhiệt", "đẳng tích", "đẳng áp", "pv"],
    content: `## Định luật chất khí
- **Đẳng nhiệt (Boyle–Mariotte):** pV = hằng số.
- **Đẳng tích (Charles):** p/T = hằng số.
- **Đẳng áp (Gay-Lussac):** V/T = hằng số.
- **Phương trình trạng thái:** pV/T = hằng số ; pV = nRT.
Nhiệt độ T tính theo Kelvin: T = t(°C) + 273.`,
  },
];

export type CourseTemplate = { id: string; title: string; subject: string; grade: number; tagline: string; kb: string[] };

export const COURSE_TEMPLATES: CourseTemplate[] = [
  { id: "toan10", title: "Toán 10", subject: "toan", grade: 10, tagline: "Nền tảng đại số vững chắc", kb: ["toan-bac2", "toan-pt2", "toan-luonggiac"] },
  { id: "toan11", title: "Toán 11", subject: "toan", grade: 11, tagline: "Chinh phục điểm 10", kb: ["toan-luonggiac", "toan-capso", "toan-hinhchop", "toan-langtru", "toan-xacsuat", "toan-daoham"] },
  { id: "toan12", title: "Toán 12 – Luyện thi THPT", subject: "toan", grade: 12, tagline: "Tăng tốc về đích", kb: ["toan-daoham", "toan-mulogarit", "toan-tichphan", "toan-oxyz", "toan-sophuc"] },
  { id: "ly10", title: "Vật Lý 10", subject: "ly", grade: 10, tagline: "Hiểu lực và chuyển động", kb: ["ly-newton", "ly-khi"] },
  { id: "ly12", title: "Vật Lý 12", subject: "ly", grade: 12, tagline: "Tư duy đỉnh cao", kb: ["ly-daodong", "ly-song", "ly-xoaychieu", "ly-dientruong"] },
  { id: "hoa10", title: "Hóa học 10", subject: "hoa", grade: 10, tagline: "Nắm vững kiến thức", kb: ["hoa-nguyentu", "hoa-bangtuanhoan", "hoa-mol", "hoa-oxihoakhu"] },
  { id: "hoa12", title: "Hóa học 11–12", subject: "hoa", grade: 12, tagline: "Từ điện li đến hữu cơ", kb: ["hoa-ph", "hoa-este"] },
  { id: "sinh10", title: "Sinh học 10", subject: "sinh", grade: 10, tagline: "Khám phá thế giới tế bào", kb: ["sinh-tebao", "sinh-phanbao"] },
  { id: "sinh12", title: "Sinh học 12", subject: "sinh", grade: 12, tagline: "Hiểu sâu – Nhớ lâu", kb: ["sinh-adn", "sinh-menden", "sinh-quanghop"] },
  { id: "van12", title: "Ngữ văn 12", subject: "van", grade: 12, tagline: "Cảm nhận & phân tích", kb: ["van-nlxh", "van-nlvh"] },
  { id: "anh11", title: "Tiếng Anh 10–12", subject: "anh", grade: 11, tagline: "Ngữ pháp trọng tâm", kb: ["anh-cacthi", "anh-dieukien", "anh-bidong"] },
];

export function findKB(id: string): KB | undefined {
  return KNOWLEDGE.find((k) => k.id === id);
}
