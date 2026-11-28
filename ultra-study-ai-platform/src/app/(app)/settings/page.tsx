"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { post, useLoad } from "@/components/api";
import { applyTheme } from "@/components/Shell";
import { Avatar, Card, Field, PageHead, Spinner, useToast } from "@/components/ui";

type Me = { user: { name: string; email: string; bio: string; grade: number; theme: string; avatar: string; dailyGoalMin: number; role: string } | null; ai: boolean };
const COLORS = ["#6d5dfc", "#3b82f6", "#22d3ee", "#ec4899", "#f59e0b", "#10b981"];

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const { data, loading } = useLoad<Me>("/api/auth");
  const [f, setF] = useState({ name: "", bio: "", grade: 11, theme: "dark", avatar: "#6d5dfc", dailyGoalMin: 120 });
  const [pw, setPw] = useState({ current: "", next: "" });
  useEffect(() => {
    if (data?.user) setF({ name: data.user.name, bio: data.user.bio, grade: data.user.grade, theme: data.user.theme, avatar: data.user.avatar, dailyGoalMin: data.user.dailyGoalMin });
  }, [data]);
  if (loading || !data?.user) return <Spinner />;
  async function save() {
    try { await post("/api/me", { action: "updateProfile", ...f }); applyTheme(f.theme); toast("Đã lưu hồ sơ", "ok"); router.refresh(); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  async function changePw() {
    try { await post("/api/me", { action: "changePassword", ...pw }); setPw({ current: "", next: "" }); toast("Đã đổi mật khẩu", "ok"); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Cài đặt" icon="⚙️" />
      <Card title="Hồ sơ">
        <div className="mb-4 flex items-center gap-4"><Avatar name={f.name || "?"} color={f.avatar} size={64} /><div className="flex gap-2">{COLORS.map((c) => <button key={c} onClick={() => setF({ ...f, avatar: c })} className="h-7 w-7 rounded-full border-2" style={{ background: c, borderColor: f.avatar === c ? "#fff" : "transparent" }} aria-label="Màu avatar" />)}</div></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Họ và tên"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><input className="input" value={data.user.email} disabled /></Field>
          <Field label="Lớp"><select className="select" value={f.grade} onChange={(e) => setF({ ...f, grade: Number(e.target.value) })}>{[10, 11, 12].map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></Field>
          <Field label="Mục tiêu học mỗi ngày (phút)"><input className="input" type="number" min={10} max={720} value={f.dailyGoalMin} onChange={(e) => setF({ ...f, dailyGoalMin: Number(e.target.value) })} /></Field>
          <div className="sm:col-span-2"><Field label="Giới thiệu"><textarea className="textarea" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field></div>
          <Field label="Giao diện"><div className="flex gap-2">{[["dark", "🌙 Tối"], ["light", "☀️ Sáng"]].map(([k, l]) => <button key={k} className={`btn flex-1 ${f.theme === k ? "btn-primary" : ""}`} onClick={() => { setF({ ...f, theme: k }); applyTheme(k); }}>{l}</button>)}</div></Field>
        </div>
        <button className="btn btn-primary mt-4" onClick={save}>💾 Lưu thay đổi</button>
      </Card>
      <Card title="Đổi mật khẩu">
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Mật khẩu hiện tại"><input className="input" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></Field><Field label="Mật khẩu mới (≥ 8 ký tự)"><input className="input" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></Field></div>
        <button className="btn mt-3" disabled={!pw.current || pw.next.length < 8} onClick={changePw}>🔑 Đổi mật khẩu</button>
      </Card>
      <Card title="Trạng thái hệ thống AI">
        <p className="text-sm">{data.ai ? "🟢 Đã cấu hình AI (AI_API_KEY). Gia sư, soạn đề, slide và chấm tự luận dùng mô hình AI." : "🟡 Chưa cấu hình AI_API_KEY – hệ thống chạy bằng bộ máy ngoại tuyến (giải toán, kho kiến thức, tạo câu hỏi/flashcard/slide từ văn bản)."}</p>
        <p className="mt-2 text-xs text-muted">Quản trị viên đặt biến môi trường <code>AI_API_KEY</code>, <code>AI_BASE_URL</code> (mặc định OpenAI) và <code>AI_MODEL</code> để bật AI. Xem README.</p>
      </Card>
    </div>
  );
}
