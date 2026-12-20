import { NextResponse, type NextRequest } from "next/server";

/**
 * Blocks direct unauthenticated/external downloads of /notes/* files.
 * Legitimate note viewing happens strictly through /api/notes/file?path=...
 * which enforces per-student access permissions server-side.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/notes/")) {
    const internalSecret = process.env.AUTH_SECRET || "ayuedu-class10-super-secret-jwt-key-change-in-prod";
    const provided = request.headers.get("x-ayuedu-notes-proxy");
    const hasSession = Boolean(request.cookies.get("ayuedu_session")?.value);
    if (provided && provided === internalSecret && hasSession) {
      return NextResponse.next();
    }
    return NextResponse.json(
      { error: "Direct note downloads are disabled. Please view notes inside AyuEdu." },
      { status: 403 }
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/notes/:path*"],
};
