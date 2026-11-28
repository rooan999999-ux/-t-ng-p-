"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { post } from "@/components/api";
import { ErrorBox, Field } from "@/components/ui";

function Form() {
  const router = useRouter();
  const sp = useSearchParams();
  const [mode, setMode] = useState<"login" | "register">(sp.get("mode") === "register" ? "register" : "login");
  const [f, setF] = useState({ name: "", email: "", password: "", grade: "11", role: "student" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await post("/api/auth", { action: mode, ...f });
      router.push("/dashboard");
      router.refresh();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Lỗi");
      setBusy(false);
    }
  }

  return (
    <div className="glass w-full max-w-md p-6 anim-in">
      <Link href="/" className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-2xl">🎓</span>
        <span>
          <span className="block text-xl font-extrabold text-grad">Ultra Study AI</span>
          <span className="block text-xs text-muted">Học thông minh – Thi dễ dàng – Vươn tới ước mơ</span>
        </span>
      </Link>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-line bg-soft p-1">
        {(["login", "register"] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setErr(""); }} className={`rounded-lg py-2 text-sm font-bold ${mode === m ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white" : "text-muted"}`}>
            {m === "login" ? "Đăng nhập" : "Đăng ký"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <Field label="Họ và tên">
            <input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
          </Field>
        )}
        <Field label="Email">
          <input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
        </Field>
        <Field label="Mật khẩu" hint={mode === "register" ? "Tối thiểu 8 ký tự" : undefined}>
          <input className="input" type="password" required minLength={mode === "register" ? 8 : 1} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </Field>
        {mode === "register" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Lớp">
              <select className="select" value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}>
                {[10, 11, 12].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
              </select>
            </Field>
            <Field label="Vai trò">
              <select className="select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                <option value="student">Học sinh</option>
                <option value="teacher">Giáo viên</option>
              </select>
            </Field>
          </div>
        )}
        <ErrorBox msg={err} />
        <button className="btn btn-primary w-full !py-3" disabled={busy}>{busy ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}</button>
      </form>
      <p className="mt-4 text-center text-xs text-muted">Mật khẩu được băm bằng scrypt. Phiên đăng nhập dùng cookie HttpOnly.</p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Suspense fallback={null}>
        <Form />
      </Suspense>
    </main>
  );
}
