"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, post, timeAgo } from "./api";
import { useTimer } from "./Timer";
import { Avatar, useToast } from "./ui";

export type ShellUser = { id: number; name: string; email: string; role: string; avatar: string; xp: number; grade: number; theme: string };

const NAV: { href: string; label: string; icon: string; mobile?: boolean }[] = [
  { href: "/dashboard", label: "Trang chủ", icon: "🏠", mobile: true },
  { href: "/courses", label: "Khóa học", icon: "🎓", mobile: true },
  { href: "/search", label: "Tìm kiếm AI", icon: "🔎" },
  { href: "/exams", label: "Trộn đề thi", icon: "📝", mobile: true },
  { href: "/tutor", label: "Gia sư AI", icon: "🤖", mobile: true },
  { href: "/lab", label: "Mô phỏng 3D", icon: "🧊" },
  { href: "/slides", label: "Tạo Slide AI", icon: "🖥️" },
  { href: "/schedule", label: "Lịch học & Timer", icon: "🗓️" },
  { href: "/community", label: "Cộng đồng", icon: "👥", mobile: true },
  { href: "/analytics", label: "Thống kê", icon: "📊" },
  { href: "/tools", label: "Công cụ & Huy hiệu", icon: "🧰" },
  { href: "/library", label: "Kho tài liệu", icon: "🗃️" },
  { href: "/settings", label: "Cài đặt", icon: "⚙️" },
];

type Notif = { id: number; title: string; body: string; link: string; read: boolean; createdAt: string };

export function applyTheme(t: string) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem("uda-theme", t);
}

export default function Shell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const T = useTimer();
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [theme, setTheme] = useState(user.theme);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("uda-theme") ?? user.theme;
    setTheme(saved);
    applyTheme(saved);
  }, [user.theme]);

  useEffect(() => setDrawer(false), [path]);

  const poll = useCallback(async () => {
    try {
      const u = await api<{ unread: number }>("/api/me?what=unread");
      setUnread(u.unread);
      const d = await api<{ due: { id: number; title: string }[] }>("/api/schedule?due=1");
      for (const e of d.due) {
        toast(`⏰ Sắp đến giờ học: ${e.title}`, "info");
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("Ultra Study AI", { body: `Sắp đến giờ học: ${e.title}` });
      }
      if (d.due.length) setUnread((n) => n + d.due.length);
    } catch {}
  }, [toast]);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 60_000);
    return () => clearInterval(id);
  }, [poll]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  async function openNotifs() {
    setMenuOpen(false);
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      const d = await api<{ notifications: Notif[]; unread: number }>("/api/me?what=notifications").catch(() => null);
      if (d) {
        setNotifs(d.notifications);
        setUnread(d.unread);
      }
    }
  }
  async function readAll() {
    await post("/api/me", { action: "markRead" });
    setNotifs((n) => n.map((x) => ({ ...x, read: true })));
    setUnread(0);
  }
  function submitSearch(e: FormEvent) {
    e.preventDefault();
    if (q.trim().length > 1) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }
  async function toggleTheme() {
    const n = theme === "dark" ? "light" : "dark";
    setTheme(n);
    applyTheme(n);
    post("/api/me", { action: "updateProfile", theme: n }).catch(() => {});
  }
  async function logout() {
    await post("/api/auth", { action: "logout" });
    router.push("/login");
    router.refresh();
  }
  async function invite() {
    const url = window.location.origin;
    const text = "Học cùng mình trên Ultra Study AI – nền tảng học tập, thi thử và gia sư AI!";
    try {
      if (navigator.share) await navigator.share({ title: "Ultra Study AI", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast("Đã sao chép liên kết mời bạn bè", "ok");
      }
    } catch {}
  }

  const active = (href: string) => path === href || (href !== "/dashboard" && path.startsWith(href));
  const NavList = (
    <nav className="flex flex-col gap-1" aria-label="Điều hướng chính">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active(n.href) ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-600/30" : "text-muted hover:bg-soft hover:text-ink"}`}>
          <span className="text-lg">{n.icon}</span>
          {n.label}
        </Link>
      ))}
      {user.role === "admin" && (
        <Link href="/admin" className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active("/admin") ? "bg-brand2 text-white" : "text-muted hover:bg-soft"}`}>
          <span className="text-lg">🛡️</span>Quản trị
        </Link>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen">
      {/* Sidebar desktop */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-3 overflow-y-auto border-r border-line bg-panel p-4 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="flex items-center gap-3 px-1 pb-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-2xl shadow-lg shadow-violet-600/40">🎓</span>
          <span>
            <span className="block text-lg font-extrabold leading-tight text-grad">Ultra Study AI</span>
            <span className="block text-[11px] text-muted">Học thông minh – Thi dễ dàng</span>
          </span>
        </Link>
        {NavList}
        <div className="mt-auto space-y-3">
          <div className="glass-flat relative overflow-hidden p-3">
            <div className="text-sm font-bold">🚀 Học hôm nay<br />Vững tương lai</div>
            <p className="mt-1 text-xs text-muted">Mời bạn bè cùng học, cùng lên bảng xếp hạng.</p>
            <button className="btn btn-primary btn-sm mt-2 w-full" onClick={invite}>Mời bạn bè →</button>
          </div>
          <div className="px-1 text-xs text-muted">⭐ {user.xp} XP</div>
        </div>
      </aside>

      {/* Drawer mobile */}
      {drawer && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-black/60" />
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-line p-4" style={{ background: "var(--panel-solid)" }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 text-lg font-extrabold text-grad">Ultra Study AI</div>
            {NavList}
            <button className="btn btn-primary mt-4 w-full" onClick={invite}>Mời bạn bè →</button>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-40 flex items-center gap-2 border-b border-line bg-panel px-3 py-2.5 backdrop-blur-xl sm:gap-3 sm:px-5" ref={popRef}>
          <button className="btn btn-sm lg:hidden" onClick={() => setDrawer(true)} aria-label="Mở menu">☰</button>
          <form onSubmit={submitSearch} className="relative min-w-0 flex-1">
            <input className="input !rounded-full !py-2 !pl-10" placeholder="Tìm bài giảng, đề thi, tài liệu… (vd: Đề thi cuối kì 1 Toán 11)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm kiếm" />
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">🔎</span>
          </form>

          <Link href="/schedule" className="hidden items-center gap-2 rounded-full border border-line bg-soft px-3 py-1.5 text-sm font-bold tabular-nums sm:flex" title="Đồng hồ học tập">
            <span className={T.st.running ? "animate-pulse text-ok" : "text-muted"}>●</span>
            {T.display}
          </Link>
          {T.st.running ? (
            <button className="btn btn-sm hidden sm:inline-flex" onClick={T.pause} aria-label="Tạm dừng timer">⏸</button>
          ) : (
            <button className="btn btn-sm hidden sm:inline-flex" onClick={T.start} aria-label="Bắt đầu timer">▶</button>
          )}

          <div className="relative">
            <button className="btn btn-sm relative" onClick={openNotifs} aria-label="Thông báo">
              🔔
              {unread > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-bad px-1.5 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
            </button>
            {notifOpen && (
              <div className="glass absolute right-0 top-11 w-[min(92vw,360px)] p-3" style={{ background: "var(--panel-solid)" }}>
                <div className="mb-2 flex items-center justify-between">
                  <b>Thông báo</b>
                  <button className="text-xs text-neon" onClick={readAll}>Đánh dấu đã đọc</button>
                </div>
                <div className="max-h-80 space-y-1 overflow-y-auto">
                  {notifs.length === 0 && <div className="p-4 text-center text-sm text-muted">Chưa có thông báo</div>}
                  {notifs.map((n) => (
                    <Link key={n.id} href={n.link || "#"} onClick={() => setNotifOpen(false)} className={`block rounded-xl p-2.5 text-sm hover:bg-soft ${n.read ? "opacity-60" : ""}`}>
                      <div className="font-semibold">{n.title}</div>
                      {n.body && <div className="text-xs text-muted">{n.body}</div>}
                      <div className="mt-0.5 text-[10px] text-muted">{timeAgo(n.createdAt)}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button className="btn btn-sm" onClick={toggleTheme} aria-label="Đổi giao diện sáng/tối" title="Sáng / Tối">{theme === "dark" ? "☀️" : "🌙"}</button>

          <div className="relative">
            <button className="flex items-center gap-2 rounded-full border border-line bg-soft py-1 pl-1 pr-3" onClick={() => { setMenuOpen(!menuOpen); setNotifOpen(false); }} aria-label="Tài khoản">
              <Avatar name={user.name} color={user.avatar} size={30} />
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-sm font-bold">{user.name}</span>
                <span className="block text-[10px] text-muted">{user.role === "teacher" ? "Giáo viên" : user.role === "admin" ? "Quản trị" : `Học sinh lớp ${user.grade}`}</span>
              </span>
            </button>
            {menuOpen && (
              <div className="glass absolute right-0 top-12 w-52 p-2" style={{ background: "var(--panel-solid)" }}>
                <Link href={`/community/profile/${user.id}`} className="block rounded-lg px-3 py-2 text-sm hover:bg-soft" onClick={() => setMenuOpen(false)}>👤 Trang cá nhân</Link>
                <Link href="/settings" className="block rounded-lg px-3 py-2 text-sm hover:bg-soft" onClick={() => setMenuOpen(false)}>⚙️ Cài đặt</Link>
                <button className="block w-full rounded-lg px-3 py-2 text-left text-sm text-bad hover:bg-soft" onClick={logout}>🚪 Đăng xuất</button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] p-3 pb-24 sm:p-5 lg:pb-8">{children}</main>
      </div>

      {/* Bottom nav mobile */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-line bg-panel px-1 py-1.5 backdrop-blur-xl lg:hidden" aria-label="Điều hướng nhanh">
        {NAV.filter((n) => n.mobile).map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-1 flex-col items-center rounded-xl py-1 text-[10px] font-semibold ${active(n.href) ? "text-neon" : "text-muted"}`}>
            <span className="text-xl">{n.icon}</span>
            {n.label.split(" ").slice(0, 2).join(" ")}
          </Link>
        ))}
      </nav>
    </div>
  );
}
