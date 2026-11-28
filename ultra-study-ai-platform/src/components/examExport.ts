import { api, esc, printHtml } from "./api";
import { buildVariant, type Q } from "@/lib/exam";
import { subjectOf } from "@/lib/subjects";

export async function exportExam(id: number, code: string, withAnswers: boolean) {
  const r = await api<{ exam: { title: string; subject: string; grade: number; durationMin: number; shuffleQuestions: boolean; shuffleOptions: boolean; questions: Q[] } }>(`/api/exams?id=${id}`);
  const ex = r.exam;
  const v = buildVariant(ex.questions, { code, shuffleQuestions: ex.shuffleQuestions, shuffleOptions: ex.shuffleOptions });
  const body = v
    .map((q, i) => `<div class="q"><b>Câu ${i + 1}.</b> ${esc(q.text).replace(/\n/g, "<br>")}${q.type === "mcq" ? `<div class="opts">${q.options.map((o, j) => `<div>${"ABCD"[j]}. ${esc(o)}</div>`).join("")}</div>` : `<div style="height:90px;border-bottom:1px dotted #999"></div>`}</div>`)
    .join("");
  const key = v.map((q, i) => `<div>Câu ${i + 1}: <b>${q.type === "mcq" ? "ABCD"[q.answer] : "Tự luận"}</b>${q.explanation ? ` — <span class="sol">${esc(q.explanation)}</span>` : ""}</div>`).join("");
  printHtml(
    `${ex.title} – Mã đề ${code}`,
    `<h1>${esc(ex.title)}</h1><div class="meta">Môn: ${esc(subjectOf(ex.subject).name)} • Lớp ${ex.grade} • Thời gian: ${ex.durationMin} phút • <b>Mã đề ${code}</b></div><div class="box">Họ và tên: ................................................ Lớp: ........ SBD: ........</div>${body}${withAnswers ? `<div style="page-break-before:always"><h1>Đáp án & lời giải – Mã đề ${code}</h1>${key}</div>` : ""}`,
  );
}
