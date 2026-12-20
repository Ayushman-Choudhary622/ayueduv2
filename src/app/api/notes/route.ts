import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import notesManifest from "@/data/notes-manifest.json";
import type { NotesItem, NotesManifest } from "@/types";

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif"]);
const PDF_EXTS = new Set([".pdf"]);

function getFileType(ext: string): "pdf" | "image" | "text" | "file" {
  const lower = ext.toLowerCase();
  if (PDF_EXTS.has(lower)) return "pdf";
  if (IMAGE_EXTS.has(lower)) return "image";
  if (lower === ".md" || lower === ".txt") return "text";
  return "file";
}

function scanDirLive(dirPath: string, relBase = ""): NotesItem[] {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results: NotesItem[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name.toLowerCase() === "readme.md") continue;
    const fullPath = path.join(dirPath, entry.name);
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      const children = scanDirLive(fullPath, relPath);
      const totalFiles = children.reduce(
        (sum, c) => sum + (c.kind === "file" ? 1 : c.totalFiles || 0),
        0
      );
      const pdfCount = children.reduce(
        (sum, c) =>
          sum + (c.kind === "file" ? (c.fileType === "pdf" ? 1 : 0) : c.pdfCount || 0),
        0
      );
      const imageCount = children.reduce(
        (sum, c) =>
          sum + (c.kind === "file" ? (c.fileType === "image" ? 1 : 0) : c.imageCount || 0),
        0
      );
      results.push({
        kind: "folder",
        name: entry.name,
        path: relPath,
        totalFiles,
        pdfCount,
        imageCount,
        children,
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      const ext = path.extname(entry.name);
      const urlPath =
        "/notes/" +
        relPath
          .split("/")
          .map((seg) => encodeURIComponent(seg))
          .join("/");
      results.push({
        kind: "file",
        name: entry.name,
        displayName: entry.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
        path: relPath,
        url: urlPath,
        ext: ext.toLowerCase(),
        fileType: getFileType(ext),
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    }
  }

  return results.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  });
}

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  // Prefer live directory scan when running locally so newly dropped PDFs/images appear immediately
  try {
    const notesDir = path.join(process.cwd(), "public", "notes");
    if (fs.existsSync(notesDir)) {
      const items = scanDirLive(notesDir);
      const totalFiles = items.reduce(
        (sum, item) => sum + (item.kind === "file" ? 1 : item.totalFiles || 0),
        0
      );
      const live: NotesManifest = {
        generatedAt: new Date().toISOString(),
        totalSubjects: items.filter((i) => i.kind === "folder").length,
        totalFiles,
        items,
      };
      return NextResponse.json(live);
    }
  } catch {
    // Fallback to build-time manifest on serverless deployments
  }

  return NextResponse.json(notesManifest as NotesManifest);
}
