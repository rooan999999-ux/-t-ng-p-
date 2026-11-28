import { NextResponse } from "next/server";
import { getUser, type SafeUser } from "./auth";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Handler = (req: Request, user: SafeUser) => Promise<unknown>;

/** Bọc route handler: yêu cầu đăng nhập, bắt lỗi, trả JSON. */
export function authed(handler: Handler) {
  return async (req: Request): Promise<Response> => {
    try {
      const user = await getUser();
      if (!user) throw new HttpError(401, "Bạn cần đăng nhập");
      const data = await handler(req, user);
      if (data instanceof Response) return data;
      return NextResponse.json(data ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function open(handler: (req: Request) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    try {
      const data = await handler(req);
      if (data instanceof Response) return data;
      return NextResponse.json(data ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error("[api]", e);
  return NextResponse.json({ error: "Lỗi máy chủ, vui lòng thử lại" }, { status: 500 });
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Dữ liệu gửi lên không hợp lệ");
  }
}

export function str(v: unknown, max = 5000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function num(v: unknown, def = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

export function query(req: Request): URLSearchParams {
  return new URL(req.url).searchParams;
}

export function bad(msg: string, status = 400): never {
  throw new HttpError(status, msg);
}
