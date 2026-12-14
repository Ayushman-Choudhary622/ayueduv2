import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserProfile } from "@/types";
import { readDb, updateDb } from "./db";

export const SESSION_COOKIE = "ayuedu_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "ayuedu-class10-super-secret-jwt-key-change-in-prod";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: UserProfile): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ sub: string; email: string; role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.sub !== "string") return null;
    return {
      sub: payload.sub,
      email: String(payload.email || ""),
      role: String(payload.role || "student"),
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedUser(): Promise<{
  user: UserProfile | null;
  blockedReason?: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return { user: null };

  const payload = await verifySessionToken(token);
  if (!payload) return { user: null };

  const db = await readDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    return { user: null, blockedReason: "Account has been terminated or does not exist." };
  }

  if (user.accountStatus === "suspended") {
    return {
      user: null,
      blockedReason: "Your account has been suspended by the Administrator. Please contact support.",
    };
  }

  if (user.accountStatus === "terminated") {
    return {
      user: null,
      blockedReason: "Your account has been permanently terminated by the Administrator.",
    };
  }

  // Update lastActiveAt lazily (if older than 5 minutes)
  const lastActive = new Date(user.lastActiveAt).getTime();
  if (Date.now() - lastActive > 5 * 60 * 1000) {
    updateDb((draft) => {
      const target = draft.users.find((u) => u.id === user.id);
      if (target) target.lastActiveAt = new Date().toISOString();
    }).catch(() => {});
  }

  return { user };
}
