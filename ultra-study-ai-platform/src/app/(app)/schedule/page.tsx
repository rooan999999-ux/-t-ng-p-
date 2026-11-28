"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { post, toLocalInput, todayKey, useLoad } from "@/components/api";
import { useTimer, type TimerMode } from "@/components/Timer";
import { Bars, Card, Empty, Field, LineChart, Modal, PageHead, Progress, Ring, Spinner, Tabs, useToast } from "@/components/ui";
import { DAY_NAMES, SUBJECTS, dayKey, fmtDuration, subjectOf } from "@/lib/subjects";

type Ev = { id: number; title: string; subject: string; startAt: string; endAt: string; done: boolean; remindMin: number; note: string };
type StatRow = { day: string; subject: string; kind: string; seconds: number };
type Goal = { id: number; title: string; metric: string; subject: string; target: number; current: number; pct: number; done: boolean; deadline: string | null };
type TabId = "calendar" | "timer" | "auto" | "stats" | "goals";

function startOfWeek(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const hm = (s: string) => new Date(s).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

function Inner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<TabId>((sp.get("tab") as TabId) || "calendar");
  return (
    <div>
      <PageHead title="Lịch học & Đồng hồ thời gian thực" icon="🗓️" desc="Lịch ngày/tuần/tháng, thời khóa biểu tự động, Pomodoro, bấm giờ, đếm ngược, nhắc lịch và thống kê giờ học." />
      <Tabs<TabId> tabs={[{ id: "calendar", label: "Lịch học", icon: "📅" }, { id: "timer", label: "Đồng hồ", icon: "⏱️" }, { id: "auto", label: "Thời khóa biểu tự động", icon: "🤖" }, { id: "stats", label: "Thống kê giờ học", icon: "📊" }, { id: "goals", label: "Mục tiêu", icon: "🎯" }]} value={tab} onChange={setTab} />
      {tab === "calendar" && <Calendar />}
      {tab === "timer" && <TimerTab />}
      {tab === "auto" && <Auto />}
      {tab === "stats" && <Stats />}
      {tab === "goals" && <Goals />}
    </div>
  );
}

function Calendar() {
  const toast = useToast();
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [anchor, setAnchor] = useState(() => new Date());
  const [sel, setSel] = useState(() => new Date());
  const range = useMemo(() => {
    if (view === "month") { const f = startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1)); return [f, addDays(f, 42)] as const; }
    if (view === "week") { const f = startOfWeek(anchor); return [f, addDays(f, 7)] as const; }
    const f = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    return [f, addDays(f, 1)] as const;
  }, [view, anchor]);
  const { data, reload } = useLoad<{ events: Ev[] }>(`/api/schedule?from=${encodeURIComponent(range[0].toISOString())}&to=${encodeURIComponent(range[1].toISOString())}`);
  const [modal, setModal] = useState(false);
  const [f, setF] = useState({ title: "", subject: "toan", start: "", end: "", remindMin: 10, repeatWeeks: 0, note: "" });
  const evs = data?.events ?? [];
  const byDay = (d: Date) => evs.filter((e) => dayKey(new Date(e.startAt)) === dayKey(d));

  function openNew(d: Date) {
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19, 0);
    setF({ title: "", subject: "toan", start: toLocalInput(s), end: toLocalInput(new Date(s.getTime() + 90 * 60000)), remindMin: 10, repeatWeeks: 0, note: "" });
    setModal(true);
  }
  async function save() {
    try {
      await post("/api/schedule", { action: "addEvent", title: f.title, subject: f.subject, startAt: new Date(f.start).toISOString(), endAt: new Date(f.end).toISOString(), remindMin: f.remindMin, repeatWeeks: f.repeatWeeks, note: f.note });
      if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
      setModal(false);
      reload();
      toast("Đã thêm lịch học", "ok");
    } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function toggle(e: Ev) { await post("/api/schedule", { action: "updateEvent", id: e.id, done: !e.done }); reload(); }
  async function del(e: Ev) { await post("/api/schedule", { action: "deleteEvent", id: e.id }); reload(); }
  const nav = (n: number) => setAnchor((a) => view === "month" ? new Date(a.getFullYear(), a.getMonth() + n, 1) : addDays(a, n * (view === "week" ? 7 : 1)));
  const title = view === "month" ? `Tháng ${anchor.getMonth() + 1}, ${anchor.getFullYear()}` : view === "week" ? `Tuần ${range[0].toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })} – ${addDays(range[1], -1).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}` : anchor.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
  const selEvents = byDay(sel);
  const EvItem = ({ e }: { e: Ev }) => (
    <div className="flex items-center gap-2 rounded-xl bg-soft p-2.5 text-sm" style={{ borderLeft: `4px solid ${subjectOf(e.subject).color}` }}>
      <input type="checkbox" checked={e.done} onChange={() => toggle(e)} aria-label="Hoàn thành" />
      <span className={`flex-1 ${e.done ? "line-through opacity-60" : ""}`}><b>{e.title}</b><br /><span className="text-xs text-muted">{hm(e.startAt)} – {hm(e.endAt)} • {subjectOf(e.subject).name}</span></span>
      <button className="text-bad" onClick={() => del(e)} aria-label="Xóa">✕</button>
    </div>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-sm" onClick={() => nav(-1)}>‹</button>
          <b className="min-w-44 text-center">{title}</b>
          <button className="btn btn-sm" onClick={() => nav(1)}>›</button>
          <button className="btn btn-sm" onClick={() => { setAnchor(new Date()); setSel(new Date()); }}>Hôm nay</button>
          <div className="ml-auto flex gap-1">{(["month", "week", "day"] as const).map((v) => <button key={v} className={`chip ${view === v ? "!bg-brand/50" : ""}`} onClick={() => setView(v)}>{{ month: "Tháng", week: "Tuần", day: "Ngày" }[v]}</button>)}</div>
          <button className="btn btn-primary btn-sm" onClick={() => openNew(sel)}>＋ Thêm lịch</button>
        </div>
        {view === "month" && (
          <div>
            <div className="grid grid-cols-7 text-center text-xs font-bold text-muted">{["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => <div key={d} className="py-1">{d}</div>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 42 }, (_, i) => addDays(range[0], i)).map((d) => {
                const es = byDay(d);
                const isToday = dayKey(d) === todayKey();
                const isSel = dayKey(d) === dayKey(sel);
                return (
                  <button key={d.toISOString()} onClick={() => setSel(d)} onDoubleClick={() => openNew(d)} className={`min-h-[64px] rounded-xl border p-1.5 text-left text-xs transition sm:min-h-[84px] ${isSel ? "border-brand bg-brand/20" : "border-line bg-soft"} ${d.getMonth() !== anchor.getMonth() ? "opacity-40" : ""}`}>
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-bold ${isToday ? "bg-brand text-white" : ""}`}>{d.getDate()}</span>
                    <div className="mt-1 space-y-0.5">{es.slice(0, 2).map((e) => <div key={e.id} className="truncate rounded px-1 text-[10px] text-white" style={{ background: subjectOf(e.subject).color }}>{e.title}</div>)}{es.length > 2 && <div className="text-[10px] text-muted">+{es.length - 2}</div>}</div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted">Nhấp đúp vào một ngày để thêm lịch nhanh.</p>
          </div>
        )}
        {view === "week" && (
          <div className="grid gap-2 md:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => addDays(range[0], i)).map((d) => (
              <div key={d.toISOString()} className={`rounded-xl border p-2 ${dayKey(d) === todayKey() ? "border-brand" : "border-line"} bg-soft`}>
                <div className="mb-1 flex items-center justify-between text-xs font-bold"><span>{DAY_NAMES[d.getDay()]} {d.getDate()}/{d.getMonth() + 1}</span><button onClick={() => openNew(d)}>＋</button></div>
                <div className="space-y-1">{byDay(d).map((e) => <div key={e.id} className="rounded-lg p-1.5 text-[11px] text-white" style={{ background: subjectOf(e.subject).color, opacity: e.done ? 0.5 : 1 }}><b>{hm(e.startAt)}</b> {e.title}</div>)}</div>
              </div>
            ))}
          </div>
        )}
        {view === "day" && <div className="space-y-2">{byDay(anchor).length === 0 ? <Empty icon="🌤️" title="Không có lịch trong ngày" action={<button className="btn btn-primary btn-sm" onClick={() => openNew(anchor)}>＋ Thêm lịch</button>} /> : byDay(anchor).map((e) => <EvItem key={e.id} e={e} />)}</div>}
      </Card>
      <Card title={`Lịch ngày ${sel.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit" })}`}>
        <div className="space-y-2">{selEvents.length === 0 ? <p className="text-sm text-muted">Không có lịch học.</p> : selEvents.map((e) => <EvItem key={e.id} e={e} />)}</div>
        <button className="btn btn-primary mt-3 w-full" onClick={() => openNew(sel)}>＋ Thêm lịch học</button>
        <p className="mt-3 text-xs text-muted">🔔 Hệ thống tự nhắc trước giờ học (thông báo trong ứng dụng và thông báo trình duyệt nếu bạn cho phép).</p>
      </Card>
      <Modal open={modal} onClose={() => setModal(false)} title="Thêm lịch học">
        <div className="space-y-3">
          <Field label="Nội dung"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="VD: Ôn Toán – hình học không gian" /></Field>
          <Field label="Môn"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Bắt đầu"><input className="input" type="datetime-local" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field><Field label="Kết thúc"><input className="input" type="datetime-local" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field></div>
          <div className="grid grid-cols-2 gap-2"><Field label="Nhắc trước (phút)"><input className="input" type="number" min={0} value={f.remindMin} onChange={(e) => setF({ ...f, remindMin: Number(e.target.value) })} /></Field><Field label="Lặp lại hằng tuần (số tuần)"><input className="input" type="number" min={0} max={26} value={f.repeatWeeks} onChange={(e) => setF({ ...f, repeatWeeks: Number(e.target.value) })} /></Field></div>
          <button className="btn btn-primary w-full" disabled={!f.title || !f.start || !f.end} onClick={save}>Lưu lịch</button>
        </div>
      </Modal>
    </div>
  );
}

function TimerTab() {
  const T = useTimer();
  const today = todayKey();
  const stats = useLoad<{ rows: StatRow[]; streak: number; total: number }>(`/api/schedule?stats=1&days=7&today=${today}`);
  const todaySec = (stats.data?.rows ?? []).filter((r) => r.day === today).reduce((a, r) => a + r.seconds, 0);
  const { st } = T;
  const modes: [TimerMode, string, string][] = [["pomodoro", "🍅 Pomodoro", "Tập trung xen kẽ nghỉ"], ["stopwatch", "⏱️ Bấm giờ học", "Đếm tiến"], ["countdown", "⏳ Đếm ngược", "Hẹn giờ làm bài"]];
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <Card>
        <div className="mb-4 grid gap-2 sm:grid-cols-3">{modes.map(([id, n, d]) => <button key={id} onClick={() => T.setMode(id)} className={`rounded-2xl border p-3 text-left ${st.mode === id ? "border-brand bg-brand/20" : "border-line bg-soft"}`}><b>{n}</b><div className="text-xs text-muted">{d}</div></button>)}</div>
        <div className="flex flex-col items-center gap-4 py-4">
          <Ring value={T.pct} size={260} stroke={16} label={<span className="font-mono tabular-nums">{T.display}</span>} sub={st.mode === "pomodoro" ? (st.phase === "focus" ? "Tập trung" : "Nghỉ ngơi") : st.mode === "stopwatch" ? "Đang học" : "Còn lại"} />
          <div className="flex flex-wrap justify-center gap-2">
            {st.running ? <button className="btn btn-primary !px-8 !py-3" onClick={T.pause}>⏸ Tạm dừng</button> : <button className="btn btn-primary !px-8 !py-3" onClick={T.start}>▶ Bắt đầu</button>}
            <button className="btn !py-3" onClick={T.reset}>↺ Đặt lại</button>
            {st.mode === "pomodoro" && <button className="btn !py-3" onClick={T.skip}>⏭ Bỏ qua</button>}
            <button className="btn !py-3" onClick={() => T.patch({ focusMode: true })}>🎯 Chế độ tập trung</button>
          </div>
          <p className="text-xs text-muted">Thời gian học được tự động ghi vào thống kê. Đồng hồ vẫn chạy khi bạn chuyển trang.</p>
        </div>
      </Card>
      <div className="space-y-4">
        <Card title="Cài đặt">
          <div className="space-y-3">
            <Field label="Môn đang học"><select className="select" value={st.subject} onChange={(e) => T.patch({ subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>)}</select></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Tập trung (p)"><input className="input" type="number" min={1} max={120} value={st.focusMin} onChange={(e) => T.patch({ focusMin: Math.max(1, Number(e.target.value)) })} /></Field>
              <Field label="Nghỉ (p)"><input className="input" type="number" min={1} max={60} value={st.breakMin} onChange={(e) => T.patch({ breakMin: Math.max(1, Number(e.target.value)) })} /></Field>
              <Field label="Đếm ngược (p)"><input className="input" type="number" min={1} max={300} value={st.cdMin} onChange={(e) => T.patch({ cdMin: Math.max(1, Number(e.target.value)) })} /></Field>
            </div>
            <button className="btn w-full" onClick={() => typeof Notification !== "undefined" && Notification.requestPermission()}>🔔 Bật thông báo trình duyệt</button>
          </div>
        </Card>
        <Card title="Hôm nay">
          <div className="grid grid-cols-3 gap-2 text-center"><div className="glass-flat p-3"><div className="text-xl font-extrabold">{fmtDuration(todaySec)}</div><div className="text-[11px] text-muted">Giờ học</div></div><div className="glass-flat p-3"><div className="text-xl font-extrabold">{st.cycles}</div><div className="text-[11px] text-muted">🍅 Pomodoro</div></div><div className="glass-flat p-3"><div className="text-xl font-extrabold">{stats.data?.streak ?? 0}</div><div className="text-[11px] text-muted">🔥 Chuỗi ngày</div></div></div>
        </Card>
      </div>
    </div>
  );
}

function Auto() {
  const toast = useToast();
  const [subs, setSubs] = useState<Record<string, number>>({ toan: 3, ly: 2, hoa: 2, anh: 2 });
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [f, setF] = useState({ start: "19:00", mins: 60, weeks: 4, clear: false, remind: 10 });
  const [busy, setBusy] = useState(false);
  const total = Object.values(subs).reduce((a, b) => a + b, 0);

  async function gen() {
    if (!days.length || !total) { toast("Chọn ít nhất 1 môn và 1 ngày", "err"); return; }
    setBusy(true);
    try {
      // dàn các buổi học xen kẽ giữa các môn
      const pool: string[] = [];
      const left = { ...subs };
      while (Object.values(left).some((v) => v > 0)) for (const k of Object.keys(left)) if (left[k] > 0) { pool.push(k); left[k]--; }
      const slots: { day: number; k: number }[] = [];
      const perDay = Math.ceil(pool.length / days.length);
      for (const d of [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))) for (let k = 0; k < perDay; k++) slots.push({ day: d, k });
      const [h, m] = f.start.split(":").map(Number);
      const monday = startOfWeek(new Date());
      const events: Record<string, unknown>[] = [];
      for (let w = 0; w < f.weeks; w++) {
        pool.forEach((sj, i) => {
          const sl = slots[i];
          if (!sl) return;
          const d = addDays(monday, w * 7 + ((sl.day + 6) % 7));
          const st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m + sl.k * (f.mins + 10));
          if (st.getTime() < Date.now() - 3600_000) return;
          events.push({ title: `Học ${subjectOf(sj).name}`, subject: sj, startAt: st.toISOString(), endAt: new Date(st.getTime() + f.mins * 60000).toISOString(), remindMin: f.remind });
        });
      }
      if (!events.length) { toast("Không có buổi học nào trong tương lai – tăng số tuần", "err"); setBusy(false); return; }
      if (f.clear) await post("/api/schedule", { action: "clearFuture" });
      await post("/api/schedule", { action: "addEvents", events });
      toast(`Đã tạo ${events.length} buổi học trong ${f.weeks} tuần`, "ok");
    } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
    setBusy(false);
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Số buổi học mỗi tuần theo môn">
        <div className="space-y-2">{SUBJECTS.slice(0, 9).map((s) => <div key={s.id} className="flex items-center gap-3"><span className="w-32 text-sm">{s.emoji} {s.name}</span><input type="range" min={0} max={7} value={subs[s.id] ?? 0} onChange={(e) => setSubs({ ...subs, [s.id]: Number(e.target.value) })} className="flex-1 accent-violet-500" /><b className="w-6 text-right">{subs[s.id] ?? 0}</b></div>)}</div>
        <p className="mt-2 text-sm text-muted">Tổng: {total} buổi/tuần</p>
      </Card>
      <Card title="Thiết lập thời khóa biểu">
        <div className="space-y-3">
          <Field label="Các ngày học"><div className="flex flex-wrap gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} className={`chip ${days.includes(d) ? "!bg-brand/60" : ""}`} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{DAY_NAMES[d]}</button>)}</div></Field>
          <div className="grid grid-cols-3 gap-2"><Field label="Giờ bắt đầu"><input className="input" type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field><Field label="Phút/buổi"><input className="input" type="number" min={20} max={180} value={f.mins} onChange={(e) => setF({ ...f, mins: Number(e.target.value) })} /></Field><Field label="Số tuần"><input className="input" type="number" min={1} max={12} value={f.weeks} onChange={(e) => setF({ ...f, weeks: Number(e.target.value) })} /></Field></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.clear} onChange={(e) => setF({ ...f, clear: e.target.checked })} />Xóa lịch tương lai hiện có trước khi tạo</label>
          <button className="btn btn-primary w-full !py-3" disabled={busy} onClick={gen}>{busy ? "Đang tạo…" : "🤖 Tạo thời khóa biểu"}</button>
        </div>
      </Card>
    </div>
  );
}

function Stats() {
  const today = todayKey();
  const { data, loading } = useLoad<{ rows: StatRow[]; streak: number; total: number }>(`/api/schedule?stats=1&days=30&today=${today}`);
  const [range, setRange] = useState<7 | 30>(7);
  if (loading || !data) return <Spinner />;
  const days = Array.from({ length: 30 }, (_, i) => dayKey(addDays(new Date(), i - 29)));
  const perDay = days.map((d) => data.rows.filter((r) => r.day === d).reduce((a, r) => a + r.seconds, 0) / 60);
  const slice = range === 7 ? days.slice(-7) : days;
  const vals = range === 7 ? perDay.slice(-7) : perDay;
  const bySub = SUBJECTS.map((s) => ({ s, sec: data.rows.filter((r) => r.subject === s.id && slice.includes(r.day)).reduce((a, r) => a + r.seconds, 0) })).filter((x) => x.sec > 0).sort((a, b) => b.sec - a.sec);
  const sum = vals.reduce((a, b) => a + b, 0);
  const maxSub = Math.max(1, ...bySub.map((x) => x.sec));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {[["⏱️", fmtDuration(sum * 60), `Tổng ${range} ngày`], ["📆", fmtDuration((sum / range) * 60), "Trung bình / ngày"], ["🔥", `${data.streak} ngày`, "Chuỗi học liên tiếp"], ["🏁", fmtDuration(data.total), "Tổng từ trước tới nay"]].map(([i, v, l]) => <Card key={l}><div className="text-2xl">{i}</div><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-muted">{l}</div></Card>)}
      </div>
      <Card title="Biểu đồ giờ học" action={<div className="flex gap-1"><button className={`chip ${range === 7 ? "!bg-brand/50" : ""}`} onClick={() => setRange(7)}>Tuần</button><button className={`chip ${range === 30 ? "!bg-brand/50" : ""}`} onClick={() => setRange(30)}>Tháng</button></div>}>
        {range === 7 ? <Bars data={slice.map((d, i) => ({ label: DAY_NAMES[new Date(d + "T00:00:00").getDay()], value: Math.round(vals[i]) }))} unit="p" /> : <LineChart labels={slice.map((d) => d.slice(8))} series={[{ name: "Phút học", color: "#60a5fa", points: vals.map((v) => Math.round(v)) }]} />}
      </Card>
      <Card title="Theo môn">
        {bySub.length === 0 ? <p className="text-sm text-muted">Chưa có dữ liệu. Hãy bấm giờ học hoặc làm bài thi!</p> : <div className="space-y-2">{bySub.map((x) => <div key={x.s.id}><div className="mb-1 flex justify-between text-sm"><span>{x.s.emoji} {x.s.name}</span><b>{fmtDuration(x.sec)}</b></div><Progress value={(x.sec / maxSub) * 100} color={x.s.color} /></div>)}</div>}
      </Card>
    </div>
  );
}

function Goals() {
  const toast = useToast();
  const { data, loading, reload } = useLoad<{ goals: Goal[] }>("/api/schedule?goals=1");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", metric: "hours", subject: "all", target: 10, deadline: "" });
  async function add() {
    try { await post("/api/schedule", { action: "addGoal", ...f }); setOpen(false); reload(); toast("Đã thêm mục tiêu", "ok"); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  const unit = (m: string) => ({ hours: "giờ", score: "điểm TB", lessons: "bài học", exams: "đề thi" }[m] ?? "");
  return (
    <div>
      <div className="mb-3 flex justify-end"><button className="btn btn-primary" onClick={() => setOpen(true)}>＋ Mục tiêu mới</button></div>
      {loading ? <Spinner /> : !data || data.goals.length === 0 ? <Empty icon="🎯" title="Chưa có mục tiêu" hint="Đặt mục tiêu giờ học, điểm trung bình, số bài học hay số đề thi – tiến độ được tính tự động từ dữ liệu thật." /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.goals.map((g) => (
            <Card key={g.id}>
              <div className="flex items-start justify-between"><b>{g.title}</b><button className="text-bad" onClick={async () => { await post("/api/schedule", { action: "deleteGoal", id: g.id }); reload(); }}>✕</button></div>
              <div className="my-3 flex items-center gap-3"><Ring value={g.pct} size={84} stroke={9} /><div className="text-sm"><b>{g.current}</b> / {g.target} {unit(g.metric)}{g.subject !== "all" && <div className="text-xs text-muted">{subjectOf(g.subject).name}</div>}{g.deadline && <div className="text-xs text-muted">Hạn: {g.deadline}</div>}</div></div>
              {g.pct >= 100 && <span className="chip !bg-ok/30">🎉 Đã hoàn thành</span>}
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Mục tiêu mới">
        <div className="space-y-3">
          <Field label="Tên mục tiêu"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="VD: Học 20 giờ Toán trong tháng" /></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="Loại"><select className="select" value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })}><option value="hours">Số giờ học</option><option value="score">Điểm TB thi</option><option value="lessons">Bài học hoàn thành</option><option value="exams">Số đề thi</option></select></Field><Field label="Chỉ tiêu"><input className="input" type="number" min={1} value={f.target} onChange={(e) => setF({ ...f, target: Number(e.target.value) })} /></Field></div>
          <div className="grid grid-cols-2 gap-2"><Field label="Môn (giờ học)"><select className="select" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}><option value="all">Tất cả</option>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field><Field label="Hạn"><input className="input" type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field></div>
          <button className="btn btn-primary w-full" disabled={!f.title} onClick={add}>Lưu mục tiêu</button>
        </div>
      </Modal>
    </div>
  );
}

export default function SchedulePage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
