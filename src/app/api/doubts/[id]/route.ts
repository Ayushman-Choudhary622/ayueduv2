import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, updateDb } from "@/lib/db";
import { uploadToSupabaseStorage } from "@/lib/supabase";
import type { DoubtReply } from "@/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const action = String(body.action || "reply"); // 'reply' | 'upvote_doubt' | 'upvote_reply'

    if (action === "upvote_doubt") {
      const updated = await updateDb((draft) => {
        const doubt = draft.doubts.find((d) => d.id === id);
        if (!doubt) return null;
        if (doubt.upvotes.includes(user.id)) {
          doubt.upvotes = doubt.upvotes.filter((uid) => uid !== user.id);
        } else {
          doubt.upvotes.push(user.id);
        }
        return doubt;
      });
      if (!updated) return NextResponse.json({ error: "Doubt not found" }, { status: 404 });
      return NextResponse.json({ doubt: updated });
    }

    if (action === "upvote_reply") {
      const replyId = String(body.replyId || "");
      const updated = await updateDb((draft) => {
        const doubt = draft.doubts.find((d) => d.id === id);
        if (!doubt) return null;
        const reply = doubt.replies.find((r) => r.id === replyId);
        if (!reply) return null;
        if (reply.upvotes.includes(user.id)) {
          reply.upvotes = reply.upvotes.filter((uid) => uid !== user.id);
        } else {
          reply.upvotes.push(user.id);
        }
        return doubt;
      });
      if (!updated) return NextResponse.json({ error: "Reply not found" }, { status: 404 });
      return NextResponse.json({ doubt: updated });
    }

    // action === 'reply'
    const content = String(body.content || "").trim();
    let imageUrl = body.imageUrl ? String(body.imageUrl) : undefined;
    if (!content && !imageUrl) {
      return NextResponse.json({ error: "Reply text or image is required." }, { status: 400 });
    }

    if (imageUrl && imageUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(imageUrl, "doubt-replies");
      if (uploaded) imageUrl = uploaded;
    }

    const now = new Date().toISOString();
    const newReply: DoubtReply = {
      id: generateId("reply"),
      doubtId: id,
      authorId: user.id,
      authorName: user.fullName,
      authorAvatar: user.avatarUrl,
      isAi: false,
      isPinned: false,
      content: content || "Attached solution image",
      imageUrl,
      upvotes: [],
      createdAt: now,
    };

    const updated = await updateDb((draft) => {
      const doubt = draft.doubts.find((d) => d.id === id);
      if (!doubt) return null;
      doubt.replies.push(newReply);

      if (doubt.authorId !== user.id) {
        draft.notifications.unshift({
          id: generateId("notif"),
          userId: doubt.authorId,
          title: "New Reply on Your Doubt",
          message: `${user.fullName} replied to "${doubt.title.slice(0, 45)}"`,
          type: "doubt_reply",
          readBy: [],
          createdAt: now,
        });
      }
      return doubt;
    });

    if (!updated) return NextResponse.json({ error: "Doubt not found" }, { status: 404 });
    return NextResponse.json({ doubt: updated, reply: newReply }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to process doubt action." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const replyId = searchParams.get("replyId");

  const ok = await updateDb((draft) => {
    const idx = draft.doubts.findIndex((d) => d.id === id);
    if (idx < 0) return false;
    const doubt = draft.doubts[idx];

    if (replyId) {
      const rIdx = doubt.replies.findIndex((r) => r.id === replyId);
      if (rIdx < 0) return false;
      if (user.role !== "admin" && doubt.replies[rIdx].authorId !== user.id) {
        return "forbidden";
      }
      doubt.replies.splice(rIdx, 1);
      return true;
    }

    if (user.role !== "admin" && doubt.authorId !== user.id) {
      return "forbidden";
    }
    draft.doubts.splice(idx, 1);
    return true;
  });

  if (ok === "forbidden") {
    return NextResponse.json({ error: "Not authorized to delete." }, { status: 403 });
  }
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
