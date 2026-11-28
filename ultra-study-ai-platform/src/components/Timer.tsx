"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { post, todayKey } from "./api";
import { fmtClock } from "@/lib/subjects";

export type TimerMode = "pomodoro" | "stopwatch" | "countdown";
type St = {
  mode: TimerMode;
  phase: "focus" | "break";
  running: boolean;
  base: number; // ms đã chạy trước lần bắt đầu hiện tại
  runStart: number | null;
  logged: number; // ms đã ghi nhận vào thống kê
  subject: string;
  focusMin: number;
  breakMin: number;
  cdMin: number;
  focusMode: boolean;
  cycles: number;
};

const KEY = "uda-timer-v1";
const DEFAULT: St = { mode: "pomodoro", phase: "focus", running: false, base: 0, runStart: null, logged: 0, subject: "toan", focusMin: 25, breakMin: 5, cdMin: 45, focusMode: false, cycles: 0 };

type Ctl = {
  st: St;
  start: () => void;
  pause: () => void;
  reset: () => void;
  patch: (p: Partial<St>) => void;
  setMode: (m: TimerMode) => void;
  skip: () => void;
};
const Ctx = createContext<Ctl | null>(null);

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 660 + i * 220;
      g.gain.value = 0.08;
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  } catch {}
}

export function targetMs(s: St): number | null {
  if (s.mode === "stopwatch") return null;
  if (s.mode === "countdown") return s.cdMin * 60_000;
  return (s.phase === "focus" ? s.focusMin : s.breakMin) * 60_000;
}
export function elapsedMs(s: St, now: number): number {
  return s.base + (s.running && s.runStart ? now - s.runStart : 0);
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<St>(DEFAULT);
  const ref = useRef(st);
  ref.current = st;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSt({ ...DEFAULT, ...(JSON.parse(raw) as St) });
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(st));
  }, [st, ready]);

  const flush = useCallback((s: St, now: number): St => {
    if (s.phase === "break" && s.mode === "pomodoro") return s;
    const el = elapsedMs(s, now);
    const delta = el - s.logged;
    if (delta >= 10_000) {
      post("/api/schedule", { action: "logSession", subject: s.subject, kind: s.mode, seconds: Math.round(delta / 1000), day: todayKey() }).catch(() => {});
      return { ...s, logged: el };
    }
    return s;
  }, []);

  const apply = useCallback((fn: (s: St) => St) => {
    setSt((s) => fn(s));
  }, []);

  const start = useCallback(() => apply((s) => (s.running ? s : { ...s, running: true, runStart: Date.now() })), [apply]);
  const pause = useCallback(
    () =>
      apply((s) => {
        if (!s.running) return s;
        const now = Date.now();
        const el = elapsedMs(s, now);
        return flush({ ...s, running: false, base: el, runStart: null }, now);
      }),
    [apply, flush],
  );
  const reset = useCallback(
    () =>
      apply((s) => {
        const f = flush(s, Date.now());
        return { ...f, running: false, base: 0, runStart: null, logged: 0, phase: s.mode === "pomodoro" ? "focus" : s.phase };
      }),
    [apply, flush],
  );
  const patch = useCallback((p: Partial<St>) => apply((s) => ({ ...s, ...p })), [apply]);
  const setMode = useCallback(
    (m: TimerMode) =>
      apply((s) => {
        const f = flush(s, Date.now());
        return { ...f, mode: m, phase: "focus", running: false, base: 0, runStart: null, logged: 0 };
      }),
    [apply, flush],
  );
  const skip = useCallback(
    () =>
      apply((s) => {
        const f = flush(s, Date.now());
        if (s.mode !== "pomodoro") return { ...f, running: false, base: 0, runStart: null, logged: 0 };
        return { ...f, phase: s.phase === "focus" ? "break" : "focus", base: 0, logged: 0, runStart: s.running ? Date.now() : null };
      }),
    [apply, flush],
  );

  // vòng lặp kiểm tra hoàn thành + ghi nhận định kỳ
  useEffect(() => {
    const id = setInterval(() => {
      const s = ref.current;
      if (!s.running) return;
      const now = Date.now();
      const t = targetMs(s);
      if (t !== null && elapsedMs(s, now) >= t) {
        beep();
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(s.mode === "pomodoro" ? (s.phase === "focus" ? "🍅 Hết giờ tập trung – nghỉ ngơi nào!" : "⏰ Hết giờ nghỉ – vào học thôi!") : "⏰ Hết giờ đếm ngược!");
        }
        setSt((cur) => {
          const f = { ...cur, base: t, runStart: null as number | null };
          const logged = flush({ ...f, running: false }, now);
          if (cur.mode === "pomodoro") return { ...logged, phase: cur.phase === "focus" ? "break" : "focus", base: 0, logged: 0, runStart: Date.now(), running: true, cycles: cur.phase === "focus" ? cur.cycles + 1 : cur.cycles };
          return { ...logged, running: false, base: 0, logged: 0 };
        });
      } else if (elapsedMs(s, now) - s.logged >= 5 * 60_000) {
        setSt((cur) => flush(cur, now));
      }
    }, 500);
    return () => clearInterval(id);
  }, [flush]);

  useEffect(() => {
    const h = () => {
      const s = ref.current;
      if (s.running) flush(s, Date.now());
    };
    window.addEventListener("pagehide", h);
    return () => window.removeEventListener("pagehide", h);
  }, [flush]);

  return <Ctx.Provider value={{ st, start, pause, reset, patch, setMode, skip }}>{children}</Ctx.Provider>;
}

export function useTimer() {
  const c = useContext(Ctx);
  if (!c) throw new Error("TimerProvider missing");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!c.st.running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [c.st.running]);
  const t = targetMs(c.st);
  const el = elapsedMs(c.st, c.st.running ? now : Date.now());
  const shown = t === null ? el : Math.max(0, t - el);
  return { ...c, display: fmtClock(shown / 1000), pct: t === null ? ((el / 1000) % 3600) / 36 : Math.min(100, (el / t) * 100), elapsed: el };
}

export function FocusOverlay() {
  const T = useTimer();
  if (!T.st.focusMode) return null;
  return (
    <div className="no-print fixed inset-0 z-[95] flex flex-col items-center justify-center gap-6 bg-black/95 p-6 text-white" role="dialog" aria-label="Chế độ tập trung">
      <div className="text-sm uppercase tracking-[0.3em] text-violet-300">{T.st.mode === "pomodoro" ? (T.st.phase === "focus" ? "Tập trung" : "Nghỉ ngơi") : "Đang học"}</div>
      <div className="font-mono text-7xl font-extrabold tabular-nums sm:text-9xl" style={{ textShadow: "0 0 40px rgba(99,102,241,.8)" }}>
        {T.display}
      </div>
      <div className="h-1.5 w-64 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all" style={{ width: `${T.pct}%` }} />
      </div>
      <div className="flex gap-3">
        {T.st.running ? (
          <button className="btn btn-primary" onClick={T.pause}>⏸ Tạm dừng</button>
        ) : (
          <button className="btn btn-primary" onClick={T.start}>▶ Bắt đầu</button>
        )}
        <button className="btn" onClick={() => T.patch({ focusMode: false })}>Thoát chế độ tập trung</button>
      </div>
      <p className="max-w-sm text-center text-xs text-white/50">Tắt thông báo điện thoại, cất thiết bị gây xao nhãng và chỉ làm một việc duy nhất.</p>
    </div>
  );
}
