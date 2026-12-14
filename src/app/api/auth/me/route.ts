import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthenticatedUser, SESSION_COOKIE } from "@/lib/auth";
import { getTodayDateKey, readDb, sanitizeUser, updateDb } from "@/lib/db";
import { uploadToSupabaseStorage } from "@/lib/supabase";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  const db = await readDb();

  if (!user) {
    const res = NextResponse.json(
      {
        user: null,
        blockedReason: blockedReason || null,
        settings: db.settings,
      },
      { status: blockedReason ? 403 : 200 }
    );
    if (blockedReason) {
      res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    }
    return res;
  }

  const today = getTodayDateKey();
  const usageRow = db.aiUsage.find((u) => u.userId === user.id && u.date === today);
  const usedToday = usageRow?.count || 0;
  const effectiveLimit = db.settings.dailyAiLimit + (user.bonusAiCredits || 0);
  const unreadNotifications = db.notifications.filter(
    (n) => (n.userId === "all" || n.userId === user.id) && !n.readBy.includes(user.id)
  ).length;

  return NextResponse.json({
    user: sanitizeUser(user),
    settings: db.settings,
    aiCreditsRemaining: Math.max(0, effectiveLimit - usedToday),
    aiDailyLimit: effectiveLimit,
    unreadNotifications,
  });
}

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const fullName = body.fullName !== undefined ? String(body.fullName).trim() : undefined;
    const phone = body.phone !== undefined ? String(body.phone).trim() : undefined;
    const board = body.board !== undefined ? String(body.board).trim() : undefined;
    const password = body.password ? String(body.password) : undefined;
    let avatarUrl = body.avatarUrl !== undefined ? String(body.avatarUrl) : undefined;

    if (avatarUrl && avatarUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(avatarUrl, "avatars");
      if (uploaded) avatarUrl = uploaded;
    }

    const updated = await updateDb(async (draft) => {
      const target = draft.users.find((u) => u.id === user.id);
      if (!target) return null;
      if (fullName) target.fullName = fullName;
      if (phone !== undefined) target.phone = phone;
      if (board) target.board = board;
      if (avatarUrl !== undefined) target.avatarUrl = avatarUrl;
      if (password && password.length >= 6) {
        target.passwordHash = await bcrypt.hash(password, 8);
      }
      target.lastActiveAt = new Date().toISOString();
      return sanitizeUser(target);
    });

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}

export async function DELETE() {
  const { user } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await updateDb((draft) => {
    draft.users = draft.users.filter((u) => u.id !== user.id);
    draft.chapterProgress = draft.chapterProgress.filter((p) => p.userId !== user.id);
    draft.improvementBook = draft.improvementBook.filter((i) => i.userId !== user.id);
    draft.testSeriesRegistrations = draft.testSeriesRegistrations.filter((r) => r.userId !== user.id);
    draft.testSeriesAttempts = draft.testSeriesAttempts.filter((a) => a.userId !== user.id);
    draft.aiThreads = draft.aiThreads.filter((t) => t.userId !== user.id);
    draft.aiUsage = draft.aiUsage.filter((u) => u.userId !== user.id);
    draft.doubts = draft.doubts.filter((d) => d.authorId !== user.id);
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
