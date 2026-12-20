import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, sanitizeUser, updateDb } from "@/lib/db";

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const body = await request.json();
    const targetId = String(body.userId || "");
    if (!targetId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

    const updated = await updateDb(async (draft) => {
      const target = draft.users.find((u) => u.id === targetId);
      if (!target) return null;

      if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
      if (body.email !== undefined) target.email = String(body.email).trim().toLowerCase();
      if (body.phone !== undefined) target.phone = String(body.phone).trim();
      if (body.board !== undefined) target.board = String(body.board).trim();
      if (body.accountStatus === "active" || body.accountStatus === "suspended" || body.accountStatus === "terminated") {
        target.accountStatus = body.accountStatus;
      }
      if (body.targetPercentage !== undefined) {
        target.targetPercentage = String(body.targetPercentage).trim() || "95%+";
      }
      if (body.bonusAiCredits !== undefined) {
        target.bonusAiCredits = Math.max(0, Number(body.bonusAiCredits || 0));
      }
      if (body.resetProgress) {
        draft.chapterProgress = draft.chapterProgress.filter((p) => p.userId !== targetId);
        draft.improvementBook = draft.improvementBook.filter((i) => i.userId !== targetId);
      }
      if (body.temporaryPassword && String(body.temporaryPassword).length >= 6) {
        target.passwordHash = await bcrypt.hash(String(body.temporaryPassword), 8);
        draft.notifications.unshift({
          id: generateId("notif"),
          userId: target.id,
          title: "Password Reset by Admin",
          message: "An administrator set a temporary password for your account. Please update it from Edit Profile.",
          type: "system",
          readBy: [],
          createdAt: new Date().toISOString(),
        });
      }
      return sanitizeUser(target);
    });

    if (!updated) return NextResponse.json({ error: "User not found" }, { status: 404 });
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const targetId = searchParams.get("userId");
  if (!targetId) return NextResponse.json({ error: "userId is required" }, { status: 400 });
  if (targetId === user.id) {
    return NextResponse.json({ error: "Cannot delete active admin account." }, { status: 400 });
  }

  await updateDb((draft) => {
    draft.users = draft.users.filter((u) => u.id !== targetId);
    draft.chapterProgress = draft.chapterProgress.filter((p) => p.userId !== targetId);
    draft.improvementBook = draft.improvementBook.filter((i) => i.userId !== targetId);
    draft.aiThreads = draft.aiThreads.filter((t) => t.userId !== targetId);
    draft.aiUsage = draft.aiUsage.filter((u) => u.userId !== targetId);
    draft.doubts = draft.doubts
      .filter((d) => d.authorId !== targetId)
      .map((d) => ({ ...d, replies: d.replies.filter((r) => r.authorId !== targetId) }));
    draft.notifications = draft.notifications.filter((n) => n.userId !== targetId);
  });

  return NextResponse.json({ ok: true });
}
