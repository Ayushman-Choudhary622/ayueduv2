import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, readDb, updateDb } from "@/lib/db";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const activeItems = db.improvementBook.filter(
    (item) => item.userId === user.id && !item.mastered
  );

  const enriched = activeItems
    .map((item) => {
      const q =
        db.questions.find((ques) => ques.id === item.questionId) ||
        db.testSeriesPapers.flatMap((p) => p.questions).find((ques) => ques.id === item.questionId);
      if (!q) return null;
      const subject = db.subjects.find((s) => s.id === q.subjectId);
      const chapter = db.chapters.find((c) => c.id === q.chapterId);
      return {
        ...item,
        question: {
          ...q,
          subjectName: subject?.name || q.subjectName || "General",
          chapterName: chapter?.name || q.chapterName || "General",
        },
      };
    })
    .filter(Boolean);

  return NextResponse.json({ items: enriched });
}

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const questionId = String(body.questionId || "");
    const action = String(body.action || "add_wrong"); // 'add_wrong' | 'toggle_star'

    if (!questionId) {
      return NextResponse.json({ error: "questionId is required" }, { status: 400 });
    }

    const result = await updateDb((draft) => {
      const now = new Date().toISOString();
      const idx = draft.improvementBook.findIndex(
        (i) => i.userId === user.id && i.questionId === questionId
      );

      if (action === "toggle_star") {
        if (idx >= 0) {
          const item = draft.improvementBook[idx];
          if (item.mastered) {
            item.mastered = false;
            item.reason = "starred";
            item.updatedAt = now;
            return { starred: true, item };
          }
          if (item.reason === "starred") {
            // Remove entirely if it was only starred
            draft.improvementBook.splice(idx, 1);
            return { starred: false, item: null };
          }
          if (item.reason === "both") {
            item.reason = "wrong";
            item.updatedAt = now;
            return { starred: false, item };
          }
          if (item.reason === "wrong") {
            item.reason = "both";
            item.updatedAt = now;
            return { starred: true, item };
          }
        }
        const created = {
          id: generateId("imp"),
          userId: user.id,
          questionId,
          reason: "starred" as const,
          mastered: false,
          addedAt: now,
          updatedAt: now,
        };
        draft.improvementBook.push(created);
        return { starred: true, item: created };
      }

      // action === 'add_wrong'
      if (idx >= 0) {
        const item = draft.improvementBook[idx];
        item.mastered = false;
        item.reason = item.reason === "starred" || item.reason === "both" ? "both" : "wrong";
        item.updatedAt = now;
        return { item };
      }
      const created = {
        id: generateId("imp"),
        userId: user.id,
        questionId,
        reason: "wrong" as const,
        mastered: false,
        addedAt: now,
        updatedAt: now,
      };
      draft.improvementBook.push(created);
      return { item: created };
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to update Improvement Book." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const questionId = String(body.questionId || "");
    const mastered = Boolean(body.mastered ?? true);

    await updateDb((draft) => {
      const idx = draft.improvementBook.findIndex(
        (i) => i.userId === user.id && i.questionId === questionId
      );
      if (idx >= 0) {
        if (mastered) {
          draft.improvementBook[idx].mastered = true;
          draft.improvementBook[idx].updatedAt = new Date().toISOString();
        } else {
          draft.improvementBook[idx].mastered = false;
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update mastery status." }, { status: 500 });
  }
}
