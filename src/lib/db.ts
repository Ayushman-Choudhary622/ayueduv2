import fs from "fs";
import path from "path";
import type { DatabaseSchema, SafeUser, UserProfile } from "@/types";
import { createInitialSeedData } from "./seedData";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "ayuedu-db.json");

declare global {
  // eslint-disable-next-line no-var
  var __ayueduDbCache: DatabaseSchema | undefined;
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
    // In read-only serverless environments without Supabase, in-memory cache still serves the session
  }
}

export async function readDb(): Promise<DatabaseSchema> {
  // When Supabase is configured, we also support reading/syncing from Supabase tables if initialized,
  // while keeping fast in-memory + local JSON consistency for zero-latency reads.
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    if (supabase) {
      // Check if app_settings exists in Supabase; if yes, hydrate settings cleanly
      try {
        const { data: settingsRow } = await supabase
          .from("app_settings")
          .select("*")
          .eq("id", "default")
          .maybeSingle();
        const db = ensureLocalDbLoaded();
        if (settingsRow) {
          db.settings = {
            appName: settingsRow.app_name ?? db.settings.appName,
            tagline: settingsRow.tagline ?? db.settings.tagline,
            logoUrl: settingsRow.logo_url ?? db.settings.logoUrl,
            splashBannerUrl: settingsRow.splash_banner_url ?? db.settings.splashBannerUrl,
            testSeriesBannerUrl: settingsRow.test_series_banner_url ?? db.settings.testSeriesBannerUrl,
            testSeriesTitle: settingsRow.test_series_title ?? db.settings.testSeriesTitle,
            testSeriesDescription: settingsRow.test_series_description ?? db.settings.testSeriesDescription,
            testSeriesOriginalPrice: settingsRow.test_series_original_price ?? db.settings.testSeriesOriginalPrice,
            testSeriesOfferPrice: settingsRow.test_series_offer_price ?? db.settings.testSeriesOfferPrice,
            upiId: settingsRow.upi_id ?? db.settings.upiId,
            upiQrUrl: settingsRow.upi_qr_url ?? db.settings.upiQrUrl,
            dailyAiLimit: settingsRow.daily_ai_limit ?? db.settings.dailyAiLimit,
            routinePlannerTitle: settingsRow.routine_planner_title ?? db.settings.routinePlannerTitle,
            routinePlannerText: settingsRow.routine_planner_text ?? db.settings.routinePlannerText,
            announcementBanner: settingsRow.announcement_banner ?? db.settings.announcementBanner,
            updatedAt: settingsRow.updated_at ?? db.settings.updatedAt,
          };
        }
        return db;
      } catch {
        return ensureLocalDbLoaded();
      }
    }
  }
  return ensureLocalDbLoaded();
}

export async function updateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const prevLock = globalThis.__ayueduWriteLock || Promise.resolve();
  let result!: T;

  const nextLock = prevLock.then(async () => {
    const db = await readDb();
    result = await mutator(db);
    globalThis.__ayueduDbCache = db;
    persistLocalDbSync(db);

    // Optional async Supabase settings sync if configured
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        try {
          await supabase.from("app_settings").upsert({
            id: "default",
            app_name: db.settings.appName,
            tagline: db.settings.tagline,
            logo_url: db.settings.logoUrl,
            splash_banner_url: db.settings.splashBannerUrl,
            test_series_banner_url: db.settings.testSeriesBannerUrl,
            test_series_title: db.settings.testSeriesTitle,
            test_series_description: db.settings.testSeriesDescription,
            test_series_original_price: db.settings.testSeriesOriginalPrice,
            test_series_offer_price: db.settings.testSeriesOfferPrice,
            upi_id: db.settings.upiId,
            upi_qr_url: db.settings.upiQrUrl,
            daily_ai_limit: db.settings.dailyAiLimit,
            routine_planner_title: db.settings.routinePlannerTitle,
            routine_planner_text: db.settings.routinePlannerText,
            announcement_banner: db.settings.announcementBanner ?? null,
            updated_at: db.settings.updatedAt,
          });
        } catch {
          // Non-blocking sync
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
