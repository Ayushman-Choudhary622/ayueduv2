import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPersistenceStatus, getTodayDateKey, readDb, sanitizeUser } from "@/lib/db";
import notesManifest from "@/data/notes-manifest.json";
import type { NotesManifest } from "@/types";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const db = await readDb(true);
  const persistence = getPersistenceStatus();
  const today = getTodayDateKey();
  const nowMs = Date.now();

  const students = db.users.filter((u) => u.role === "student");
  const activeUsers24h = students.filter(
    (u) => nowMs - new Date(u.lastActiveAt).getTime() <= 24 * 60 * 60 * 1000
  ).length;
  const aiQueriesToday = db.aiUsage
    .filter((u) => u.date === today)
    .reduce((sum, u) => sum + u.count, 0);
  const aiQueriesTotal = db.aiUsage.reduce((sum, u) => sum + u.count, 0);

  const questionCountsBySubject: Record<string, number> = {};
  const questionCountsByChapter: Record<string, number> = {};
  for (const q of db.questions) {
    questionCountsBySubject[q.subjectId] = (questionCountsBySubject[q.subjectId] || 0) + 1;
    questionCountsByChapter[q.chapterId] = (questionCountsByChapter[q.chapterId] || 0) + 1;
  }

  const manifest = notesManifest as NotesManifest;

  return NextResponse.json({
    persistenceMode: persistence.mode,
    persistenceError: persistence.error || null,
    stats: {
      totalUsers: students.length,
      activeUsers: activeUsers24h,
      totalPyqs: db.questions.length,
      totalNotesFiles: manifest.totalFiles || 0,
      totalNotesSubjects: manifest.totalSubjects || 0,
      totalDoubts: db.doubts.length,
      aiQueriesToday,
      aiQueriesTotal,
    },
    users: db.users.map(sanitizeUser),
    subjects: [...db.subjects].sort((a, b) => a.orderIndex - b.orderIndex),
    chapters: [...db.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber),
    questions: db.questions.slice(0, 50),
    totalQuestionsCount: db.questions.length,
    questionCountsBySubject,
    questionCountsByChapter,
    doubts: db.doubts,
    settings: db.settings,
    notifications: db.notifications.slice(0, 30),
  });
}
