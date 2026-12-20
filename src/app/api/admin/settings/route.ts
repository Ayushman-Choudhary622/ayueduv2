import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, updateDb } from "@/lib/db";
import { uploadToSupabaseStorage } from "@/lib/supabase";

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const body = await request.json();

    const imageKeys = ["logoUrl", "splashBannerUrl"] as const;
    for (const key of imageKeys) {
      if (typeof body[key] === "string" && body[key].startsWith("data:image/")) {
        const uploaded = await uploadToSupabaseStorage(body[key], "cms-branding");
        if (uploaded) body[key] = uploaded;
      }
    }

    const updated = await updateDb((draft) => {
      const s = draft.settings;
      if (body.appName !== undefined) s.appName = String(body.appName).trim() || "AyuEdu";
      if (body.tagline !== undefined) s.tagline = String(body.tagline);
      if (body.logoUrl !== undefined) s.logoUrl = String(body.logoUrl);
      if (body.splashBannerUrl !== undefined) s.splashBannerUrl = String(body.splashBannerUrl);
      if (body.dailyAiLimit !== undefined) s.dailyAiLimit = Math.max(1, Number(body.dailyAiLimit));
      if (body.dailyGoalTarget !== undefined) {
        s.dailyGoalTarget = Math.max(1, Math.min(100, Number(body.dailyGoalTarget) || 10));
      }
      if (body.boardExamDate !== undefined) s.boardExamDate = String(body.boardExamDate).trim();
      if (body.routinePlannerTitle !== undefined) s.routinePlannerTitle = String(body.routinePlannerTitle);
      if (body.routinePlannerText !== undefined) s.routinePlannerText = String(body.routinePlannerText);
      if (body.announcementBanner !== undefined) s.announcementBanner = String(body.announcementBanner);
      if (body.aiEnabled !== undefined) s.aiEnabled = Boolean(body.aiEnabled);
      if (body.aiProviderMode === "auto" || body.aiProviderMode === "groq" || body.aiProviderMode === "gemini") {
        s.aiProviderMode = body.aiProviderMode;
      }
      if (body.aiCustomInstruction !== undefined) s.aiCustomInstruction = String(body.aiCustomInstruction);
      if (body.registrationOpen !== undefined) s.registrationOpen = Boolean(body.registrationOpen);
      if (body.maintenanceMode !== undefined) s.maintenanceMode = Boolean(body.maintenanceMode);
      if (body.maintenanceMessage !== undefined) s.maintenanceMessage = String(body.maintenanceMessage);
      s.updatedAt = new Date().toISOString();
      return s;
    });

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    const targetUserIds: string[] = Array.isArray(body.targetUserIds) ? body.targetUserIds : [];
    const sendToAll = body.sendToAll !== false && targetUserIds.length === 0;

    if (!title || !message) {
      return NextResponse.json({ error: "Notification title and message required." }, { status: 400 });
    }

    const now = new Date().toISOString();
    await updateDb((draft) => {
      if (sendToAll) {
        draft.notifications.unshift({
          id: generateId("notif"),
          userId: "all",
          title,
          message,
          type: "announcement",
          readBy: [],
          createdAt: now,
        });
      } else {
        for (const uid of targetUserIds) {
          draft.notifications.unshift({
            id: generateId("notif"),
            userId: uid,
            title,
            message,
            type: "announcement",
            readBy: [],
            createdAt: now,
          });
        }
      }
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to broadcast notification." }, { status: 500 });
  }
}
