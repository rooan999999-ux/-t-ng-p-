import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

/* ───────────── Người dùng & phiên đăng nhập ───────────── */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("student"), // student | teacher | admin
    grade: integer("grade").notNull().default(11),
    bio: text("bio").notNull().default(""),
    avatar: text("avatar").notNull().default("#6d5dfc"),
    xp: integer("xp").notNull().default(0),
    vip: boolean("vip").notNull().default(false),
    theme: text("theme").notNull().default("dark"),
    dailyGoalMin: integer("daily_goal_min").notNull().default(120),
    seeded: boolean("seeded").notNull().default(false),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)],
);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256(token)
  userId: integer("user_id").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").defaultNow().notNull(),
});

/* ───────────── Khóa học / bài học ───────────── */
export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    subject: text("subject").notNull(),
    grade: integer("grade").notNull().default(11),
    description: text("description").notNull().default(""),
    tagline: text("tagline").notNull().default(""),
    template: text("template"),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("courses_user_idx").on(t.userId)],
);

export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id").notNull(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    videoUrl: text("video_url").notNull().default(""),
    position: integer("position").notNull().default(0),
    completed: boolean("completed").notNull().default(false),
    favorite: boolean("favorite").notNull().default(false),
    note: text("note").notNull().default(""),
    progress: integer("progress").notNull().default(0), // 0-100 vị trí đã học
    updatedAt: ts("updated_at").defaultNow().notNull(),
  },
  (t) => [index("lessons_course_idx").on(t.courseId), index("lessons_user_idx").on(t.userId)],
);

/* ───────────── Kho tài liệu ───────────── */
export const documents = pgTable(
  "documents",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("text"), // pdf | docx | pptx | link | text | video | book
    subject: text("subject").notNull().default("khac"),
    grade: integer("grade"),
    sourceUrl: text("source_url").notNull().default(""),
    sourceName: text("source_name").notNull().default(""),
    license: text("license").notNull().default(""),
    snippet: text("snippet").notNull().default(""),
    content: text("content").notNull().default(""),
    shared: boolean("shared").notNull().default(false),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("documents_user_idx").on(t.userId)],
);

/* ───────────── Ngân hàng câu hỏi, đề thi, bài làm ───────────── */
export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    subject: text("subject").notNull().default("toan"),
    grade: integer("grade").notNull().default(11),
    topic: text("topic").notNull().default(""),
    level: text("level").notNull().default("th"), // nb | th | vd | vdc
    type: text("type").notNull().default("mcq"), // mcq | essay
    text: text("text").notNull(),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    answer: integer("answer").notNull().default(0),
    explanation: text("explanation").notNull().default(""),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("questions_user_idx").on(t.userId)],
);

export type StoredQuestion = {
  text: string;
  options: string[];
  answer: number;
  explanation: string;
  level: string;
  type: "mcq" | "essay";
  topic: string;
  subject: string;
  points?: number;
};

export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    subject: text("subject").notNull().default("toan"),
    grade: integer("grade").notNull().default(11),
    durationMin: integer("duration_min").notNull().default(45),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
    shuffleOptions: boolean("shuffle_options").notNull().default(true),
    codes: jsonb("codes").$type<string[]>().notNull().default([]),
    questions: jsonb("questions").$type<StoredQuestion[]>().notNull().default([]),
    shared: boolean("shared").notNull().default(false),
    plays: integer("plays").notNull().default(0),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("exams_user_idx").on(t.userId)],
);

export type AttemptItem = StoredQuestion & { orig: number };
export type AttemptResultItem = {
  orig: number;
  topic: string;
  subject: string;
  level: string;
  type: string;
  correct: boolean;
  score: number; // 0..1
  feedback?: string;
};

export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    examId: integer("exam_id").notNull(),
    code: text("code").notNull(),
    variant: jsonb("variant").$type<AttemptItem[]>().notNull(),
    answers: jsonb("answers").$type<Record<string, number | string>>().notNull().default({}),
    status: text("status").notNull().default("running"), // running | submitted
    score: real("score"),
    result: jsonb("result").$type<AttemptResultItem[]>(),
    startedAt: ts("started_at").defaultNow().notNull(),
    endsAt: ts("ends_at").notNull(),
    submittedAt: ts("submitted_at"),
    durationSec: integer("duration_sec"),
    contestId: integer("contest_id"),
  },
  (t) => [index("attempts_user_idx").on(t.userId), index("attempts_exam_idx").on(t.examId)],
);

/* ───────────── Gia sư AI ───────────── */
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    thread: text("thread").notNull().default("main"),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("chat_user_idx").on(t.userId, t.thread)],
);

/* ───────────── Slide ───────────── */
export type SlideData = {
  layout: "title" | "bullets" | "two-col" | "chart" | "mindmap" | "quote" | "image";
  title: string;
  bullets: string[];
  notes?: string;
  right?: string[];
  chart?: { labels: string[]; values: number[]; kind: "bar" | "line" | "pie" };
  mind?: { center: string; branches: { label: string; children: string[] }[] };
  image?: string; // emoji hoặc data url
  transition?: "fade" | "slide" | "zoom" | "flip";
};

export const decks = pgTable(
  "decks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    theme: text("theme").notNull().default("neon"),
    slides: jsonb("slides").$type<SlideData[]>().notNull().default([]),
    shared: boolean("shared").notNull().default(false),
    updatedAt: ts("updated_at").defaultNow().notNull(),
  },
  (t) => [index("decks_user_idx").on(t.userId)],
);

/* ───────────── Lịch, phiên học, mục tiêu ───────────── */
export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    subject: text("subject").notNull().default("toan"),
    startAt: ts("start_at").notNull(),
    endAt: ts("end_at").notNull(),
    remindMin: integer("remind_min").notNull().default(10),
    done: boolean("done").notNull().default(false),
    notified: boolean("notified").notNull().default(false),
    note: text("note").notNull().default(""),
  },
  (t) => [index("events_user_idx").on(t.userId, t.startAt)],
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    subject: text("subject").notNull().default("khac"),
    kind: text("kind").notNull().default("focus"), // pomodoro | stopwatch | countdown | lesson | exam
    seconds: integer("seconds").notNull(),
    day: text("day").notNull(), // YYYY-MM-DD (múi giờ client)
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("sessions_user_day_idx").on(t.userId, t.day)],
);

export const goals = pgTable("goals", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  metric: text("metric").notNull().default("hours"), // hours | score | lessons | exams
  subject: text("subject").notNull().default("all"),
  target: real("target").notNull(),
  deadline: text("deadline"),
  done: boolean("done").notNull().default(false),
  createdAt: ts("created_at").defaultNow().notNull(),
});

/* ───────────── Mạng xã hội học tập ───────────── */
export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  subject: text("subject").notNull().default("all"),
  ownerId: integer("owner_id").notNull(),
  inviteCode: text("invite_code").notNull(),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: ts("created_at").defaultNow().notNull(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: integer("group_id").notNull(),
    userId: integer("user_id").notNull(),
    role: text("role").notNull().default("member"), // owner | mod | member
    joinedAt: ts("joined_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.userId] })],
);

export const posts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    groupId: integer("group_id"),
    kind: text("kind").notNull().default("post"), // post | question | doc | exam | lecture
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    refId: integer("ref_id"),
    likes: integer("likes").notNull().default(0),
    solved: boolean("solved").notNull().default(false),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("posts_group_idx").on(t.groupId)],
);

export const postLikes = pgTable(
  "post_likes",
  { postId: integer("post_id").notNull(), userId: integer("user_id").notNull() },
  (t) => [primaryKey({ columns: [t.postId, t.userId] })],
);

export const comments = pgTable(
  "comments",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id").notNull(),
    userId: integer("user_id").notNull(),
    parentId: integer("parent_id"),
    body: text("body").notNull(),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("comments_post_idx").on(t.postId)],
);

export const groupMessages = pgTable(
  "group_messages",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id").notNull(),
    userId: integer("user_id").notNull(),
    body: text("body").notNull(),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("gm_group_idx").on(t.groupId, t.id)],
);

export const contests = pgTable("contests", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  examId: integer("exam_id").notNull(),
  groupId: integer("group_id"),
  creatorId: integer("creator_id").notNull(),
  startAt: ts("start_at").notNull(),
  endAt: ts("end_at").notNull(),
});

/* ───────────── Công cụ mở rộng ───────────── */
export const flashDecks = pgTable("flash_decks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  subject: text("subject").notNull().default("khac"),
  createdAt: ts("created_at").defaultNow().notNull(),
});

export const flashcards = pgTable(
  "flashcards",
  {
    id: serial("id").primaryKey(),
    deckId: integer("deck_id").notNull(),
    userId: integer("user_id").notNull(),
    front: text("front").notNull(),
    back: text("back").notNull(),
    ease: real("ease").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    dueAt: ts("due_at").defaultNow().notNull(),
  },
  (t) => [index("cards_deck_idx").on(t.deckId)],
);

export const notes = pgTable("notes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull().default("Ghi chú mới"),
  body: text("body").notNull().default(""),
  color: text("color").notNull().default("#6d5dfc"),
  pinned: boolean("pinned").notNull().default(false),
  tags: text("tags").notNull().default(""),
  updatedAt: ts("updated_at").defaultNow().notNull(),
});

export const userBadges = pgTable(
  "user_badges",
  {
    userId: integer("user_id").notNull(),
    code: text("code").notNull(),
    awardedAt: ts("awarded_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.code] })],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link").notNull().default(""),
    read: boolean("read").notNull().default(false),
    createdAt: ts("created_at").defaultNow().notNull(),
  },
  (t) => [index("notif_user_idx").on(t.userId, t.read)],
);

export const wrongBook = pgTable("wrong_book", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  subject: text("subject").notNull(),
  topic: text("topic").notNull().default(""),
  text: text("text").notNull(),
  options: jsonb("options").$type<string[]>().notNull().default([]),
  answer: integer("answer").notNull().default(0),
  explanation: text("explanation").notNull().default(""),
  createdAt: ts("created_at").defaultNow().notNull(),
});
