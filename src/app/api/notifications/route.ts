import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const list = db.notifications
    .filter((n) => n.userId === "all" || n.userId === user.id)
    .map((n) => ({
      ...n,
      isRead: n.readBy.includes(user.id),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return NextResponse.json({ notifications: list });
}

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const notificationId = body.notificationId ? String(body.notificationId) : null;

  await updateDb((draft) => {
    for (const n of draft.notifications) {
      if (n.userId !== "all" && n.userId !== user.id) continue;
      if (!notificationId || n.id === notificationId) {
        if (!n.readBy.includes(user.id)) {
          n.readBy.push(user.id);
        }
      }
    }
  });

  return NextResponse.json({ ok: true });
}
