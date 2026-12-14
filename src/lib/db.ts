import fs from "fs";
import path from "path";
import type { DatabaseSchema, SafeUser, UserProfile } from "@/types";
import { createInitialSeedData } from "./seedData";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";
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
      const remoteDb = await loadFullDbFromSupabase(supabase);
      if (remoteDb) {
        globalThis.__ayueduDbCache = remoteDb;
        globalThis.__ayueduDbFetchedAt = Date.now();
        return remoteDb;
      }
    }
  }
  return ensureLocalDbLoaded();
}

export async function updateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const prevLock = globalThis.__ayueduWriteLock || Promise.resolve();
  let result!: T;

  const nextLock = prevLock.then(async () => {
    const current = await readDb(true);
    const snapshotBefore = structuredClone(current);
    result = await mutator(current);
    globalThis.__ayueduDbCache = current;
    globalThis.__ayueduDbFetchedAt = Date.now();
    persistLocalDbSync(current);

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        try {
          await syncDiffToSupabase(supabase, snapshotBefore, current);
        } catch (err) {
          console.error("Supabase sync error:", err);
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
    testSeriesStatus: user.testSeriesStatus,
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
