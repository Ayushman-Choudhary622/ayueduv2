import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { generateId, readDb, sanitizeUser, updateDb } from "@/lib/db";
import { SESSION_COOKIE, signSessionToken } from "@/lib/auth";
import type { UserProfile } from "@/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const board = String(body.board || "CBSE").trim() || "CBSE";

    if (!fullName || !email || !phone || password.length < 6) {
      return NextResponse.json(
        { error: "Please fill all fields. Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const db = await readDb();
    if (db.settings.registrationOpen === false) {
      return NextResponse.json(
        { error: "New student registrations are temporarily paused by the Administrator." },
        { status: 403 }
      );
    }

    const existing = db.users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 8);
    const now = new Date().toISOString();
    const newUser: UserProfile = {
      id: generateId("user"),
      fullName,
      email,
      phone,
      passwordHash,
      board,
      role: "student",
      accountStatus: "active",
      testSeriesStatus: "not_applied",
      createdAt: now,
      lastActiveAt: now,
    };

    await updateDb((draft) => {
      draft.users.push(newUser);
      draft.notifications.unshift({
        id: generateId("notif"),
        userId: newUser.id,
        title: "Welcome to AyuEdu!",
        message: `Hi ${fullName}, your Class 10 (${board}) workspace is ready. Start solving PYQs or ask vAyu AI!`,
        type: "system",
        readBy: [],
        createdAt: now,
      });
    });

    const token = await signSessionToken(newUser);
    const response = NextResponse.json({ user: sanitizeUser(newUser) }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 });
  }
}
