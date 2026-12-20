import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { canUserAccessNotePath } from "@/lib/notesAccess";
import { getNoteMimeType } from "@/lib/notesLoader";

function sanitizeRelPath(raw: string): string | null {
  const normalized = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized) return null;
  const parts = normalized.split("/");
  if (parts.some((p) => !p || p === "." || p === ".." || p.startsWith("."))) {
    return null;
  }
  return parts.join("/");
}

export async function GET(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawPath = searchParams.get("path") || "";
  const relPath = sanitizeRelPath(rawPath);
  if (!relPath) {
    return NextResponse.json({ error: "Invalid note path" }, { status: 400 });
  }

  const db = await readDb();
  const access = canUserAccessNotePath(user, relPath, db.settings.notesAccessConfig);
  if (!access.allowed) {
    return NextResponse.json(
      { error: "You do not have access to this note. Contact your administrator." },
      { status: 403 }
    );
  }

  const ext = path.extname(relPath);
  const contentType = getNoteMimeType(ext);
  const baseHeaders = {
    "Content-Type": contentType,
    "Content-Disposition": "inline",
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
  };

  // 1. Read directly from disk when available (local dev / traced runtime)
  const notesRoot = path.resolve(process.cwd(), "public", "notes");
  const fullPath = path.resolve(notesRoot, relPath);
  if (fullPath.startsWith(notesRoot + path.sep) && fs.existsSync(fullPath)) {
    const buf = fs.readFileSync(fullPath);
    return new NextResponse(buf, { status: 200, headers: baseHeaders });
  }

  // 2. Fallback on Vercel serverless: proxy from CDN static asset with internal header
  try {
    const encodedPath = relPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const origin = new URL(request.url).origin;
    const cookieHeader = request.headers.get("cookie") || "";
    const internalSecret = process.env.AUTH_SECRET || "ayuedu-class10-super-secret-jwt-key-change-in-prod";
    const upstream = await fetch(`${origin}/notes/${encodedPath}`, {
      headers: {
        cookie: cookieHeader,
        "x-ayuedu-notes-proxy": internalSecret,
      },
      cache: "no-store",
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: "Note file not found" }, { status: 404 });
    }

    const arrayBuf = await upstream.arrayBuffer();
    return new NextResponse(Buffer.from(arrayBuf), {
      status: 200,
      headers: baseHeaders,
    });
  } catch {
    return NextResponse.json({ error: "Note file unavailable" }, { status: 404 });
  }
}
