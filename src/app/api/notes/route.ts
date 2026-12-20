import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { loadRawNotesManifest } from "@/lib/notesLoader";
import { filterNotesTreeForUser } from "@/lib/notesAccess";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const raw = loadRawNotesManifest();
  const filteredItems = filterNotesTreeForUser(
    raw.items,
    user,
    db.settings.notesAccessConfig
  );

  const totalFiles = filteredItems.reduce(
    (sum, item) => sum + (item.kind === "file" ? 1 : item.totalFiles || 0),
    0
  );

  return NextResponse.json({
    generatedAt: raw.generatedAt,
    totalSubjects: filteredItems.filter((i) => i.kind === "folder").length,
    totalFiles,
    items: filteredItems,
  });
}
