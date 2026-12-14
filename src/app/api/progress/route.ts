import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { updateDb } from "@/lib/db";
import type { ChapterProgress } from "@/types";

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const items: ChapterProgress[] = Array.isArray(body.items) ? body.items : [body];

    await updateDb((draft) => {
      for (const item of items) {
        if (!item.chapterId) continue;
        const idx = draft.chapterProgress.findIndex(
          (p) => p.userId === user.id && p.chapterId === item.chapterId
        );
        const normalized: ChapterProgress = {
          userId: user.id,
          chapterId: item.chapterId,
          currentIndex: Math.max(0, Number(item.currentIndex || 0)),
          solvedIds: Array.isArray(item.solvedIds) ? Array.from(new Set(item.solvedIds)) : [],
          correctIds: Array.isArray(item.correctIds) ? Array.from(new Set(item.correctIds)) : [],
          wrongIds: Array.isArray(item.wrongIds) ? Array.from(new Set(item.wrongIds)) : [],
          updatedAt: new Date().toISOString(),
        };
        if (idx >= 0) {
          draft.chapterProgress[idx] = normalized;
        } else {
          draft.chapterProgress.push(normalized);
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to sync progress." }, { status: 500 });
  }
}
