import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, readDb, updateDb } from "@/lib/db";
import { askVayuAi } from "@/lib/ai";
import { uploadToSupabaseStorage } from "@/lib/supabase";
import type { DoubtPost, DoubtReply } from "@/types";

export async function GET(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const subject = searchParams.get("subject");

  const db = await readDb();
  let doubts = [...db.doubts];
  if (subject && subject !== "All") {
    doubts = doubts.filter((d) => d.subject.toLowerCase() === subject.toLowerCase());
  }

  doubts.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return NextResponse.json({ doubts });
}

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const subject = String(body.subject || "Mathematics").trim();
    const rawImage = body.imageUrl ? String(body.imageUrl) : undefined;

    if (!title || !description) {
      return NextResponse.json(
        { error: "Please enter both a doubt title and description." },
        { status: 400 }
      );
    }

    let storedImageUrl = rawImage;
    if (rawImage && rawImage.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(rawImage, "doubts");
      if (uploaded) storedImageUrl = uploaded;
    }

    const db = await readDb();
    const aiEnabled = db.settings.aiEnabled !== false;

    const now = new Date().toISOString();
    const doubtId = generateId("doubt");

    const replies: DoubtReply[] = [];
    if (aiEnabled) {
      // Automatically trigger vAyu AI respecting Admin CMS provider/custom instructions
      const aiResult = await askVayuAi({
        prompt: `Student Doubt Title: ${title}\nDetails: ${description}\nProvide a clear, verified Class 10 Board-exam solution.`,
        imageDataUrl: rawImage,
        subject,
        providerMode: db.settings.aiProviderMode,
        customInstruction: db.settings.aiCustomInstruction,
      });

      replies.push({
        id: generateId("reply-ai"),
        doubtId,
        authorId: "vayu-ai",
        authorName: "vAyu AI (Verified Tutor)",
        isAi: true,
        isPinned: true,
        content: aiResult.text,
        upvotes: [],
        createdAt: new Date(Date.now() + 50).toISOString(),
      });
    }

    const newDoubt: DoubtPost = {
      id: doubtId,
      authorId: user.id,
      authorName: user.fullName,
      authorAvatar: user.avatarUrl,
      subject,
      title,
      description,
      imageUrl: storedImageUrl,
      isPinned: false,
      upvotes: [user.id],
      replies,
      createdAt: now,
    };

    await updateDb((draft) => {
      draft.doubts.unshift(newDoubt);
      if (aiEnabled) {
        draft.notifications.unshift({
          id: generateId("notif"),
          userId: user.id,
          title: "vAyu AI replied to your doubt!",
          message: `vAyu AI posted a verified solution on "${title.slice(0, 50)}"`,
          type: "doubt_reply",
          readBy: [],
          createdAt: now,
        });
      }
    });

    return NextResponse.json({ doubt: newDoubt }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to post doubt." }, { status: 500 });
  }
}
