import dns from "node:dns/promises";
import net from "node:net";

/* ───────── Phân tích câu truy vấn học tập ───────── */
export type ParsedQuery = {
  raw: string;
  type: "exam" | "lecture" | "video" | "book" | "exercise" | "solution" | "any";
  subject: string | null;
  grade: number | null;
  year: string | null;
  term: string | null;
  summary: string[];
};

const SUBJECT_KEYS: [string, RegExp][] = [
  ["toan", /\btoán\b|\btoan\b|math/i],
  ["ly", /vật lý|vật lí|\blý\b|\bly\b|physics/i],
  ["hoa", /hóa|\bhoa\b|chemistry/i],
  ["sinh", /sinh học|\bsinh\b|biology/i],
  ["van", /ngữ văn|\bvăn\b|literature/i],
  ["anh", /tiếng anh|\banh\b|english/i],
  ["su", /lịch sử|\bsử\b/i],
  ["dia", /địa lý|địa lí|\bđịa\b/i],
  ["tin", /tin học/i],
];
const SUBJECT_NAME: Record<string, string> = { toan: "Toán", ly: "Vật lý", hoa: "Hóa học", sinh: "Sinh học", van: "Ngữ văn", anh: "Tiếng Anh", su: "Lịch sử", dia: "Địa lý", tin: "Tin học" };

export function parseQuery(q: string): ParsedQuery {
  const low = q.toLowerCase();
  let type: ParsedQuery["type"] = "any";
  if (/đề (thi|kiểm tra|cuối|giữa|tham khảo|minh họa)|tốt nghiệp|thi thử|\bđề\b/.test(low)) type = "exam";
  else if (/video|clip|youtube/.test(low)) type = "video";
  else if (/bài giảng|giảng|lecture/.test(low)) type = "lecture";
  else if (/sách|giáo trình|tham khảo|ebook/.test(low)) type = "book";
  else if (/bài tập|chương|chuyên đề/.test(low)) type = "exercise";
  else if (/lời giải|hướng dẫn|đáp án|giải chi tiết/.test(low)) type = "solution";
  const subject = SUBJECT_KEYS.find(([, re]) => re.test(q))?.[0] ?? null;
  let grade: number | null = null;
  const g = low.match(/lớp\s*(10|11|12)|\b(10|11|12)\b/);
  if (g) grade = Number(g[1] ?? g[2]);
  const y = low.match(/(20\d\d)(?:\s*[-–]\s*(20\d\d))?/);
  const year = y ? (y[2] ? `${y[1]}-${y[2]}` : y[1]) : null;
  let term: string | null = null;
  if (/giữa (kỳ|kì|hk|học kỳ)\s*(1|2)?/.test(low)) term = "Giữa kỳ " + (low.match(/giữa (?:kỳ|kì|hk|học kỳ)\s*(1|2)/)?.[1] ?? "");
  else if (/cuối (kỳ|kì|hk|học kỳ)\s*(1|2)?/.test(low)) term = "Cuối kỳ " + (low.match(/cuối (?:kỳ|kì|hk|học kỳ)\s*(1|2)/)?.[1] ?? "");
  else if (/tốt nghiệp|thpt quốc gia|thi thử/.test(low)) term = "Tốt nghiệp THPT";
  const summary: string[] = [];
  const TN: Record<string, string> = { exam: "Đề thi", lecture: "Bài giảng", video: "Video", book: "Sách / tài liệu", exercise: "Bài tập", solution: "Lời giải", any: "Tài liệu" };
  summary.push(TN[type]);
  if (subject) summary.push(SUBJECT_NAME[subject]);
  if (grade) summary.push("Lớp " + grade);
  if (term) summary.push(term.trim());
  if (year) summary.push("Năm " + year);
  return { raw: q, type, subject, grade, year, term, summary };
}

export type SearchItem = {
  id: string;
  title: string;
  url: string;
  source: string;
  kind: "link" | "video" | "book" | "pdf" | "text";
  snippet: string;
  license: string;
  live: boolean;
};

const enc = encodeURIComponent;

export function curatedSources(p: ParsedQuery): SearchItem[] {
  const q = p.raw;
  const sites: [string, string, string, SearchItem["kind"]][] = [
    ["Bộ GD&ĐT (moet.gov.vn)", "moet.gov.vn", "Nguồn chính thức: đề minh họa, đề thi, chương trình", "link"],
    ["Thư viện Học liệu", "thuvienhoclieu.com", "Đề thi, giáo án, tài liệu chia sẻ công khai", "link"],
    ["VietJack", "vietjack.com", "Lý thuyết, bài tập và lời giải theo chương", "link"],
    ["Loigiaihay", "loigiaihay.com", "Lời giải sách giáo khoa và đề kiểm tra", "link"],
    ["HOC247", "hoc247.net", "Bài giảng, đề thi và đáp án", "link"],
    ["OLM", "olm.vn", "Bài giảng và luyện tập trực tuyến", "link"],
    ["Tailieu.vn", "tailieu.vn", "Kho tài liệu được người dùng chia sẻ", "link"],
  ];
  const items: SearchItem[] = sites.map(([name, site, desc, kind]) => ({
    id: "site:" + site,
    title: `${q} – ${name}`,
    url: `https://www.google.com/search?q=${enc(q + " site:" + site)}`,
    source: name,
    kind,
    snippet: desc + ". Mở kết quả tìm kiếm trên trang gốc.",
    license: "Theo điều khoản của trang nguồn",
    live: false,
  }));
  items.push({ id: "pdf:any", title: `${q} (tệp PDF)`, url: `https://www.google.com/search?q=${enc(q + " filetype:pdf")}`, source: "Tìm tệp PDF công khai", kind: "pdf", snippet: "Tìm các tệp PDF được công bố công khai trên Internet.", license: "Theo trang nguồn", live: false });
  items.push({ id: "yt", title: `Video: ${q}`, url: `https://www.youtube.com/results?search_query=${enc(q + (p.type === "any" ? " bài giảng" : ""))}`, source: "YouTube", kind: "video", snippet: "Video bài giảng từ các kênh giáo dục.", license: "Theo từng kênh", live: false });
  items.push({ id: "khan", title: `Khan Academy: ${q}`, url: `https://www.khanacademy.org/search?page_search_query=${enc(q)}`, source: "Khan Academy", kind: "video", snippet: "Bài giảng và bài tập miễn phí (CC BY-NC-SA).", license: "CC BY-NC-SA", live: false });
  return items;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "UltraStudyAI/1.0 (educational search)" } });
    clearTimeout(t);
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export async function liveSearch(p: ParsedQuery): Promise<SearchItem[]> {
  const term = [p.subject ? SUBJECT_NAME[p.subject] : "", p.raw.replace(/đề thi|lớp \d+|cuối kỳ \d?|giữa kỳ \d?/gi, "")].join(" ").trim() || p.raw;
  const [wiki, ol, arch] = await Promise.all([
    getJson<{ query?: { search?: { title: string; snippet: string; pageid: number }[] } }>(`https://vi.wikipedia.org/w/api.php?action=query&list=search&srsearch=${enc(term)}&format=json&srlimit=4&utf8=1`),
    getJson<{ docs?: { title: string; key: string; author_name?: string[]; first_publish_year?: number }[] }>(`https://openlibrary.org/search.json?q=${enc(p.raw)}&limit=4&fields=title,key,author_name,first_publish_year`),
    getJson<{ response?: { docs?: { identifier: string; title?: string; description?: string | string[]; licenseurl?: string }[] } }>(`https://archive.org/advancedsearch.php?q=${enc(p.raw + " AND mediatype:(texts OR movies)")}&fl[]=identifier&fl[]=title&fl[]=description&fl[]=licenseurl&rows=4&output=json`),
  ]);
  const out: SearchItem[] = [];
  wiki?.query?.search?.forEach((w) =>
    out.push({ id: "wiki:" + w.pageid, title: w.title, url: `https://vi.wikipedia.org/?curid=${w.pageid}`, source: "Wikipedia tiếng Việt", kind: "text", snippet: w.snippet.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"') + "…", license: "CC BY-SA 4.0", live: true }),
  );
  ol?.docs?.forEach((d) =>
    out.push({ id: "ol:" + d.key, title: d.title, url: `https://openlibrary.org${d.key}`, source: "Open Library", kind: "book", snippet: `${d.author_name?.slice(0, 2).join(", ") ?? "Không rõ tác giả"}${d.first_publish_year ? " • " + d.first_publish_year : ""}`, license: "Theo thông tin sách", live: true }),
  );
  arch?.response?.docs?.forEach((d) => {
    const desc = Array.isArray(d.description) ? d.description[0] : d.description;
    out.push({ id: "ia:" + d.identifier, title: d.title ?? d.identifier, url: `https://archive.org/details/${d.identifier}`, source: "Internet Archive", kind: "book", snippet: (desc ?? "").replace(/<[^>]+>/g, "").slice(0, 200), license: d.licenseurl ? "Xem giấy phép: " + d.licenseurl : "Theo trang nguồn", live: true });
  });
  return out;
}

/* ───────── Tải nội dung công khai một cách an toàn ───────── */
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const l = ip.toLowerCase();
  return l === "::1" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80") || l.startsWith("::ffff:127.") || l === "::";
}

export async function assertPublicUrl(u: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    throw new Error("Liên kết không hợp lệ");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Chỉ hỗ trợ liên kết http/https");
  if (url.hostname === "localhost" || url.hostname.endsWith(".local") || url.hostname.endsWith(".internal")) throw new Error("Không cho phép địa chỉ nội bộ");
  if (net.isIP(url.hostname)) {
    if (isPrivateIp(url.hostname)) throw new Error("Không cho phép địa chỉ nội bộ");
  } else {
    const addrs = await dns.lookup(url.hostname, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error("Không cho phép địa chỉ nội bộ");
  }
  return url;
}

export async function robotsAllows(url: URL): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(`${url.origin}/robots.txt`, { signal: ctrl.signal, headers: { "User-Agent": "UltraStudyAI" } });
    clearTimeout(t);
    if (!r.ok) return true;
    const lines = (await r.text()).split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
    let applies = false;
    let best: { len: number; allow: boolean } = { len: -1, allow: true };
    for (const l of lines) {
      const m = l.match(/^([a-zA-Z-]+)\s*:\s*(.*)$/);
      if (!m) continue;
      const k = m[1].toLowerCase();
      if (k === "user-agent") applies = m[2] === "*" || /ultrastudy/i.test(m[2]);
      else if (applies && (k === "disallow" || k === "allow") && m[2]) {
        const path = url.pathname + url.search;
        if (path.startsWith(m[2]) && m[2].length > best.len) best = { len: m[2].length, allow: k === "allow" };
      }
    }
    return best.allow;
  } catch {
    return true;
  }
}

export async function safeFetch(u: string): Promise<{ buf: Buffer; contentType: string; finalUrl: string }> {
  let current = u;
  for (let hop = 0; hop < 4; hop++) {
    const url = await assertPublicUrl(current);
    if (!(await robotsAllows(url))) throw new Error("Trang này không cho phép tải tự động (robots.txt). Hãy mở liên kết gốc để đọc.");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10_000);
    const r = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "UltraStudyAI/1.0 (+educational import)" } });
    clearTimeout(t);
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      current = new URL(r.headers.get("location")!, url).toString();
      continue;
    }
    if (!r.ok) throw new Error(`Trang nguồn trả về lỗi ${r.status}`);
    const len = Number(r.headers.get("content-length") ?? 0);
    if (len > 12 * 1024 * 1024) throw new Error("Tệp quá lớn (tối đa 12MB)");
    const ab = await r.arrayBuffer();
    if (ab.byteLength > 12 * 1024 * 1024) throw new Error("Tệp quá lớn (tối đa 12MB)");
    return { buf: Buffer.from(ab), contentType: r.headers.get("content-type") ?? "", finalUrl: current };
  }
  throw new Error("Quá nhiều lần chuyển hướng");
}
