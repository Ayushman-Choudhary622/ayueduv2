import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb, sanitizeUser, updateDb } from "@/lib/db";
import { loadRawNotesManifest } from "@/lib/notesLoader";
import type { NoteAccessRule, NotesAccessConfig } from "@/types";

async function requireAdmin() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return { error: blockedReason || "Unauthorized", status: 401 };
  if (user.role !== "admin") return { error: "Admin access required", status: 403 };
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = await readDb();
  const manifest = loadRawNotesManifest();
  const students = db.users
    .filter((u) => u.role === "student")
    .map(sanitizeUser)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  return NextResponse.json({
    manifest,
    accessConfig: db.settings.notesAccessConfig || {},
    students,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();

    // Reset all rules back to default (accessible to all students)
    if (body.kind === "reset_all") {
      await updateDb((draft) => {
        draft.settings.notesAccessConfig = {};
        draft.settings.updatedAt = new Date().toISOString();
      });
      return NextResponse.json({ ok: true, accessConfig: {} });
    }

    const notePath = String(body.path || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
    if (!notePath || notePath.includes("..")) {
      return NextResponse.json({ error: "Invalid note path" }, { status: 400 });
    }

    const mode = String(body.mode || "public"); // "public" | "restricted" | "hidden"
    const allowedUserIds: string[] = Array.isArray(body.allowedUserIds)
      ? Array.from(new Set(body.allowedUserIds.map((x: unknown) => String(x))))
      : [];

    const updatedConfig = await updateDb((draft) => {
      const next: NotesAccessConfig = { ...(draft.settings.notesAccessConfig || {}) };

      if (mode === "public" && !body.forceExplicitPublic) {
        delete next[notePath];
      } else {
        const rule: NoteAccessRule = {
          isPublic: mode === "public",
          hidden: mode === "hidden",
          allowedUserIds: mode === "restricted" ? allowedUserIds : [],
        };
        next[notePath] = rule;
      }

      draft.settings.notesAccessConfig = next;
      draft.settings.updatedAt = new Date().toISOString();
      return next;
    });

    return NextResponse.json({ ok: true, accessConfig: updatedConfig });
  } catch {
    return NextResponse.json({ error: "Failed to update notes access." }, { status: 500 });
  }
}
