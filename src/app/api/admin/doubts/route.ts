import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { updateDb } from "@/lib/db";

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const body = await request.json();
    const doubtId = String(body.doubtId || "");
    const replyId = body.replyId ? String(body.replyId) : null;

    const updated = await updateDb((draft) => {
      const doubt = draft.doubts.find((d) => d.id === doubtId);
      if (!doubt) return null;

      if (replyId) {
        const reply = doubt.replies.find((r) => r.id === replyId);
        if (!reply) return null;
        if (body.content !== undefined) reply.content = String(body.content);
        if (body.isPinned !== undefined) reply.isPinned = Boolean(body.isPinned);
        if (body.removeImage) reply.imageUrl = undefined;
        return doubt;
      }

      if (body.title !== undefined) doubt.title = String(body.title);
      if (body.description !== undefined) doubt.description = String(body.description);
      if (body.isPinned !== undefined) doubt.isPinned = Boolean(body.isPinned);
      if (body.removeImage) doubt.imageUrl = undefined;
      return doubt;
    });

    if (!updated) return NextResponse.json({ error: "Doubt or reply not found" }, { status: 404 });
    return NextResponse.json({ doubt: updated });
  } catch {
    return NextResponse.json({ error: "Failed to moderate doubt." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const doubtId = searchParams.get("doubtId");
  const replyId = searchParams.get("replyId");
  if (!doubtId) return NextResponse.json({ error: "doubtId is required" }, { status: 400 });

  await updateDb((draft) => {
    if (replyId) {
      const doubt = draft.doubts.find((d) => d.id === doubtId);
      if (doubt) {
        doubt.replies = doubt.replies.filter((r) => r.id !== replyId);
      }
    } else {
      draft.doubts = draft.doubts.filter((d) => d.id !== doubtId);
    }
  });

  return NextResponse.json({ ok: true });
}
