"use client";

import type { ChapterProgress } from "@/types";

const CACHE_PREFIX = "ayuedu_cache_v1_";
const PROGRESS_QUEUE_KEY = "ayuedu_progress_sync_queue";
const IDB_NAME = "ayuedu_offline_db";
const IDB_STORE = "kv_cache";

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setCachedData<T>(key: string, data: T, ttlMs = 15 * 60 * 1000): Promise<void> {
  if (typeof window === "undefined") return;
  const payload = { value: data, expiresAt: Date.now() + ttlMs };
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(payload));
  } catch {
    // localStorage quota full -> fallback to IndexedDB
  }
  try {
    const db = await openIdb();
    if (!db) return;
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(payload, key);
  } catch {
    // Ignore IDB failure
  }
}

export async function getCachedData<T>(key: string, ignoreExpiry = false): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
      if (ignoreExpiry || Date.now() < parsed.expiresAt) {
        return parsed.value;
      }
    }
  } catch {
    // Try IndexedDB next
  }

  try {
    const db = await openIdb();
    if (!db) return null;
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const parsed = req.result as { value: T; expiresAt: number } | undefined;
        if (!parsed) return resolve(null);
        if (ignoreExpiry || Date.now() < parsed.expiresAt) {
          return resolve(parsed.value);
        }
        resolve(null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function clearCachedKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // Ignore
  }
}

// ==============================================================================
// Smart Local Progress Memory + Batched Sync to Server/Supabase
// ==============================================================================
let syncTimer: ReturnType<typeof setTimeout> | null = null;

export function getLocalProgressMap(userId: string): Record<string, ChapterProgress> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}progress_${userId}`);
    return raw ? (JSON.parse(raw) as Record<string, ChapterProgress>) : {};
  } catch {
    return {};
  }
}

export function saveLocalChapterProgress(progress: ChapterProgress): void {
  if (typeof window === "undefined") return;
  try {
    const map = getLocalProgressMap(progress.userId);
    map[progress.chapterId] = progress;
    localStorage.setItem(`${CACHE_PREFIX}progress_${progress.userId}`, JSON.stringify(map));

    // Queue for batched server sync
    const queueRaw = localStorage.getItem(PROGRESS_QUEUE_KEY);
    const queue: Record<string, ChapterProgress> = queueRaw ? JSON.parse(queueRaw) : {};
    queue[`${progress.userId}:${progress.chapterId}`] = progress;
    localStorage.setItem(PROGRESS_QUEUE_KEY, JSON.stringify(queue));

    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      flushProgressSync().catch(() => {});
    }, 1200);
  } catch {
    // Ignore storage errors
  }
}

export async function flushProgressSync(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const queueRaw = localStorage.getItem(PROGRESS_QUEUE_KEY);
    if (!queueRaw) return;
    const queue: Record<string, ChapterProgress> = JSON.parse(queueRaw);
    const items = Object.values(queue);
    if (items.length === 0) return;

    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (res.ok) {
      localStorage.removeItem(PROGRESS_QUEUE_KEY);
    }
  } catch {
    // Retry on next interaction
  }
}
