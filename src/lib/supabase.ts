import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseServiceKey);
}

export function getSupabaseConfigError(): string | null {
  if (!supabaseUrl) return null;
  if (!supabaseServiceKey) {
    return "SUPABASE_SERVICE_ROLE_KEY is missing in Vercel Environment Variables.";
  }
  if (supabaseServiceKey.startsWith("sb_publishable_")) {
    return "SUPABASE_SERVICE_ROLE_KEY is set to a publishable key (sb_publishable_). Replace it with your Secret key (sb_secret_...) or legacy service_role key.";
  }
  return null;
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return createClient(supabaseUrl, supabaseAnonKey);
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseServiceKey) return null;
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function uploadToSupabaseStorage(
  base64DataUrl: string,
  folder: string
): Promise<string | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const match = base64DataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    const mimeType = match[1];
    const base64Body = match[2];
    const ext = mimeType.includes("webp") ? "webp" : mimeType.includes("png") ? "png" : "jpg";
    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(base64Body, "base64");

    const { error } = await admin.storage
      .from("ayuedu-media")
      .upload(fileName, buffer, { contentType: mimeType, upsert: true });

    if (error) return null;
    const { data } = admin.storage.from("ayuedu-media").getPublicUrl(fileName);
    return data.publicUrl;
  } catch {
    return null;
  }
}
