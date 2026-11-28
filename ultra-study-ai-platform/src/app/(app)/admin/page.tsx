"use client";
import { post, useLoad } from "@/components/api";
import { Card, ErrorBox, PageHead, Spinner, useToast } from "@/components/ui";

type D = { users: { id: number; name: string; email: string; role: string; xp: number; createdAt: string }[]; totals: Record<string, number> };

export default function AdminPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useLoad<D>("/api/admin");
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox msg={error || "Không có quyền"} />;
  async function setRole(id: number, role: string) {
    try { await post("/api/admin", { action: "setRole", id, role }); toast("Đã cập nhật vai trò", "ok"); reload(); } catch (e) { toast(e instanceof Error ? e.message : "Lỗi", "err"); }
  }
  const L: Record<string, string> = { users: "Người dùng", courses: "Khóa học", groups: "Nhóm", posts: "Bài viết", attempts: "Bài thi" };
  return (
    <div className="space-y-4">
      <PageHead title="Quản trị hệ thống" icon="🛡️" desc="Phân quyền: học sinh (student), giáo viên (teacher – tạo cuộc thi toàn hệ thống), quản trị viên (admin)." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{Object.entries(data.totals).map(([k, v]) => <Card key={k}><div className="text-2xl font-extrabold">{v}</div><div className="text-xs text-muted">{L[k] ?? k}</div></Card>)}</div>
      <Card title="Người dùng" pad={false}>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr><th className="p-3">Tên</th><th>Email</th><th>XP</th><th>Ngày tạo</th><th>Vai trò</th></tr></thead><tbody>{data.users.map((u) => <tr key={u.id} className="border-t border-line"><td className="p-3 font-semibold">{u.name}</td><td>{u.email}</td><td>{u.xp}</td><td>{new Date(u.createdAt).toLocaleDateString("vi-VN")}</td><td><select className="select !w-auto !py-1" value={u.role} onChange={(e) => setRole(u.id, e.target.value)}><option value="student">student</option><option value="teacher">teacher</option><option value="admin">admin</option></select></td></tr>)}</tbody></table></div>
      </Card>
    </div>
  );
}
