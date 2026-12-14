import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPersistenceStatus, getTodayDateKey, readDb, sanitizeUser } from "@/lib/db";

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
  const pendingPayments = db.testSeriesRegistrations.filter(
    (r) => r.status === "pending"
  ).length;
  const aiQueriesToday = db.aiUsage
    .filter((u) => u.date === today)
    .reduce((sum, u) => sum + u.count, 0);
  const aiQueriesTotal = db.aiUsage.reduce((sum, u) => sum + u.count, 0);

  const nonTestSeries = db.questions.filter((q) => q.source !== "test_series");
  const questionCountsBySubject: Record<string, number> = {};
  const questionCountsByChapter: Record<string, number> = {};
  for (const q of nonTestSeries) {
    questionCountsBySubject[q.subjectId] = (questionCountsBySubject[q.subjectId] || 0) + 1;
    questionCountsByChapter[q.chapterId] = (questionCountsByChapter[q.chapterId] || 0) + 1;
  }

  return NextResponse.json({
    persistenceMode: persistence.mode,
    persistenceError: persistence.error || null,
    stats: {
      totalUsers: students.length,
      activeUsers: activeUsers24h,
      pendingPayments,
      totalPyqs: nonTestSeries.length,
      totalDoubts: db.doubts.length,
      aiQueriesToday,
      aiQueriesTotal,
    },
    users: db.users.map(sanitizeUser),
    subjects: [...db.subjects].sort((a, b) => a.orderIndex - b.orderIndex),
    chapters: [...db.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber),
    questions: nonTestSeries.slice(0, 50),
    totalQuestionsCount: nonTestSeries.length,
    questionCountsBySubject,
    questionCountsByChapter,
    registrations: db.testSeriesRegistrations,
    formFields: [...db.testSeriesFormFields].sort((a, b) => a.orderIndex - b.orderIndex),
    papers: db.testSeriesPapers,
    doubts: db.doubts,
    settings: db.settings,
    notifications: db.notifications.slice(0, 30),
  });
}
