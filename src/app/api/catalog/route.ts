import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const subjects = [...db.subjects].sort((a, b) => a.orderIndex - b.orderIndex);
  const chapters = [...db.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);

  // Exclude test_series questions from the general PYQ/Custom catalog unless source !== 'test_series'
  const questions = db.questions.filter((q) => q.source !== "test_series");
  const chapterProgress = db.chapterProgress.filter((p) => p.userId === user.id);
  const improvementBook = db.improvementBook.filter(
    (item) => item.userId === user.id && !item.mastered
  );

  return NextResponse.json({
    subjects,
    chapters,
    questions,
    chapterProgress,
    improvementBook,
    settings: db.settings,
  });
}
