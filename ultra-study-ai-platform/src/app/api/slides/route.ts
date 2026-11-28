import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { decks, type SlideData } from "@/db/schema";
import { authed, bad, body, num, query, str } from "@/lib/api";
import { aiSlides } from "@/lib/aiTasks";
import { checkBadges } from "@/lib/gamify";

export const GET = authed(async (req, user) => {
  const id = num(query(req).get("id"));
  if (id) {
    const [d] = await db.select().from(decks).where(and(eq(decks.id, id), eq(decks.userId, user.id)));
    if (!d) bad("Không tìm thấy bộ slide", 404);
    return { deck: d };
  }
  const rows = await db.select({ id: decks.id, title: decks.title, theme: decks.theme, slides: decks.slides, updatedAt: decks.updatedAt }).from(decks).where(eq(decks.userId, user.id)).orderBy(desc(decks.updatedAt));
  return { decks: rows.map((r) => ({ id: r.id, title: r.title, theme: r.theme, count: r.slides.length, first: r.slides[0]?.title ?? "", updatedAt: r.updatedAt })) };
});

function cleanSlides(raw: unknown): SlideData[] {
  if (!Array.isArray(raw)) return [];
  return (raw as SlideData[]).slice(0, 60).map((s) => ({
    layout: s.layout ?? "bullets",
    title: str(s.title, 200),
    bullets: Array.isArray(s.bullets) ? s.bullets.map((x) => str(x, 400)).slice(0, 12) : [],
    right: Array.isArray(s.right) ? s.right.map((x) => str(x, 400)).slice(0, 8) : undefined,
    notes: s.notes ? str(s.notes, 2000) : undefined,
    chart: s.chart && Array.isArray(s.chart.labels) ? { kind: s.chart.kind ?? "bar", labels: s.chart.labels.map((l) => str(l, 40)).slice(0, 12), values: s.chart.values.map((v) => Number(v) || 0).slice(0, 12) } : undefined,
    mind: s.mind ? { center: str(s.mind.center, 80), branches: (s.mind.branches ?? []).slice(0, 8).map((br) => ({ label: str(br.label, 60), children: (br.children ?? []).map((c) => str(c, 60)).slice(0, 6) })) } : undefined,
    image: s.image ? str(s.image, 400_000) : undefined,
    transition: s.transition ?? "fade",
  }));
}

export const POST = authed(async (req, user) => {
  const b = await body(req);
  const action = str(b.action, 20);
  if (action === "generate") {
    const topic = str(b.topic, 200);
    if (!topic) bad("Hãy nhập chủ đề");
    const r = await aiSlides(topic, str(b.source, 40_000) || undefined, Math.min(Math.max(num(b.count, 8), 4), 20));
    const [d] = await db.insert(decks).values({ userId: user.id, title: topic, theme: str(b.theme, 20) || "neon", slides: r.slides }).returning({ id: decks.id });
    await checkBadges(user.id);
    return { id: d.id, engine: r.engine };
  }
  if (action === "save") {
    const id = num(b.id);
    const slides = cleanSlides(b.slides);
    if (slides.length === 0) bad("Bộ slide trống");
    await db.update(decks).set({ title: str(b.title, 200) || "Bài giảng", theme: str(b.theme, 20) || "neon", slides, updatedAt: new Date() }).where(and(eq(decks.id, id), eq(decks.userId, user.id)));
    return { ok: true };
  }
  if (action === "delete") {
    await db.delete(decks).where(and(eq(decks.id, num(b.id)), eq(decks.userId, user.id)));
    return { ok: true };
  }
  return bad("Hành động không hợp lệ");
});
