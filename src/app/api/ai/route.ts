import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, getTodayDateKey, readDb, updateDb } from "@/lib/db";
import { askVayuAi } from "@/lib/ai";
import { uploadToSupabaseStorage } from "@/lib/supabase";
import type { AiChatMessage, AiChatThread } from "@/types";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const today = getTodayDateKey();
  const usageRow = db.aiUsage.find((u) => u.userId === user.id && u.date === today);
  const usedToday = usageRow?.count || 0;
  const effectiveLimit = db.settings.dailyAiLimit + (user.bonusAiCredits || 0);

  const threads = db.aiThreads
    .filter((t) => t.userId === user.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return NextResponse.json({
    threads,
    usedToday,
    dailyLimit: effectiveLimit,
    remaining: Math.max(0, effectiveLimit - usedToday),
    aiEnabled: db.settings.aiEnabled !== false,
  });
}

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const prompt = String(body.prompt || "").trim();
    const imageDataUrl = body.imageDataUrl ? String(body.imageDataUrl) : undefined;
    const threadId = body.threadId ? String(body.threadId) : undefined;
    const subject = body.subject ? String(body.subject) : undefined;

    if (!prompt && !imageDataUrl) {
      return NextResponse.json(
        { error: "Please enter a question or attach a photo." },
        { status: 400 }
      );
    }

    const db = await readDb();
    if (db.settings.aiEnabled === false && user.role !== "admin") {
      return NextResponse.json(
        { error: "vAyu AI is temporarily paused by Administrator for maintenance." },
        { status: 503 }
      );
    }

    const today = getTodayDateKey();
    const usageRow = db.aiUsage.find((u) => u.userId === user.id && u.date === today);
    const usedToday = usageRow?.count || 0;
    const effectiveLimit = db.settings.dailyAiLimit + (user.bonusAiCredits || 0);

    if (user.role !== "admin" && usedToday >= effectiveLimit) {
      return NextResponse.json(
        {
          error: `Daily vAyu AI limit (${effectiveLimit} queries/day) reached. Credits reset tomorrow!`,
          remaining: 0,
        },
        { status: 429 }
      );
    }

    const existingThread = threadId
      ? db.aiThreads.find((t) => t.id === threadId && t.userId === user.id)
      : undefined;

    const aiReply = await askVayuAi({
      prompt: prompt || "Please read and solve the Class 10 question shown in this image step by step.",
      imageDataUrl,
      history: existingThread?.messages.map((m) => ({ role: m.role, content: m.content })),
      subject,
      providerMode: db.settings.aiProviderMode,
      customInstruction: db.settings.aiCustomInstruction,
    });

    let storedImageUrl = imageDataUrl;
    if (imageDataUrl && imageDataUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(imageDataUrl, "ai-doubts");
      if (uploaded) storedImageUrl = uploaded;
    }

    const now = new Date().toISOString();
    const userMsg: AiChatMessage = {
      id: generateId("msg"),
      role: "user",
      content: prompt || "Solved from attached photo",
      imageUrl: storedImageUrl,
      createdAt: now,
    };
    const assistantMsg: AiChatMessage = {
      id: generateId("msg"),
      role: "assistant",
      content: aiReply.text,
      createdAt: new Date().toISOString(),
    };

    const updatedState = await updateDb((draft) => {
      // Increment daily AI quota
      const uRow = draft.aiUsage.find((u) => u.userId === user.id && u.date === today);
      let newUsed = 1;
      if (uRow) {
        uRow.count += 1;
        newUsed = uRow.count;
      } else {
        draft.aiUsage.push({ userId: user.id, date: today, count: 1 });
      }

      let targetThread: AiChatThread | undefined = draft.aiThreads.find(
        (t) => t.id === threadId && t.userId === user.id
      );

      if (!targetThread) {
        targetThread = {
          id: generateId("thread"),
          userId: user.id,
          title: (prompt || "Photo Doubt").slice(0, 48),
          messages: [],
          updatedAt: now,
        };
        draft.aiThreads.unshift(targetThread);
      }

      targetThread.messages.push(userMsg, assistantMsg);
      targetThread.updatedAt = assistantMsg.createdAt;

      return {
        thread: targetThread,
        remaining: Math.max(0, effectiveLimit - newUsed),
        usedToday: newUsed,
      };
    });

    return NextResponse.json({
      ...updatedState,
      provider: aiReply.provider,
    });
  } catch {
    return NextResponse.json({ error: "vAyu AI encountered an error." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const threadId = searchParams.get("threadId");
  if (!threadId) {
    return NextResponse.json({ error: "threadId is required" }, { status: 400 });
  }

  await updateDb((draft) => {
    draft.aiThreads = draft.aiThreads.filter(
      (t) => !(t.id === threadId && t.userId === user.id)
    );
  });

  return NextResponse.json({ ok: true });
}
