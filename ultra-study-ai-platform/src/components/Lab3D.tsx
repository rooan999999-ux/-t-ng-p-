"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CATS, SCENES, type P } from "@/lib/scenes3d";
import { Md } from "./ui";

function defaults(id: string): P {
  const s = SCENES.find((x) => x.id === id)!;
  return Object.fromEntries(s.params.map((p) => [p.key, p.value]));
}

export default function Lab3D() {
  const [id, setId] = useState("pyramid");
  const [params, setParams] = useState<P>(() => defaults("pyramid"));
  const [playing, setPlaying] = useState(true);
  const [wire, setWire] = useState(false);
  const [picked, setPicked] = useState("");
  const [cat, setCat] = useState<string>("toan");
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setScene: (b: ReturnType<(typeof SCENES)[number]["build"]>) => void; reset: () => void; playing: boolean; wire: (w: boolean) => void } | null>(null);
  const def = SCENES.find((s) => s.id === id)!;
  const built = useMemo(() => {
    try {
      return def.build(params);
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [def, params]);

  // khởi tạo renderer một lần
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    const home = new THREE.Vector3(5.5, 4.2, 6.5);
    camera.position.copy(home);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const d1 = new THREE.DirectionalLight(0xffffff, 1.6);
    d1.position.set(5, 8, 6);
    scene.add(d1);
    const d2 = new THREE.PointLight(0x8b5cf6, 40, 40);
    d2.position.set(-6, 3, -4);
    scene.add(d2);
    const holder = new THREE.Group();
    scene.add(holder);
    let update: ((t: number) => void) | undefined;
    let time = 0;
    let wireOn = false;
    const state = { playing: true };

    const applyWire = () => holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.MeshStandardMaterial).wireframe !== undefined) (m.material as THREE.MeshStandardMaterial).wireframe = wireOn;
    });

    api.current = {
      get playing() { return state.playing; },
      set playing(v: boolean) { state.playing = v; },
      setScene: (b) => {
        holder.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
        });
        holder.clear();
        holder.add(b.group);
        update = b.update;
        applyWire();
      },
      reset: () => { camera.position.copy(home); controls.target.set(0, 0.6, 0); controls.update(); },
      wire: (w) => { wireOn = w; applyWire(); },
    };
    controls.target.set(0, 0.6, 0);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // chọn đối tượng bằng click
    const ray = new THREE.Raycaster();
    let down = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hits = ray.intersectObjects(holder.children, true).filter((h) => h.object.userData.info);
      setPicked(hits.length ? (hits[0].object.userData.info as string) : "");
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (state.playing) {
        time += dt;
        update?.(time);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (built && api.current) api.current.setScene(built);
  }, [built]);
  useEffect(() => {
    if (api.current) api.current.playing = playing;
  }, [playing]);
  useEffect(() => {
    api.current?.wire(wire);
  }, [wire, built]);

  function choose(sid: string) {
    setId(sid);
    setParams(defaults(sid));
    setPicked("");
    api.current?.reset();
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[250px_1fr_320px]">
      <div className="glass p-3">
        <div className="mb-2 flex flex-wrap gap-1">
          {CATS.map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`chip ${cat === c.id ? "!bg-brand/50" : ""}`}>{c.icon} {c.name}</button>)}
        </div>
        <ul className="space-y-1">
          {SCENES.filter((s) => s.cat === cat).map((s) => (
            <li key={s.id}><button onClick={() => choose(s.id)} className={`flex w-full items-center gap-2 rounded-xl p-2.5 text-left text-sm font-semibold transition ${id === s.id ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white" : "hover:bg-soft"}`}><span className="text-lg">{s.icon}</span>{s.name}</button></li>
          ))}
        </ul>
      </div>

      <div className="glass relative overflow-hidden p-0" style={{ minHeight: 440 }}>
        <div ref={host} className="h-[56vh] min-h-[420px] w-full touch-none" aria-label={`Mô hình 3D: ${def.name}`} />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <button className="btn btn-sm" onClick={() => setPlaying((p) => !p)}>{playing ? "⏸ Tạm dừng" : "▶ Chạy"}</button>
          <button className="btn btn-sm" onClick={() => api.current?.reset()}>🎥 Đặt lại góc nhìn</button>
          <button className="btn btn-sm" onClick={() => setWire((w) => !w)}>{wire ? "▣ Khối" : "⬚ Khung dây"}</button>
        </div>
        <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/55 p-2.5 text-xs text-white backdrop-blur">🖱 Kéo: xoay • Cuộn / chụm 2 ngón: phóng to – thu nhỏ • Chuột phải / 2 ngón: di chuyển • Bấm vào vật thể để xem giải thích</div>
      </div>

      <div className="space-y-4">
        <div className="glass p-4">
          <h2 className="mb-2 text-lg font-extrabold">{def.icon} {def.name}</h2>
          <Md text={def.desc} />
        </div>
        {def.params.length > 0 && (
          <div className="glass space-y-3 p-4">
            <h3 className="font-bold">🎛️ Thông số</h3>
            {def.params.map((p) => (
              <label key={p.key} className="block text-sm">
                <span className="mb-1 flex justify-between"><span>{p.label}</span><b>{p.options ? p.options[Math.round(params[p.key])] : params[p.key]}</b></span>
                {p.options && p.options.length > 2 ? (
                  <select className="select" value={params[p.key]} onChange={(e) => setParams({ ...params, [p.key]: Number(e.target.value) })}>{p.options.map((o, i) => <option key={i} value={i}>{o}</option>)}</select>
                ) : (
                  <input type="range" className="w-full accent-violet-500" min={p.min} max={p.max} step={p.step} value={params[p.key]} onChange={(e) => setParams({ ...params, [p.key]: Number(e.target.value) })} />
                )}
              </label>
            ))}
          </div>
        )}
        <div className="glass p-4">
          <h3 className="mb-1 font-bold">📊 Kết quả tính toán</h3>
          <pre className="whitespace-pre-wrap text-sm text-muted">{built?.info}</pre>
        </div>
        {picked && <div className="glass anim-in border-neon p-4 text-sm" style={{ borderColor: "var(--neon)" }}><b>🔍 Giải thích:</b> {picked}</div>}
      </div>
    </div>
  );
}
