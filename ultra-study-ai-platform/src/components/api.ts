"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { ...(init?.headers ?? {}) } });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || "Đã có lỗi xảy ra");
  return j;
}

export function post<T = Record<string, unknown>>(url: string, data: Record<string, unknown>): Promise<T> {
  return api<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
}

export function useLoad<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(url));
  const urlRef = useRef(url);
  urlRef.current = url;
  const reload = useCallback(async () => {
    const u = urlRef.current;
    if (!u) return;
    try {
      const d = await api<T>(u);
      if (urlRef.current === u) {
        setData(d);
        setError("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (!url) return;
    setLoading(true);
    reload();
  }, [url, reload]);
  return { data, error, loading, reload, setData };
}

export function todayKey(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function timeAgo(d: string | Date): string {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} ngày trước`;
  return new Date(d).toLocaleDateString("vi-VN");
}

export function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function download(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** In ra PDF qua hộp thoại in của trình duyệt (chọn "Lưu dưới dạng PDF"). */
export function printHtml(title: string, bodyHtml: string, css = "") {
  const w = window.open("", "_blank");
  if (!w) {
    alert("Trình duyệt đã chặn cửa sổ bật lên – hãy cho phép để xuất PDF.");
    return;
  }
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${title.replace(/</g, "&lt;")}</title><style>
  body{font-family:"Times New Roman",serif;color:#111;margin:28px;line-height:1.5}
  h1{font-size:20px;text-align:center;margin:0 0 4px} .meta{text-align:center;color:#444;margin-bottom:16px;font-size:13px}
  .q{margin:12px 0;page-break-inside:avoid} .opts{display:grid;grid-template-columns:1fr 1fr;gap:2px 20px;margin-left:18px}
  .sol{color:#064;font-size:13px;margin-left:18px} .box{border:1px solid #444;padding:6px 10px;margin-bottom:12px;font-size:13px}
  ${css}</style></head><body>${bodyHtml}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`);
  w.document.close();
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
