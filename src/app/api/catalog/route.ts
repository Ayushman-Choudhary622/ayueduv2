import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import type { ChapterQuestionCounts } from "@/types";

export async function GET(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId");
  const chapterId = searchParams.get("chapterId");

  const db = await readDb();
  const catalogQuestions = db.questions.filter((q) => q.source !== "test_series");

  // Fast on-demand subject or chapter question fetch (keeps payloads < 2.5 MB on Vercel)
  if (subjectId) {
    return NextResponse.json({
      subjectId,
      questions: catalogQuestions.filter((q) => q.subjectId === subjectId),
    });
  }
  if (chapterId) {
    return NextResponse.json({
      chapterId,
      questions: catalogQuestions.filter((q) => q.chapterId === chapterId),
    });
  }

  const subjects = [...db.subjects].sort((a, b) => a.orderIndex - b.orderIndex);
  const chapters = [...db.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);

  const chapterCounts: Record<string, ChapterQuestionCounts> = {};
  const subjectCounts: Record<string, number> = {};

  for (const q of catalogQuestions) {
    subjectCounts[q.subjectId] = (subjectCounts[q.subjectId] || 0) + 1;
    if (!chapterCounts[q.chapterId]) {
      chapterCounts[q.chapterId] = {
        total: 0,
        mcq: 0,
        subjective: 0,
        easy: 0,
        medium: 0,
        hard: 0,
      };
    }
    const c = chapterCounts[q.chapterId];
    c.total += 1;
    if (q.type === "MCQ") c.mcq += 1;
    else c.subjective += 1;
    if (q.difficulty === "Easy") c.easy += 1;
    else if (q.difficulty === "Hard") c.hard += 1;
    else c.medium += 1;
  }

  const chapterProgress = db.chapterProgress.filter((p) => p.userId === user.id);
  const improvementBook = db.improvementBook.filter(
    (item) => item.userId === user.id && !item.mastered
  );

  const lazyQuestions = catalogQuestions.length > 400;

  return NextResponse.json({
    subjects,
    chapters,
    questions: lazyQuestions ? [] : catalogQuestions,
    lazyQuestions,
    totalQuestionsCount: catalogQuestions.length,
    subjectCounts,
    chapterCounts,
    chapterProgress,
    improvementBook,
    settings: db.settings,
  });
}
