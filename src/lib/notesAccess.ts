import type { NotesAccessConfig, NotesItem, SafeUser, UserProfile } from "@/types";

export interface EffectiveAccess {
  allowed: boolean;
  reason: "public" | "allowed_list" | "admin" | "restricted" | "hidden";
  inheritedFrom?: string;
}

/**
 * Resolves access for any folder or file path (e.g. "Science/05 - Electricity/Notes.pdf").
 * Rules walk from most-specific path upward to parent chapter/subject folders.
 * Default (when no rule exists anywhere in ancestry) is PUBLIC (accessible to all students).
 */
export function resolveNoteAccess(
  relPath: string,
  config?: NotesAccessConfig | null
): { isPublic: boolean; hidden: boolean; allowedUserIds: string[]; inheritedFrom?: string } {
  const safeConfig = config || {};
  const parts = relPath.split("/").filter(Boolean);

  for (let i = parts.length; i >= 1; i--) {
    const candidate = parts.slice(0, i).join("/");
    const rule = safeConfig[candidate];
    if (rule) {
      return {
        isPublic: rule.isPublic !== false,
        hidden: Boolean(rule.hidden),
        allowedUserIds: Array.isArray(rule.allowedUserIds) ? rule.allowedUserIds : [],
        inheritedFrom: i < parts.length ? candidate : undefined,
      };
    }
  }

  return {
    isPublic: true,
    hidden: false,
    allowedUserIds: [],
  };
}

export function canUserAccessNotePath(
  user: Pick<UserProfile | SafeUser, "id" | "role">,
  relPath: string,
  config?: NotesAccessConfig | null
): EffectiveAccess {
  if (user.role === "admin") {
    return { allowed: true, reason: "admin" };
  }

  const rule = resolveNoteAccess(relPath, config);
  if (rule.hidden) {
    return { allowed: false, reason: "hidden", inheritedFrom: rule.inheritedFrom };
  }
  if (rule.isPublic) {
    return { allowed: true, reason: "public", inheritedFrom: rule.inheritedFrom };
  }
  if (rule.allowedUserIds.includes(user.id)) {
    return { allowed: true, reason: "allowed_list", inheritedFrom: rule.inheritedFrom };
  }
  return { allowed: false, reason: "restricted", inheritedFrom: rule.inheritedFrom };
}

/**
 * Recursively filters a NotesItem tree so students only receive folders/files
 * they are permitted to view. Counts (totalFiles/pdfCount/imageCount) are recomputed.
 */
export function filterNotesTreeForUser(
  items: NotesItem[],
  user: Pick<UserProfile | SafeUser, "id" | "role">,
  config?: NotesAccessConfig | null
): NotesItem[] {
  if (user.role === "admin") return items;

  const out: NotesItem[] = [];
  for (const item of items) {
    if (item.kind === "file") {
      if (canUserAccessNotePath(user, item.path, config).allowed) {
        out.push(item);
      }
      continue;
    }

    // Folder: check direct rule first (if hidden or restricted and no children override)
    const folderAccess = canUserAccessNotePath(user, item.path, config);
    const filteredChildren = filterNotesTreeForUser(item.children, user, config);

    // Keep folder only if allowed directly OR contains explicitly allowed descendants
    if (!folderAccess.allowed && filteredChildren.length === 0) {
      continue;
    }

    const totalFiles = filteredChildren.reduce(
      (sum, c) => sum + (c.kind === "file" ? 1 : c.totalFiles || 0),
      0
    );
    const pdfCount = filteredChildren.reduce(
      (sum, c) =>
        sum + (c.kind === "file" ? (c.fileType === "pdf" ? 1 : 0) : c.pdfCount || 0),
      0
    );
    const imageCount = filteredChildren.reduce(
      (sum, c) =>
        sum + (c.kind === "file" ? (c.fileType === "image" ? 1 : 0) : c.imageCount || 0),
      0
    );

    out.push({
      ...item,
      totalFiles,
      pdfCount,
      imageCount,
      children: filteredChildren,
    });
  }

  return out;
}
