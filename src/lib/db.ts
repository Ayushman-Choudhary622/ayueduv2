import fs from "fs";
import path from "path";
import type { DatabaseSchema, SafeUser, UserProfile } from "@/types";
import { createInitialSeedData } from "./seedData";
import { getSupabaseAdmin, getSupabaseConfigError, isSupabaseConfigured } from "./supabase";
import { loadFullDbFromSupabase, syncDiffToSupabase } from "./supabaseDb";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "ayuedu-db.json");

declare global {
  // eslint-disable-next-line no-var
  var __ayueduDbCache: DatabaseSchema | undefined;
  // eslint-disable-next-line no-var
  var __ayueduDbFetchedAt: number | undefined;
  // eslint-disable-next-line no-var
  var __ayueduWriteLock: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __ayueduSupabaseStatus: { mode: "supabase" | "supabase_error" | "local"; error?: string } | undefined;
}

export function getPersistenceStatus(): { mode: "supabase" | "supabase_error" | "local"; error?: string } {
  const cfgErr = getSupabaseConfigError();
  if (cfgErr) return { mode: "supabase_error", error: cfgErr };
  if (!isSupabaseConfigured()) return { mode: "local" };
  return globalThis.__ayueduSupabaseStatus || { mode: "supabase" };
}

function ensureLocalDbLoaded(): DatabaseSchema {
  if (globalThis.__ayueduDbCache) {
    return globalThis.__ayueduDbCache;
  }

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && parsed.settings) {
        globalThis.__ayueduDbCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed data if file unreadable or invalid
  }

  const seeded = createInitialSeedData();
  globalThis.__ayueduDbCache = seeded;
  persistLocalDbSync(seeded);
  return seeded;
}

function persistLocalDbSync(db: DatabaseSchema) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf-8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Ephemeral serverless filesystem without Supabase
  }
}

export async function readDb(forceFresh = false): Promise<DatabaseSchema> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      const cacheAgeMs = Date.now() - (globalThis.__ayueduDbFetchedAt || 0);
      if (!forceFresh && globalThis.__ayueduDbCache && cacheAgeMs < 4000) {
        return globalThis.__ayueduDbCache;
      }
      const { db: remoteDb, error } = await loadFullDbFromSupabase(supabase);
      if (remoteDb) {
        globalThis.__ayueduDbCache = remoteDb;
        globalThis.__ayueduDbFetchedAt = Date.now();
        globalThis.__ayueduSupabaseStatus = { mode: "supabase" };
        return remoteDb;
      }
      globalThis.__ayueduSupabaseStatus = {
        mode: "supabase_error",
        error: error || "Could not connect to Supabase tables",
      };
    }
  } else {
    globalThis.__ayueduSupabaseStatus = { mode: "local" };
  }
  return ensureLocalDbLoaded();
}

export async function updateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const prevLock = globalThis.__ayueduWriteLock || Promise.resolve();
  let result!: T;

  const nextLock = prevLock.then(async () => {
    const current = await readDb(false);
    // Avoid cloning all 8,538 questions on every write — shallow-clone top-level arrays/settings only
    const snapshotBefore: DatabaseSchema = {
      ...current,
      settings: { ...current.settings },
      users: current.users.map((u) => ({ ...u })),
      subjects: current.subjects.slice(),
      chapters: current.chapters.slice(),
      questions: current.questions.slice(),
      chapterProgress: current.chapterProgress.map((p) => ({
        ...p,
        solvedIds: p.solvedIds.slice(),
        correctIds: p.correctIds.slice(),
        wrongIds: p.wrongIds.slice(),
      })),
      improvementBook: current.improvementBook.map((i) => ({ ...i })),
      doubts: current.doubts.map((d) => ({
        ...d,
        upvotes: d.upvotes.slice(),
        replies: d.replies.map((r) => ({ ...r, upvotes: r.upvotes.slice() })),
      })),
      notifications: current.notifications.map((n) => ({ ...n, readBy: n.readBy.slice() })),
      aiThreads: current.aiThreads.map((t) => ({ ...t, messages: t.messages.slice() })),
      aiUsage: current.aiUsage.map((u) => ({ ...u })),
    };
    result = await mutator(current);
    globalThis.__ayueduDbCache = current;
    globalThis.__ayueduDbFetchedAt = Date.now();
    persistLocalDbSync(current);

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        try {
          await syncDiffToSupabase(supabase, snapshotBefore, current);
          if (globalThis.__ayueduSupabaseStatus?.mode === "supabase") {
            globalThis.__ayueduSupabaseStatus = { mode: "supabase" };
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Supabase sync failed";
          console.error("Supabase sync error:", msg);
          globalThis.__ayueduSupabaseStatus = { mode: "supabase_error", error: msg };
        }
      }
    }
  });

  globalThis.__ayueduWriteLock = nextLock.catch(() => {});
  await nextLock;
  return result;
}

export function sanitizeUser(user: UserProfile): SafeUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    board: user.board,
    role: user.role,
    avatarUrl: user.avatarUrl,
    accountStatus: user.accountStatus,
    targetPercentage: user.targetPercentage || "95%+",
    bonusAiCredits: user.bonusAiCredits ?? 0,
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
  };
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
