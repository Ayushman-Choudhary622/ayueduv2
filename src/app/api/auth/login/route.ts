import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { readDb, sanitizeUser, updateDb } from "@/lib/db";
import { SESSION_COOKIE, signSessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const portal = body.portal === "admin" ? "admin" : "student";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const db = await readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (user.accountStatus === "suspended") {
      return NextResponse.json(
        { error: "Your account has been suspended by the Administrator. Access denied." },
        { status: 403 }
      );
    }

    if (user.accountStatus === "terminated") {
      return NextResponse.json(
        { error: "Your account has been permanently terminated by the Administrator." },
        { status: 403 }
      );
    }

    if (portal === "admin" && user.role !== "admin") {
      return NextResponse.json(
        { error: "This portal is restricted to Super Administrators only." },
        { status: 403 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await updateDb((draft) => {
      const target = draft.users.find((u) => u.id === user.id);
      if (target) target.lastActiveAt = new Date().toISOString();
    });

    const token = await signSessionToken(user);
    const response = NextResponse.json({ user: sanitizeUser(user) });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to process login." }, { status: 500 });
  }
}
