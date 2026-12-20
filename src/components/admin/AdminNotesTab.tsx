"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckSquare,
  Eye,
  EyeOff,
  File,
  FileText,
  Folder,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Square,
  Users,
  X,
} from "lucide-react";
import type {
  NotesAccessConfig,
  NotesFileItem,
  NotesFolderItem,
  NotesItem,
  NotesManifest,
  SafeUser,
} from "@/types";
import { resolveNoteAccess } from "@/lib/notesAccess";
import { useToast } from "@/components/ToastProvider";

function formatSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function findFolder(items: NotesItem[], pathParts: string[]): NotesFolderItem | null {
  let list = items;
  let found: NotesFolderItem | null = null;
  for (const part of pathParts) {
    const next = list.find((i): i is NotesFolderItem => i.kind === "folder" && i.name === part);
    if (!next) return null;
    found = next;
    list = next.children;
  }
  return found;
}

export function AdminNotesTab() {
  const { showToast } = useToast();
  const [manifest, setManifest] = useState<NotesManifest | null>(null);
  const [accessConfig, setAccessConfig] = useState<NotesAccessConfig>({});
  const [students, setStudents] = useState<SafeUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "has_files" | "restricted" | "hidden">("all");

  // Access Editor Modal State
  const [editingItem, setEditingItem] = useState<NotesItem | null>(null);
  const [editMode, setEditMode] = useState<"public" | "restricted" | "hidden">("public");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [saving, setSaving] = useState(false);

  // Admin Preview Modal
  const [previewFile, setPreviewFile] = useState<NotesFileItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/notes");
      if (res.ok) {
        const json = await res.json();
        setManifest(json.manifest || null);
        setAccessConfig(json.accessConfig || {});
        setStudents(json.students || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeFolder = useMemo(
    () => findFolder(manifest?.items || [], currentPath),
    [manifest, currentPath]
  );

  const stats = useMemo(() => {
    let restricted = 0;
    let hidden = 0;
    for (const rule of Object.values(accessConfig)) {
      if (rule.hidden) hidden++;
      else if (rule.isPublic === false) restricted++;
    }
    return {
      totalFiles: manifest?.totalFiles || 0,
      totalSubjects: manifest?.totalSubjects || 0,
      restricted,
      hidden,
    };
  }, [accessConfig, manifest]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = activeFolder ? activeFolder.children : manifest?.items || [];

    const collectFlat = (list: NotesItem[]): NotesItem[] => {
      const out: NotesItem[] = [];
      for (const item of list) {
        out.push(item);
        if (item.kind === "folder") out.push(...collectFlat(item.children));
      }
      return out;
    };

    const source =
      q || filterMode === "restricted" || filterMode === "hidden"
        ? collectFlat(activeFolder ? activeFolder.children : manifest?.items || [])
        : base;

    return source.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !item.path.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === "has_files") {
        if (item.kind === "folder" && item.totalFiles === 0) return false;
      }
      const resolved = resolveNoteAccess(item.path, accessConfig);
      if (filterMode === "restricted") {
        return !resolved.hidden && !resolved.isPublic && !resolved.inheritedFrom;
      }
      if (filterMode === "hidden") {
        return resolved.hidden && !resolved.inheritedFrom;
      }
      return true;
    });
  }, [activeFolder, manifest, search, filterMode, accessConfig]);

  function openAccessModal(item: NotesItem) {
    const rule = accessConfig[item.path];
    if (!rule) {
      setEditMode("public");
      setSelectedIds([]);
    } else if (rule.hidden) {
      setEditMode("hidden");
      setSelectedIds([]);
    } else if (rule.isPublic === false) {
      setEditMode("restricted");
      setSelectedIds(rule.allowedUserIds || []);
    } else {
      setEditMode("public");
      setSelectedIds([]);
    }
    setStudentSearch("");
    setEditingItem(item);
  }

  async function saveAccessRule() {
    if (!editingItem) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: editingItem.path,
          mode: editMode,
          allowedUserIds: editMode === "restricted" ? selectedIds : [],
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setAccessConfig(json.accessConfig || {});
        showToast(`Updated access for "${editingItem.name}"`, "success");
        setEditingItem(null);
      } else {
        showToast(json.error || "Could not save permissions", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleResetAll() {
    if (
      !window.confirm(
        "Reset ALL note and folder permissions back to default (accessible to ALL students)?"
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "reset_all" }),
    });
    if (res.ok) {
      setAccessConfig({});
      showToast("All notes reset to public (all students)", "success");
    }
  }

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  return (
    <div className="space-y-4">
      {/* Header & KPIs */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              Notes Access &amp; Protection Control
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All notes are <strong>accessible to all students by default</strong>. Restrict any subject, chapter, or file to selected students or hide it completely. Downloads are disabled for all students.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            {(stats.restricted > 0 || stats.hidden > 0) && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Public
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-2xl bg-sky-50 border border-sky-100 p-3">
            <div className="text-lg font-extrabold text-blue-800">{stats.totalSubjects}</div>
            <div className="text-[11px] font-semibold text-slate-600">Subject Folders</div>
          </div>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3">
            <div className="text-lg font-extrabold text-emerald-800">{stats.totalFiles}</div>
            <div className="text-[11px] font-semibold text-slate-600">Notes Files (PDF/Img)</div>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-100 p-3">
            <div className="text-lg font-extrabold text-amber-800">{stats.restricted}</div>
            <div className="text-[11px] font-semibold text-slate-600">Restricted Rules</div>
          </div>
          <div className="rounded-2xl bg-rose-50 border border-rose-100 p-3">
            <div className="text-lg font-extrabold text-rose-800">{stats.hidden}</div>
            <div className="text-[11px] font-semibold text-slate-600">Hidden Rules</div>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed">
          <strong>Tip:</strong> Add or replace PDFs/images in <code>public/notes/&lt;Subject&gt;/&lt;Chapter&gt;/</code> on GitHub. All student note views automatically run inside the <strong>protected viewer</strong> (no download button, inline-only API, dynamic student watermark, print/right-click blocked, blur-on-unfocus shield).
        </div>
      </div>

      {/* Filters & Breadcrumb */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, chapter, or PDF..."
              className="w-full rounded-xl border border-blue-100 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-400"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "has_files", label: "Has Files" },
                { id: "restricted", label: `Restricted (${stats.restricted})` },
                { id: "hidden", label: `Hidden (${stats.hidden})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                  filterMode === f.id
                    ? "bg-blue-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-blue-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {currentPath.length > 0 && !search && filterMode !== "restricted" && filterMode !== "hidden" && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setCurrentPath((p) => p.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <span className="font-semibold text-slate-600 truncate">
              public/notes / {currentPath.join(" / ")}
            </span>
          </div>
        )}

        {/* Items List */}
        {loading ? (
          <div className="py-8 text-center text-xs font-semibold text-slate-500">
            Loading notes tree...
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No notes or folders match this filter.
          </div>
        ) : (
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {visibleItems.map((item) => {
              const resolved = resolveNoteAccess(item.path, accessConfig);
              const isFolder = item.kind === "folder";

              let statusBadge = (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  <Globe className="h-2.5 w-2.5" /> All Students
                </span>
              );
              if (resolved.hidden) {
                statusBadge = (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    <EyeOff className="h-2.5 w-2.5" /> Hidden
                    {resolved.inheritedFrom ? " (Inherited)" : ""}
                  </span>
                );
              } else if (!resolved.isPublic) {
                statusBadge = (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    <Lock className="h-2.5 w-2.5" /> {resolved.allowedUserIds.length} Student
                    {resolved.allowedUserIds.length === 1 ? "" : "s"}
                    {resolved.inheritedFrom ? " (Inherited)" : ""}
                  </span>
                );
              }

              return (
                <div
                  key={item.path}
                  className="rounded-2xl bg-white border border-slate-100 p-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {isFolder ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setFilterMode("all");
                          setCurrentPath(item.path.split("/").filter(Boolean));
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-blue-600 hover:bg-sky-100 cursor-pointer"
                      >
                        {item.totalFiles > 0 ? (
                          <FolderOpen className="h-5 w-5" />
                        ) : (
                          <Folder className="h-5 w-5" />
                        )}
                      </button>
                    ) : (
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          item.fileType === "pdf"
                            ? "bg-rose-50 text-rose-600"
                            : item.fileType === "image"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {item.fileType === "pdf" ? (
                          <FileText className="h-5 w-5" />
                        ) : item.fileType === "image" ? (
                          <ImageIcon className="h-5 w-5" />
                        ) : (
                          <File className="h-5 w-5" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isFolder ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSearch("");
                              setFilterMode("all");
                              setCurrentPath(item.path.split("/").filter(Boolean));
                            }}
                            className="text-xs font-extrabold text-slate-900 hover:text-blue-700 truncate text-left cursor-pointer"
                          >
                            {item.name}
                          </button>
                        ) : (
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {item.displayName}
                          </span>
                        )}
                        {statusBadge}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                        {isFolder
                          ? `${item.totalFiles} file${item.totalFiles === 1 ? "" : "s"} • ${item.path}`
                          : `${formatSize(item.sizeBytes)} • ${item.path}`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isFolder && (
                      <button
                        type="button"
                        onClick={() => setPreviewFile(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openAccessModal(item)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Access
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Access Control Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">
                  Manage Note Access
                </h3>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {editingItem.path}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3 Access Modes */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(
                [
                  { id: "public", label: "All Students", icon: Globe, desc: "Default open" },
                  { id: "restricted", label: "Selected Only", icon: Lock, desc: "Pick students" },
                  { id: "hidden", label: "Hidden", icon: EyeOff, desc: "Admin only" },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = editMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEditMode(m.id)}
                    className={`rounded-2xl border p-2.5 text-center space-y-1 cursor-pointer transition-all ${
                      active
                        ? m.id === "hidden"
                          ? "bg-rose-50 border-rose-400 text-rose-800"
                          : m.id === "restricted"
                          ? "bg-amber-50 border-amber-400 text-amber-900"
                          : "bg-emerald-50 border-emerald-400 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-600"
                    }`}
                  >
                    <Icon className="h-4 w-4 mx-auto" />
                    <div className="font-extrabold text-[11px]">{m.label}</div>
                    <div className="text-[9.5px] opacity-75">{m.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Student Picker (only when Restricted) */}
            {editMode === "restricted" && (
              <div className="flex-1 min-h-0 flex flex-col space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search students..."
                      className="w-full rounded-xl border border-blue-100 bg-slate-50 pl-9 pr-3 py-1.5 text-xs outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === students.length
                          ? []
                          : students.map((s) => s.id)
                      )
                    }
                    className="text-[11px] font-bold text-blue-600 hover:underline shrink-0 cursor-pointer"
                  >
                    {selectedIds.length === students.length ? "Clear All" : "Select All"}
                  </button>
                </div>

                <div className="text-[11px] font-bold text-slate-600">
                  Selected: <span className="text-blue-700">{selectedIds.length}</span> / {students.length} students
                </div>

                <div className="overflow-y-auto space-y-1.5 max-h-56 pr-1">
                  {filteredStudents.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No students found.</p>
                  ) : (
                    filteredStudents.map((s) => {
                      const checked = selectedIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            setSelectedIds((prev) =>
                              prev.includes(s.id)
                                ? prev.filter((id) => id !== s.id)
                                : [...prev, s.id]
                            )
                          }
                          className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                            checked
                              ? "bg-blue-50 border-blue-300 text-blue-950 font-bold"
                              : "bg-white border-slate-100 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-blue-600 shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-300 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{s.fullName}</div>
                            <div className="text-[10px] font-normal text-slate-400 truncate">
                              {s.email} • {s.board}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex-1 rounded-2xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveAccessRule}
                className="flex-1 lean-blue-gradient text-white rounded-2xl py-2.5 text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Access Rule"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col p-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 mb-2.5">
            <div className="text-xs font-extrabold text-slate-900 truncate">
              Admin Preview: {previewFile.displayName}
            </div>
            <button
              type="button"
              onClick={() => setPreviewFile(null)}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-auto rounded-2xl bg-white flex items-center justify-center">
            {previewFile.fileType === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewFile.url}
                alt={previewFile.displayName}
                className="max-h-full max-w-full object-contain p-2"
              />
            ) : (
              <iframe
                src={previewFile.url}
                title={previewFile.displayName}
                className="w-full h-full min-h-[70vh] rounded-2xl border-0"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
