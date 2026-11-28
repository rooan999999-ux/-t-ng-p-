import * as THREE from "three";

export type P = Record<string, number>;
export type ParamDef = { key: string; label: string; min: number; max: number; step: number; value: number; options?: string[] };
export type Built = { group: THREE.Group; info: string; update?: (t: number) => void };
export type SceneDef = { id: string; cat: "toan" | "ly" | "hoa" | "sinh"; name: string; icon: string; desc: string; params: ParamDef[]; build: (p: P) => Built };

/* ───────── Helpers ───────── */
const std = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.15, ...opts });

function ball(r: number, color: number, info?: string, opts: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), std(color, opts));
  if (info) m.userData.info = info;
  return m;
}

function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), std(color));
  setCyl(m, a, b);
  return m;
}
function setCyl(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, Math.max(len, 1e-4), 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
}

export function label(text: string, color = "#ffffff", scale = 0.6): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.font = "bold 40px Segoe UI, Arial";
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,.8)";
  g.shadowBlur = 6;
  g.fillText(text, 64, 32);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  s.scale.set(scale * 2, scale, 1);
  return s;
}

function lineOf(pts: THREE.Vector3[], color: number, dashed = false): THREE.Line {
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.08 }) : new THREE.LineBasicMaterial({ color });
  const l = new THREE.Line(g, m);
  if (dashed) l.computeLineDistances();
  return l;
}

const fx = (n: number, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toString();

/* math (x,y,z) → three (x, z, -y) để trục z hướng lên */
const M = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

function axes(len = 3.5): THREE.Group {
  const g = new THREE.Group();
  const defs: [THREE.Vector3, number, string][] = [
    [M(1, 0, 0), 0xff5555, "x"],
    [M(0, 1, 0), 0x55ff77, "y"],
    [M(0, 0, 1), 0x5599ff, "z"],
  ];
  for (const [d, c, t] of defs) {
    g.add(new THREE.ArrowHelper(d, new THREE.Vector3(), len, c, 0.2, 0.1));
    const l = label(t, "#" + c.toString(16).padStart(6, "0"), 0.45);
    l.position.copy(d.clone().multiplyScalar(len + 0.3));
    g.add(l);
  }
  const grid = new THREE.GridHelper(8, 16, 0x4455aa, 0x223066);
  g.add(grid);
  return g;
}

/* ───────── TOÁN ───────── */
const pyramid: SceneDef = {
  id: "pyramid", cat: "toan", name: "Hình chóp tứ giác đều", icon: "🔺",
  desc: "Hình chóp S.ABCD có đáy là hình vuông cạnh a, đường cao SO = h với O là tâm đáy.\n\n**Công thức:** V = (1/3)·a²·h ; S_xq = 2a·√(h² + a²/4) ; S_tp = a² + S_xq.\n\nKéo chuột để xoay, cuộn để phóng to/thu nhỏ.",
  params: [{ key: "a", label: "Cạnh đáy a", min: 1, max: 4, step: 0.1, value: 2.4 }, { key: "h", label: "Chiều cao h", min: 0.5, max: 4, step: 0.1, value: 2.4 }],
  build: (p) => {
    const a = p.a / 2, h = p.h;
    const V = [new THREE.Vector3(-a, 0, -a), new THREE.Vector3(a, 0, -a), new THREE.Vector3(a, 0, a), new THREE.Vector3(-a, 0, a), new THREE.Vector3(0, h, 0)];
    const idx = [0, 2, 1, 0, 3, 2, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4];
    const geo = new THREE.BufferGeometry().setFromPoints(idx.map((i) => V[i]));
    geo.computeVertexNormals();
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(geo, std(0x4f8cff, { transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    g.add(mesh);
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff })));
    g.add(lineOf([new THREE.Vector3(0, 0, 0), V[4]], 0xffcc00, true));
    ["A", "B", "C", "D", "S"].forEach((t, i) => { const l = label(t, "#ffd166", 0.5); l.position.copy(V[i]).add(new THREE.Vector3(0, i === 4 ? 0.35 : -0.25, 0)); g.add(l); });
    const o = label("O", "#9be7ff", 0.4); o.position.set(0.25, -0.1, 0); g.add(o);
    const base = p.a * p.a, sxq = 2 * p.a * Math.sqrt(h * h + (p.a * p.a) / 4);
    return { group: g, info: `a = ${fx(p.a, 1)}, h = ${fx(h, 1)}\nV = ${fx((base * h) / 3)}\nS_xq = ${fx(sxq)}\nS_tp = ${fx(base + sxq)}`, update: (t) => { g.rotation.y = t * 0.25; } };
  },
};

const prism: SceneDef = {
  id: "prism", cat: "toan", name: "Hình lăng trụ đều", icon: "🔷",
  desc: "Lăng trụ đều có đáy là đa giác đều n cạnh, cạnh bên vuông góc với đáy.\n\n**V = S_đáy · h** ; S_đáy = (n/2)·R²·sin(2π/n) ; S_xq = chu vi đáy · h.",
  params: [{ key: "n", label: "Số cạnh đáy n", min: 3, max: 8, step: 1, value: 5 }, { key: "h", label: "Chiều cao h", min: 0.5, max: 4, step: 0.1, value: 2.2 }, { key: "r", label: "Bán kính ngoại tiếp R", min: 0.8, max: 2.5, step: 0.1, value: 1.5 }],
  build: (p) => {
    const geo = new THREE.CylinderGeometry(p.r, p.r, p.h, p.n);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, std(0x9b6dff, { transparent: true, opacity: 0.5 })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff })));
    const S = (p.n / 2) * p.r * p.r * Math.sin((2 * Math.PI) / p.n);
    const side = 2 * p.r * Math.sin(Math.PI / p.n);
    return { group: g, info: `n = ${p.n}, R = ${fx(p.r, 1)}, h = ${fx(p.h, 1)}\nCạnh đáy = ${fx(side)}\nS_đáy = ${fx(S)}\nV = ${fx(S * p.h)}\nS_xq = ${fx(p.n * side * p.h)}`, update: (t) => { g.rotation.y = t * 0.3; } };
  },
};

const vectors: SceneDef = {
  id: "vectors", cat: "toan", name: "Vectơ trong hệ tọa độ Oxyz", icon: "➡️",
  desc: "Cho hai vectơ **a** và **b**. Màn hình vẽ **a** (đỏ), **b** (xanh), **a + b** (vàng) và tích có hướng **[a, b]** (tím) vuông góc với cả hai.\n\n**a·b = x₁x₂ + y₁y₂ + z₁z₂** ; cos θ = a·b / (|a||b|) ; [a,b] = (y₁z₂ − z₁y₂ ; z₁x₂ − x₁z₂ ; x₁y₂ − y₁x₂).",
  params: [
    { key: "ax", label: "a.x", min: -3, max: 3, step: 1, value: 2 }, { key: "ay", label: "a.y", min: -3, max: 3, step: 1, value: 1 }, { key: "az", label: "a.z", min: -3, max: 3, step: 1, value: 0 },
    { key: "bx", label: "b.x", min: -3, max: 3, step: 1, value: 0 }, { key: "by", label: "b.y", min: -3, max: 3, step: 1, value: 2 }, { key: "bz", label: "b.z", min: -3, max: 3, step: 1, value: 1 },
  ],
  build: (p) => {
    const g = new THREE.Group();
    g.add(axes());
    const a: [number, number, number] = [p.ax, p.ay, p.az], b: [number, number, number] = [p.bx, p.by, p.bz];
    const s: [number, number, number] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const c: [number, number, number] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const add = (v: [number, number, number], col: number, t: string) => {
      const vec = M(...v);
      const len = vec.length();
      if (len < 1e-6) return;
      g.add(new THREE.ArrowHelper(vec.clone().normalize(), new THREE.Vector3(), len, col, Math.min(0.25, len / 3), 0.12));
      const l = label(t, "#" + col.toString(16).padStart(6, "0"), 0.4);
      l.position.copy(vec).multiplyScalar(1.08);
      g.add(l);
    };
    add(a, 0xff6666, "a"); add(b, 0x66aaff, "b"); add(s, 0xffd23f, "a+b"); add([c[0] / 2, c[1] / 2, c[2] / 2], 0xd46bff, "[a,b]/2");
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const la = Math.hypot(...a), lb = Math.hypot(...b);
    const ang = la && lb ? (Math.acos(Math.max(-1, Math.min(1, dot / (la * lb)))) * 180) / Math.PI : 0;
    return { group: g, info: `a = (${a.join("; ")}) , |a| = ${fx(la)}\nb = (${b.join("; ")}) , |b| = ${fx(lb)}\na + b = (${s.join("; ")})\na·b = ${dot}\nGóc (a, b) ≈ ${fx(ang, 1)}°\n[a, b] = (${c.join("; ")})\nDiện tích hình bình hành = |[a,b]| = ${fx(Math.hypot(...c))}` };
  },
};

const sphereCut: SceneDef = {
  id: "spherecut", cat: "toan", name: "Mặt cầu cắt mặt phẳng", icon: "🔮",
  desc: "Mặt cầu tâm O bán kính R cắt mặt phẳng (P) cách tâm một khoảng d theo đường tròn bán kính **r = √(R² − d²)** (khi |d| < R).\n\nThay đổi d để xem đường tròn thu nhỏ dần, tiếp xúc khi d = R.",
  params: [{ key: "R", label: "Bán kính R", min: 1, max: 3, step: 0.1, value: 2 }, { key: "d", label: "Khoảng cách d", min: -3, max: 3, step: 0.1, value: 0.8 }],
  build: (p) => {
    const g = new THREE.Group();
    g.add(axes(3.5));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(p.R, 40, 28), std(0x3b82f6, { transparent: true, opacity: 0.25 })));
    g.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(p.R, 16, 12)), new THREE.LineBasicMaterial({ color: 0x6aa6ff, transparent: true, opacity: 0.35 })));
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), std(0xf59e0b, { transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = p.d;
    g.add(plane);
    const ad = Math.abs(p.d);
    let info = `R = ${fx(p.R, 1)}, d = ${fx(p.d, 1)}\n`;
    if (ad < p.R) {
      const r = Math.sqrt(p.R * p.R - p.d * p.d);
      const pts = Array.from({ length: 65 }, (_, i) => new THREE.Vector3(r * Math.cos((i / 64) * 2 * Math.PI), p.d, r * Math.sin((i / 64) * 2 * Math.PI)));
      g.add(lineOf(pts, 0xffffff));
      info += `Giao tuyến là đường tròn bán kính r = ${fx(r)}\nChu vi = ${fx(2 * Math.PI * r)}, diện tích = ${fx(Math.PI * r * r)}`;
    } else if (Math.abs(ad - p.R) < 0.05) info += "Mặt phẳng tiếp xúc với mặt cầu (d = R).";
    else info += "Mặt phẳng không cắt mặt cầu (d > R).";
    info += `\nThể tích cầu V = ${fx((4 / 3) * Math.PI * p.R ** 3)} ; S = ${fx(4 * Math.PI * p.R ** 2)}`;
    return { group: g, info };
  },
};

/* ───────── LÝ ───────── */
const spring: SceneDef = {
  id: "spring", cat: "ly", name: "Dao động điều hòa – con lắc lò xo", icon: "🌀",
  desc: "Vật nặng gắn lò xo dao động quanh vị trí cân bằng: **x = A·cos(ωt + φ)**, ω = √(k/m) = 2π/T.\n\nv_max = ωA (tại VTCB) ; a_max = ω²A (tại biên) ; W = ½kA² không đổi.",
  params: [{ key: "A", label: "Biên độ A", min: 0.2, max: 1.2, step: 0.05, value: 0.8 }, { key: "T", label: "Chu kì T (s)", min: 0.8, max: 4, step: 0.1, value: 2 }],
  build: (p) => {
    const g = new THREE.Group();
    const L0 = 2.2;
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 1), std(0x64748b));
    ceil.position.y = 1.2;
    g.add(ceil);
    const mass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), std(0xef4444));
    mass.userData.info = "Vật nặng m: dao động điều hòa quanh vị trí cân bằng.";
    g.add(mass);
    const coilN = 60;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(coilN * 3), 3));
    const coil = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xcbd5e1 }));
    g.add(coil);
    g.add(lineOf([new THREE.Vector3(-1.6, 1.1 - L0, 0), new THREE.Vector3(1.6, 1.1 - L0, 0)], 0x22d3ee, true));
    const eq = label("VTCB", "#22d3ee", 0.4);
    eq.position.set(1.9, 1.1 - L0, 0);
    g.add(eq);
    // vết li độ theo thời gian
    const trailN = 120;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailN * 3), 3));
    const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffd23f }));
    g.add(trail);
    const hist: number[] = [];
    const omega = (2 * Math.PI) / p.T;
    const upd = (t: number) => {
      const x = p.A * Math.cos(omega * t);
      const yMass = 1.1 - L0 - x;
      mass.position.set(0, yMass - 0.35, 0);
      const arr = coil.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < coilN; i++) {
        const f = i / (coilN - 1);
        arr.setXYZ(i, i === 0 || i === coilN - 1 ? 0 : Math.sin(i * 1.4) * 0.28, 1.1 - f * (1.1 - yMass), 0);
      }
      arr.needsUpdate = true;
      hist.unshift(x);
      if (hist.length > trailN) hist.pop();
      const ta = trail.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < trailN; i++) ta.setXYZ(i, 1.4 + i * 0.03, 1.1 - L0 - (hist[i] ?? 0), 0);
      ta.needsUpdate = true;
    };
    upd(0);
    return { group: g, update: upd, info: `A = ${fx(p.A)} m, T = ${fx(p.T, 1)} s\nω = 2π/T = ${fx(omega)} rad/s\nf = ${fx(1 / p.T)} Hz\nv_max = ωA = ${fx(omega * p.A)} m/s\na_max = ω²A = ${fx(omega * omega * p.A)} m/s²\nĐường vàng: đồ thị x–t` };
  },
};

const wave: SceneDef = {
  id: "wave", cat: "ly", name: "Sóng cơ & giao thoa sóng", icon: "🌊",
  desc: "Sóng lan truyền trên mặt nước từ một hoặc hai nguồn kết hợp cùng pha.\n\n**λ = v·T = v/f** ; cực đại giao thoa: d₂ − d₁ = kλ ; cực tiểu: d₂ − d₁ = (k + ½)λ.\n\nQuan sát các đường cực đại (đỉnh cao) và cực tiểu (đứng yên) khi chọn 2 nguồn.",
  params: [{ key: "lam", label: "Bước sóng λ", min: 0.6, max: 3, step: 0.1, value: 1.4 }, { key: "A", label: "Biên độ", min: 0.1, max: 0.7, step: 0.05, value: 0.35 }, { key: "src", label: "Số nguồn", min: 1, max: 2, step: 1, value: 2 }],
  build: (p) => {
    const g = new THREE.Group();
    const N = 90;
    const geo = new THREE.PlaneGeometry(10, 10, N, N);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide, flatShading: false }));
    g.add(mesh);
    const k = (2 * Math.PI) / p.lam;
    const w = 2 * Math.PI * 0.5;
    const srcs = p.src >= 2 ? [[-1.5, 0], [1.5, 0]] : [[0, 0]];
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    const upd = (t: number) => {
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        let y = 0;
        for (const [sx, sz] of srcs) {
          const r = Math.hypot(x - sx, z - sz);
          y += (p.A * Math.sin(k * r - w * t)) / Math.sqrt(1 + r * 0.6);
        }
        pos.setY(i, y);
        const c = Math.max(0, Math.min(1, 0.5 + y / (p.A * 2.2)));
        col.setXYZ(i, 0.05 + 0.2 * c, 0.25 + 0.6 * c, 0.6 + 0.4 * c);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      geo.computeVertexNormals();
    };
    upd(0);
    srcs.forEach(([sx, sz], i) => { const s = ball(0.14, 0xffd23f, `Nguồn sóng S${i + 1}`); s.position.set(sx, 0.4, sz); g.add(s); });
    return { group: g, update: upd, info: `λ = ${fx(p.lam, 1)} m, f = 0,5 Hz\nv = λ·f = ${fx(p.lam * 0.5)} m/s\nSố nguồn: ${p.src}\n${p.src >= 2 ? "Hai nguồn cùng pha: các vân cực đại là họ hypebol có d₂ − d₁ = kλ" : "Một nguồn: sóng tròn lan truyền đều theo mọi hướng"}` };
  },
};

const efield: SceneDef = {
  id: "efield", cat: "ly", name: "Điện trường của hai điện tích", icon: "⚡",
  desc: "Cường độ điện trường tại một điểm: **E = k·|q|/r²** (hướng ra xa điện tích dương, hướng vào điện tích âm). Điện trường tổng là tổng vectơ.\n\nĐổi dấu q₁, q₂ để thấy lưỡng cực (trái dấu) hay hai điện tích cùng dấu đẩy nhau.",
  params: [{ key: "q1", label: "q₁", min: -3, max: 3, step: 1, value: 2 }, { key: "q2", label: "q₂", min: -3, max: 3, step: 1, value: -2 }],
  build: (p) => {
    const g = new THREE.Group();
    const ch: [number, number][] = [[-1.8, p.q1], [1.8, p.q2]];
    ch.forEach(([x, q], i) => { const b = ball(0.28, q > 0 ? 0xff4d4d : q < 0 ? 0x4d7dff : 0x999999, `Điện tích q${i + 1} = ${q} (đơn vị tương đối)`); b.position.set(x, 0, 0); g.add(b); const l = label(q > 0 ? `+${q}` : `${q}`, "#fff", 0.45); l.position.set(x, 0.6, 0); g.add(l); });
    for (let ix = -6; ix <= 6; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const pos = new THREE.Vector3(ix * 0.8, 0, iz * 0.8);
        const E = new THREE.Vector3();
        let tooClose = false;
        for (const [cx, q] of ch) {
          const d = new THREE.Vector3().subVectors(pos, new THREE.Vector3(cx, 0, 0));
          const r = d.length();
          if (r < 0.45) tooClose = true;
          E.addScaledVector(d.normalize(), q / (r * r));
        }
        if (tooClose || E.length() < 1e-4) continue;
        const m = E.length();
        const len = 0.25 + 0.5 * Math.tanh(m);
        const t = Math.min(1, m / 2);
        g.add(new THREE.ArrowHelper(E.clone().normalize(), pos, len, new THREE.Color().setHSL(0.65 - 0.65 * t, 1, 0.55).getHex(), 0.14, 0.09));
      }
    }
    const sign = p.q1 * p.q2;
    return { group: g, info: `q₁ = ${p.q1}, q₂ = ${p.q2}\n${sign < 0 ? "Hai điện tích trái dấu → hút nhau (lưỡng cực)" : sign > 0 ? "Hai điện tích cùng dấu → đẩy nhau" : "Có điện tích bằng 0"}\nMàu mũi tên: đỏ = E mạnh, xanh = E yếu` };
  },
};

const projectile: SceneDef = {
  id: "projectile", cat: "ly", name: "Chuyển động ném xiên", icon: "🎯",
  desc: "Vật ném với vận tốc v₀ hợp phương ngang góc α (bỏ qua sức cản, g = 10 m/s²).\n\n**x = v₀cosα·t ; y = v₀sinα·t − ½gt²**\n\nThời gian bay T = 2v₀sinα/g ; tầm cao H = v₀²sin²α/(2g) ; tầm xa L = v₀²sin2α/g (lớn nhất khi α = 45°).",
  params: [{ key: "v", label: "v₀ (m/s)", min: 5, max: 30, step: 1, value: 20 }, { key: "ang", label: "Góc ném α (°)", min: 10, max: 80, step: 1, value: 45 }],
  build: (p) => {
    const g = new THREE.Group();
    const a = (p.ang * Math.PI) / 180;
    const T = (2 * p.v * Math.sin(a)) / 10, H = (p.v * p.v * Math.sin(a) ** 2) / 20, L = (p.v * p.v * Math.sin(2 * a)) / 10;
    const sc = 0.18;
    const at = (t: number) => new THREE.Vector3(-3 + p.v * Math.cos(a) * t * sc, p.v * Math.sin(a) * t * sc - 5 * t * t * sc, 0);
    g.add(lineOf(Array.from({ length: 80 }, (_, i) => at((i / 79) * T)), 0xffd23f));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), std(0x1f3a2a));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(1.5, 0, 0);
    g.add(ground);
    const b = ball(0.18, 0xff5a5a, "Vật được ném");
    g.add(b);
    const upd = (t: number) => b.position.copy(at(t % (T + 0.6) > T ? T : t % (T + 0.6)));
    g.add(lineOf([new THREE.Vector3(-3, H * sc, 0), new THREE.Vector3(-3 + (L / 2) * sc, H * sc, 0)], 0x22d3ee, true));
    return { group: g, update: upd, info: `v₀ = ${p.v} m/s, α = ${p.ang}°\nThời gian bay T = ${fx(T)} s\nTầm cao H = ${fx(H)} m\nTầm xa L = ${fx(L)} m` };
  },
};

/* ───────── HÓA ───────── */
const SYM = ["H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar"];
const atom: SceneDef = {
  id: "atom", cat: "hoa", name: "Cấu tạo nguyên tử (mô hình Bohr)", icon: "⚛️",
  desc: "Nguyên tử gồm hạt nhân (proton **đỏ**, neutron **xám**) và các electron **xanh** chuyển động trên các lớp.\n\nSố electron tối đa mỗi lớp: K = 2, L = 8, M = 18 (với 18 nguyên tố đầu: 2 – 8 – 8). Z = số proton = số electron.\n\nBấm vào hạt nhân hoặc electron để xem mô tả.",
  params: [{ key: "Z", label: "Số hiệu Z", min: 1, max: 18, step: 1, value: 11 }],
  build: (p) => {
    const Z = Math.round(p.Z);
    const g = new THREE.Group();
    const nuc = new THREE.Group();
    const N = Math.round(Z * 1.05 + (Z > 1 ? 0 : 0));
    const total = Z + N;
    for (let i = 0; i < total; i++) {
      const s = ball(0.17, i % 2 === 0 && i / 2 < Z ? 0xff4d4d : 0x9ca3af, i % 2 === 0 && i / 2 < Z ? "Proton (p⁺): mang điện tích dương, số proton = Z." : "Neutron (n⁰): không mang điện, cùng proton tạo nên hạt nhân.");
      const phi = Math.acos(1 - (2 * (i + 0.5)) / total), th = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 0.12 * Math.cbrt(total) * 1.6;
      s.position.set(r * Math.sin(phi) * Math.cos(th), r * Math.sin(phi) * Math.sin(th), r * Math.cos(phi));
      nuc.add(s);
    }
    g.add(nuc);
    const shells = [2, 8, 8];
    let left = Z;
    const cfg: number[] = [];
    const els: { m: THREE.Mesh; r: number; sp: number; ph: number; tilt: number }[] = [];
    shells.forEach((cap, si) => {
      const n = Math.min(cap, left);
      left -= n;
      if (n <= 0) return;
      cfg.push(n);
      const R = 1.3 + si * 0.9;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 8, 100), std(0x6aa6ff, { transparent: true, opacity: 0.5 }));
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      for (let k = 0; k < n; k++) {
        const e = ball(0.1, 0x38bdf8, `Electron (e⁻) lớp ${"KLM"[si]}: mang điện tích âm, chuyển động quanh hạt nhân.`, { emissive: 0x0b5fa5 });
        g.add(e);
        els.push({ m: e, r: R, sp: 1.2 / (si + 1), ph: (k / n) * Math.PI * 2, tilt: 0 });
      }
    });
    const upd = (t: number) => els.forEach((e) => e.m.position.set(e.r * Math.cos(e.ph + t * e.sp), 0, e.r * Math.sin(e.ph + t * e.sp)));
    upd(0);
    const sym = label(SYM[Z - 1], "#ffd23f", 0.7);
    sym.position.set(0, 3.2, 0);
    g.add(sym);
    return { group: g, update: (t) => { upd(t); nuc.rotation.y = t * 0.4; }, info: `Nguyên tố: ${SYM[Z - 1]} (Z = ${Z})\nSố proton = số electron = ${Z}\nSố neutron ≈ ${N}\nPhân bố electron theo lớp: ${cfg.join(" – ")}\nSố lớp electron: ${cfg.length} → chu kì ${cfg.length}\nSố electron lớp ngoài cùng: ${cfg[cfg.length - 1]}` };
  },
};

type At = { e: string; p: [number, number, number] };
const MOL: { name: string; formula: string; atoms: At[]; bonds: [number, number, number][]; note: string }[] = [
  { name: "Nước", formula: "H₂O", atoms: [{ e: "O", p: [0, 0, 0] }, { e: "H", p: [0.76, -0.59, 0] }, { e: "H", p: [-0.76, -0.59, 0] }], bonds: [[0, 1, 1], [0, 2, 1]], note: "Dạng góc, góc liên kết H–O–H ≈ 104,5°. Phân tử phân cực mạnh → nước là dung môi tốt." },
  { name: "Metan", formula: "CH₄", atoms: [{ e: "C", p: [0, 0, 0] }, { e: "H", p: [0.63, 0.63, 0.63] }, { e: "H", p: [0.63, -0.63, -0.63] }, { e: "H", p: [-0.63, 0.63, -0.63] }, { e: "H", p: [-0.63, -0.63, 0.63] }], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]], note: "Tứ diện đều, góc H–C–H = 109,5°, C lai hóa sp³. Phân tử không phân cực." },
  { name: "Cacbon đioxit", formula: "CO₂", atoms: [{ e: "C", p: [0, 0, 0] }, { e: "O", p: [1.16, 0, 0] }, { e: "O", p: [-1.16, 0, 0] }], bonds: [[0, 1, 2], [0, 2, 2]], note: "Thẳng (180°), hai liên kết đôi C=O, C lai hóa sp. Phân tử không phân cực dù liên kết C=O phân cực." },
  { name: "Amoniac", formula: "NH₃", atoms: [{ e: "N", p: [0, 0.3, 0] }, { e: "H", p: [0.94, -0.1, 0] }, { e: "H", p: [-0.47, -0.1, 0.81] }, { e: "H", p: [-0.47, -0.1, -0.81] }], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]], note: "Hình chóp tam giác, góc H–N–H ≈ 107°, còn một cặp electron tự do trên N. Phân tử phân cực, tạo liên kết hiđro." },
];
const CPK: Record<string, [number, number, string]> = { H: [0.28, 0xffffff, "Hiđro (Z=1)"], C: [0.44, 0x404550, "Cacbon (Z=6)"], O: [0.4, 0xff3b3b, "Oxi (Z=8)"], N: [0.42, 0x3b5bff, "Nitơ (Z=7)"] };

const molecule: SceneDef = {
  id: "molecule", cat: "hoa", name: "Cấu trúc phân tử", icon: "🧫",
  desc: "Mô hình quả cầu – que nối. Màu CPK: H trắng, C đen, O đỏ, N xanh dương.\n\nChọn phân tử và xem hình dạng, góc liên kết, độ phân cực. Bấm vào nguyên tử để xem thông tin.",
  params: [{ key: "mol", label: "Phân tử", min: 0, max: 3, step: 1, value: 0, options: MOL.map((m) => `${m.formula} – ${m.name}`) }],
  build: (p) => {
    const m = MOL[Math.round(p.mol)];
    const g = new THREE.Group();
    const sc = 1.7;
    const pts = m.atoms.map((a) => new THREE.Vector3(...a.p).multiplyScalar(sc));
    m.atoms.forEach((a, i) => {
      const [r, c, nm] = CPK[a.e];
      const b = ball(r * 1.15, c, `${nm}: nguyên tử ${a.e} trong phân tử ${m.formula}.`);
      b.position.copy(pts[i]);
      g.add(b);
    });
    m.bonds.forEach(([i, j, o]) => {
      const dir = new THREE.Vector3().subVectors(pts[j], pts[i]);
      const perp = new THREE.Vector3(0, 0, 1).cross(dir).normalize().multiplyScalar(0.09);
      if (perp.length() < 0.01) perp.set(0, 0.09, 0);
      for (let k = 0; k < o; k++) {
        const off = o === 1 ? 0 : k === 0 ? 1 : -1;
        g.add(cylBetween(pts[i].clone().addScaledVector(perp, off), pts[j].clone().addScaledVector(perp, off), 0.045, 0xcbd5e1));
      }
    });
    const lab = label(m.formula, "#ffd23f", 0.7);
    lab.position.set(0, 2.2, 0);
    g.add(lab);
    return { group: g, update: (t) => { g.rotation.y = t * 0.35; }, info: `${m.formula} – ${m.name}\n${m.note}` };
  },
};

const reaction: SceneDef = {
  id: "reaction", cat: "hoa", name: "Phản ứng hóa học: 2H₂ + O₂ → 2H₂O", icon: "🔥",
  desc: "Trong phản ứng, liên kết trong chất phản ứng bị phá vỡ và liên kết mới trong sản phẩm hình thành; **số nguyên tử mỗi nguyên tố được bảo toàn**.\n\n2H₂ + O₂ → 2H₂O ; ΔH = −572 kJ (tỏa nhiệt).\n\nKéo thanh tiến trình hoặc chọn chế độ tự chạy.",
  params: [{ key: "prog", label: "Tiến trình (%)", min: 0, max: 100, step: 1, value: 0 }, { key: "auto", label: "Chế độ", min: 0, max: 1, step: 1, value: 1, options: ["Thủ công", "Tự chạy"] }],
  build: (p) => {
    const g = new THREE.Group();
    const startPos = [[-3.2, 1.2, 0], [-2.4, 1.2, 0], [-3.2, -1.2, 0], [-2.4, -1.2, 0], [-3.4, 0, 0.0], [-2.2, 0, 0.0]].map((v) => new THREE.Vector3(...v));
    const endPos = [[2.0 + 0.76, 1.2 - 0.59, 0], [2.0 - 0.76, 1.2 - 0.59, 0], [2.0 + 0.76, -1.2 - 0.59, 0], [2.0 - 0.76, -1.2 - 0.59, 0], [2.0, 1.2, 0], [2.0, -1.2, 0]].map((v) => new THREE.Vector3(...v));
    const els = ["H", "H", "H", "H", "O", "O"];
    const atoms = els.map((e, i) => { const b = ball(CPK[e][0] * 1.1, CPK[e][1], `${CPK[e][2]}: nguyên tử ${e} – được bảo toàn trong phản ứng.`); b.position.copy(startPos[i]); g.add(b); return b; });
    const reactB: [number, number][] = [[0, 1], [2, 3], [4, 5]];
    const prodB: [number, number][] = [[0, 4], [1, 4], [2, 5], [3, 5]];
    const mk = (n: number) => Array.from({ length: n }, () => cylBetween(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0.04, 0xcbd5e1));
    const rb = mk(3), pb = mk(4);
    [...rb, ...pb].forEach((m) => g.add(m));
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-0.9, 0, 0), 1.8, 0xffd23f, 0.3, 0.2);
    g.add(arrow);
    const l1 = label("2H₂ + O₂", "#9be7ff", 0.5); l1.position.set(-2.8, 2.4, 0); g.add(l1);
    const l2 = label("2H₂O", "#9be7ff", 0.5); l2.position.set(2, 2.4, 0); g.add(l2);
    const glow = new THREE.PointLight(0xff8a3d, 0, 8);
    glow.position.set(0, 0, 1);
    g.add(glow);
    const apply = (pr: number) => {
      const e = pr * pr * (3 - 2 * pr);
      atoms.forEach((a, i) => { a.position.lerpVectors(startPos[i], endPos[i], e); a.position.z = Math.sin(pr * Math.PI) * 0.6 * (i % 2 ? 1 : -1); });
      reactB.forEach(([i, j], k) => { rb[k].visible = pr < 0.5; setCyl(rb[k], atoms[i].position, atoms[j].position); });
      prodB.forEach(([i, j], k) => { pb[k].visible = pr >= 0.5; setCyl(pb[k], atoms[i].position, atoms[j].position); });
      glow.intensity = Math.sin(pr * Math.PI) * 3;
    };
    apply(p.prog / 100);
    return { group: g, update: (t) => { if (p.auto === 1) apply((Math.sin(t * 0.7 - Math.PI / 2) + 1) / 2); }, info: `Phản ứng: 2H₂ + O₂ → 2H₂O\nBảo toàn nguyên tử: 4 H và 2 O ở cả hai vế\nPhá vỡ: 2 liên kết H–H, 1 liên kết O=O\nTạo thành: 4 liên kết O–H\nΔH = −572 kJ → phản ứng tỏa nhiệt` };
  },
};

/* ───────── SINH ───────── */
const cell: SceneDef = {
  id: "cell", cat: "sinh", name: "Tế bào động vật", icon: "🧫",
  desc: "Tế bào nhân thực với màng sinh chất và các bào quan.\n\n**Bấm vào từng bào quan** để xem chức năng: nhân (chứa ADN), ti thể (tạo ATP), lưới nội chất, bộ máy Gôngi, lizôxôm, ribôxôm.",
  params: [{ key: "mem", label: "Độ trong suốt màng", min: 0.05, max: 0.6, step: 0.05, value: 0.2 }],
  build: (p) => {
    const g = new THREE.Group();
    const mem = new THREE.Mesh(new THREE.SphereGeometry(2.6, 48, 32), std(0x7dd3fc, { transparent: true, opacity: p.mem, side: THREE.DoubleSide }));
    mem.userData.info = "Màng sinh chất: màng bán thấm gồm lớp kép phôtpholipit, kiểm soát chất ra vào tế bào (vận chuyển thụ động và chủ động).";
    g.add(mem);
    const nuc = ball(0.9, 0x6366f1, "Nhân tế bào: chứa ADN (vật chất di truyền), điều khiển mọi hoạt động sống của tế bào.", { transparent: true, opacity: 0.9 });
    nuc.position.set(0.2, 0.2, 0);
    g.add(nuc);
    const nuc2 = ball(0.3, 0xf472b6, "Nhân con: nơi tổng hợp rARN và lắp ráp tiểu đơn vị ribôxôm.");
    nuc2.position.set(0.45, 0.35, 0.3);
    g.add(nuc2);
    const rng = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.4, 6, 12), std(0xf97316));
      m.userData.info = "Ti thể: 'nhà máy năng lượng' – hô hấp tế bào tạo ATP (chu trình Krebs, chuỗi truyền electron).";
      const a = i * 1.3 + 0.5;
      m.position.set(1.7 * Math.cos(a), 1.2 * Math.sin(a * 1.7), 1.3 * Math.sin(a));
      m.rotation.set(a, a * 2, 0);
      g.add(m);
    }
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.7 - i * 0.07, 0.05, 8, 40, Math.PI * 1.5), std(0xec4899));
      t.userData.info = "Lưới nội chất: hệ thống màng dạng ống/túi – LNC hạt có ribôxôm tổng hợp prôtêin, LNC trơn tổng hợp lipit và khử độc.";
      t.position.set(-0.9, -0.2 + i * 0.08, 0.5 + i * 0.12);
      t.rotation.set(Math.PI / 2.2, 0, i * 0.2);
      g.add(t);
    }
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 36, Math.PI), std(0xfacc15));
      t.userData.info = "Bộ máy Gôngi: đóng gói, biến đổi và phân phối sản phẩm (prôtêin, lipit) đến nơi cần thiết.";
      t.position.set(0.6, -1.4 + i * 0.16, 0.2);
      t.rotation.set(Math.PI / 2, 0, 0);
      g.add(t);
    }
    for (let i = 0; i < 4; i++) {
      const l = ball(0.16, 0x22c55e, "Lizôxôm: chứa enzim thủy phân, tiêu hóa các chất thải và bào quan già.");
      l.position.set(-1.8 + rng(i) * 0.6, 1.1 - i * 0.5, -1 + rng(i + 5));
      g.add(l);
    }
    for (let i = 0; i < 40; i++) {
      const r = ball(0.04, 0x1e293b, "Ribôxôm: nơi dịch mã, tổng hợp chuỗi pôlipeptit từ mARN.");
      const th = rng(i) * 6.28, ph = Math.acos(2 * rng(i + 50) - 1), R = 0.8 + rng(i + 99) * 1.4;
      r.position.set(R * Math.sin(ph) * Math.cos(th), R * Math.sin(ph) * Math.sin(th), R * Math.cos(ph));
      g.add(r);
    }
    return { group: g, update: (t) => { g.rotation.y = t * 0.15; }, info: "Tế bào động vật nhân thực\nBấm vào một bào quan để xem chức năng.\n(Tế bào thực vật có thêm thành xenlulôzơ, lục lạp và không bào lớn.)" };
  },
};

const dna: SceneDef = {
  id: "dna", cat: "sinh", name: "Cấu trúc ADN xoắn kép", icon: "🧬",
  desc: "ADN gồm hai mạch pôlinuclêôtit xoắn song song ngược chiều quanh một trục. Các bazơ liên kết theo **nguyên tắc bổ sung: A–T (2 liên kết H), G–X (3 liên kết H)**.\n\nMỗi chu kì xoắn dài 3,4 nm gồm 10 cặp nuclêôtit. Bấm vào các bazơ hoặc khung đường–phôtphat để xem thông tin.",
  params: [{ key: "n", label: "Số cặp bazơ", min: 10, max: 40, step: 1, value: 24 }, { key: "r", label: "Độ xoắn", min: 0.3, max: 0.8, step: 0.05, value: 0.55 }],
  build: (p) => {
    const g = new THREE.Group();
    const R = 1.1, n = Math.round(p.n);
    const pairs: [number, number][] = [];
    let prev: [THREE.Vector3, THREE.Vector3] | null = null;
    const cols: Record<string, number> = { A: 0x38bdf8, T: 0xfacc15, G: 0x22c55e, C: 0xef4444 };
    for (let i = 0; i < n; i++) {
      const y = (i - n / 2) * 0.22, a = i * p.r;
      const p1 = new THREE.Vector3(R * Math.cos(a), y, R * Math.sin(a)), p2 = new THREE.Vector3(R * Math.cos(a + Math.PI), y, R * Math.sin(a + Math.PI));
      const at = ((i * 7 + 3) % 5) < 3;
      pairs.push([at ? 0 : 1, i]);
      const b1 = at ? "A" : "G", b2 = at ? "T" : "C";
      const mid = new THREE.Vector3().lerpVectors(p1, p2, 0.5);
      const h1 = cylBetween(p1, mid, 0.05, cols[b1]), h2 = cylBetween(mid, p2, 0.05, cols[b2]);
      const nm = (b: string) => ({ A: "Ađênin (A)", T: "Timin (T)", G: "Guanin (G)", C: "Xitôzin (X)" }[b]);
      h1.userData.info = `${nm(b1)} liên kết bổ sung với ${nm(b2)} bằng ${at ? 2 : 3} liên kết hiđrô.`;
      h2.userData.info = h1.userData.info;
      g.add(h1, h2);
      for (const [pp, col] of [[p1, 0xa78bfa], [p2, 0xf0abfc]] as [THREE.Vector3, number][]) {
        const s = ball(0.13, col, "Khung đường – phôtphat (đêôxiribôzơ + nhóm phôtphat) nối các nuclêôtit bằng liên kết phôtphođieste.");
        s.position.copy(pp);
        g.add(s);
      }
      if (prev) { g.add(cylBetween(prev[0], p1, 0.045, 0xa78bfa)); g.add(cylBetween(prev[1], p2, 0.045, 0xf0abfc)); }
      prev = [p1, p2];
    }
    const at = pairs.filter((x) => x[0] === 0).length;
    return { group: g, update: (t) => { g.rotation.y = t * 0.5; }, info: `Số cặp nuclêôtit: ${n} (N = ${2 * n})\nA–T: ${at} cặp ; G–X: ${n - at} cặp\nSố liên kết hiđrô H = 2A + 3G = ${2 * at + 3 * (n - at)}\nChiều dài L = ${fx(n * 3.4 / 10, 2)} nm (mỗi cặp 0,34 nm)\nXanh dương = A, vàng = T, xanh lá = G, đỏ = X` };
  },
};

const photo: SceneDef = {
  id: "photo", cat: "sinh", name: "Quang hợp ở lục lạp", icon: "🌿",
  desc: "**6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O** (ánh sáng, diệp lục).\n\nPha sáng (màng tilacôit): quang phân li nước → ATP, NADPH, O₂. Pha tối (chu trình Calvin ở chất nền): cố định CO₂ tạo đường.\n\nHạt **xám** = CO₂ đi vào, **xanh dương** = O₂ thoát ra, **vàng** = ánh sáng.",
  params: [{ key: "light", label: "Cường độ ánh sáng", min: 1, max: 10, step: 1, value: 6 }],
  build: (p) => {
    const g = new THREE.Group();
    const env = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), std(0x22c55e, { transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    env.scale.set(2.6, 1.4, 1.6);
    env.userData.info = "Lục lạp: bào quan quang hợp có màng kép, chứa chất nền (stroma) và hệ thống túi tilacôit.";
    g.add(env);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 20), std(0x15803d));
      d.userData.info = "Tilacôit xếp chồng thành grana – chứa diệp lục và các chuỗi truyền electron của pha sáng.";
      d.position.set(-1.2 + k * 0.8, -0.35 + i * 0.12, ((k % 2) - 0.5) * 0.5);
      g.add(d);
    }
    const parts: { m: THREE.Mesh; kind: number; ph: number; y: number; z: number }[] = [];
    const n = 6 + p.light * 2;
    for (let i = 0; i < n; i++) {
      const kind = i % 3;
      const m = ball(kind === 0 ? 0.09 : 0.07, kind === 0 ? 0x94a3b8 : kind === 1 ? 0x38bdf8 : 0xfde047, kind === 0 ? "CO₂ khuếch tán vào lục lạp qua khí khổng." : kind === 1 ? "O₂ được giải phóng từ quang phân li nước." : "Photon ánh sáng bị diệp lục hấp thụ.", kind === 2 ? { emissive: 0xfacc15 } : {});
      g.add(m);
      parts.push({ m, kind, ph: (i / n) * 1, y: (Math.sin(i * 3.1) * 0.8), z: Math.cos(i * 2.3) * 0.8 });
    }
    const upd = (t: number) => parts.forEach((q) => {
      const f = (t * 0.12 * (0.5 + p.light / 10) + q.ph) % 1;
      if (q.kind === 0) q.m.position.set(-4 + f * 3.2, q.y * 1.2, q.z);
      else if (q.kind === 1) q.m.position.set(1.2 + f * 3, q.y * 1.1 + f * 0.8, q.z);
      else q.m.position.set(q.z * 1.2, 3 - f * 3.2, q.y * 0.6);
    });
    upd(0);
    return { group: g, update: upd, info: `Cường độ ánh sáng: ${p.light}/10\nPha sáng: H₂O → O₂ + ATP + NADPH\nPha tối: CO₂ + ATP + NADPH → C₆H₁₂O₆\nCường độ sáng càng cao (tới điểm bão hòa) → quang hợp càng mạnh` };
  },
};

export const SCENES: SceneDef[] = [pyramid, prism, vectors, sphereCut, spring, wave, efield, projectile, atom, molecule, reaction, cell, dna, photo];
export const CATS = [
  { id: "toan", name: "Toán học", icon: "📐" },
  { id: "ly", name: "Vật lý", icon: "⚛️" },
  { id: "hoa", name: "Hóa học", icon: "🧪" },
  { id: "sinh", name: "Sinh học", icon: "🧬" },
] as const;
