"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  File,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { NotesFileItem, NotesFolderItem, NotesItem, NotesManifest } from "@/types";
import { triggerHaptic } from "@/lib/haptics";
import { useToast } from "@/components/ToastProvider";

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getSubjectChipLabel(name: string): string {
  if (name === "Mathematics Standard") return "Maths Std";
  if (name === "Mathematics Basic") return "Maths Basic";
  if (name === "Social Science") return "SST";
  if (name === "Artificial Intelligence") return "AI";
  return name;
}

function getSubjectAccent(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("mathematics standard")) {
    return { bg: "from-sky-50 to-blue-100/80 border-blue-200/70", icon: "text-blue-600 bg-white/90" };
  }
  if (lower.includes("mathematics basic")) {
    return { bg: "from-indigo-50 to-blue-100/70 border-indigo-200/70", icon: "text-indigo-600 bg-white/90" };
  }
  if (lower.includes("science") && !lower.includes("social")) {
    return { bg: "from-emerald-50 to-teal-100/70 border-emerald-200/70", icon: "text-emerald-600 bg-white/90" };
  }
  if (lower.includes("social")) {
    return { bg: "from-amber-50 to-orange-100/60 border-amber-200/70", icon: "text-amber-600 bg-white/90" };
  }
  if (lower.includes("english")) {
    return { bg: "from-violet-50 to-purple-100/70 border-violet-200/70", icon: "text-violet-600 bg-white/90" };
  }
  if (lower.includes("sanskrit")) {
    return { bg: "from-rose-50 to-pink-100/70 border-rose-200/70", icon: "text-rose-600 bg-white/90" };
  }
  return { bg: "from-cyan-50 to-sky-100/70 border-cyan-200/70", icon: "text-cyan-600 bg-white/90" };
}

function findFolderByPath(items: NotesItem[], targetPath: string[]): NotesFolderItem | null {
  if (targetPath.length === 0) return null;
  let currentList: NotesItem[] = items;
  let found: NotesFolderItem | null = null;
  for (const segment of targetPath) {
    const next = currentList.find((i): i is NotesFolderItem => i.kind === "folder" && i.name === segment);
    if (!next) return null;
    found = next;
    currentList = next.children;
  }
  return found;
}

function flattenAllFiles(items: NotesItem[], parentSubject = ""): Array<NotesFileItem & { subjectLabel: string }> {
  const out: Array<NotesFileItem & { subjectLabel: string }> = [];
  for (const item of items) {
    if (item.kind === "file") {
      out.push({ ...item, subjectLabel: parentSubject || "Notes" });
    } else {
      const nextSubject = parentSubject || item.name;
      out.push(...flattenAllFiles(item.children, nextSubject));
    }
  }
  return out;
}

export function NotesTab({
  onOpenDoubts,
}: {
  onOpenDoubts?: () => void;
}) {
  const { showToast } = useToast();
  const [manifest, setManifest] = useState<NotesManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [subjectFilter, setSubjectFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [previewFile, setPreviewFile] = useState<NotesFileItem | null>(null);

  async function loadNotes() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notes");
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setError(json.error || "Could not load notes folders.");
        return;
      }
      const json = (await res.json()) as NotesManifest;
      setManifest(json);
    } catch {
      setError("Network error while loading Short Notes.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, []);

  const subjectFolders = useMemo(
    () => (manifest?.items || []).filter((i): i is NotesFolderItem => i.kind === "folder"),
    [manifest]
  );

  const activeFolder = useMemo(
    () => findFolderByPath(manifest?.items || [], currentPath),
    [manifest, currentPath]
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = activeFolder ? activeFolder.children : manifest?.items || [];

    if (q) {
      // Search recursively across files and folders within current filter/scope
      const scopeItems =
        subjectFilter !== "All" && !activeFolder
          ? subjectFolders.filter((s) => s.name === subjectFilter)
          : baseList;
      const matches: NotesItem[] = [];
      const walk = (list: NotesItem[]) => {
        for (const item of list) {
          if (item.name.toLowerCase().includes(q) || item.path.toLowerCase().includes(q)) {
            matches.push(item);
          }
          if (item.kind === "folder") walk(item.children);
        }
      };
      walk(scopeItems);
      return matches;
    }

    if (!activeFolder && subjectFilter !== "All") {
      return subjectFolders.filter((s) => s.name === subjectFilter);
    }
    return baseList;
  }, [activeFolder, manifest, searchQuery, subjectFilter, subjectFolders]);

  const totalFiles = manifest?.totalFiles || 0;
  const recentFiles = useMemo(() => {
    if (!manifest || totalFiles === 0) return [];
    return flattenAllFiles(manifest.items)
      .filter((f) => subjectFilter === "All" || f.subjectLabel === subjectFilter)
      .slice(0, 8);
  }, [manifest, totalFiles, subjectFilter]);

  function openFolder(folder: NotesFolderItem) {
    triggerHaptic("selection");
    setSearchQuery("");
    setCurrentPath(folder.path.split("/").filter(Boolean));
  }

  function goUp() {
    triggerHaptic("light");
    setCurrentPath((prev) => prev.slice(0, -1));
  }

  function handleDownload(file: NotesFileItem) {
    triggerHaptic("success");
    showToast(`Downloading ${file.name}...`, "info");
    const a = document.createElement("a");
    a.href = file.url;
    a.download = file.name;
    a.click();
  }

  return (
    <div className="space-y-3.5 pb-6 animate-slide-in">
      {/* Header Title Card */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-blue-600" />
            High-Yield Short Notes
          </h2>
          <p className="text-[11px] text-slate-500 font-medium">
            {totalFiles > 0
              ? `${subjectFolders.length} Subjects • ${totalFiles} PDFs & Diagrams`
              : `${subjectFolders.length || 7} Subjects • Organized Folder Library`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            loadNotes();
          }}
          title="Refresh notes"
          className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white border border-slate-200/90 text-slate-600 hover:bg-blue-50 hover:text-blue-600 press-scale cursor-pointer shadow-xs"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search chapters, PDFs, or diagrams..."
          className="w-full rounded-2xl border border-slate-200/90 bg-white/95 pl-10 pr-9 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 shadow-xs"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-2.5 rounded-lg p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Subject Filter Pills */}
      {currentPath.length === 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {["All", ...subjectFolders.map((s) => s.name)].map((sub) => {
            const active = subjectFilter === sub;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  setSubjectFilter(sub);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold press-scale cursor-pointer transition-all ${
                  active
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-blue-50"
                }`}
              >
                {sub === "All" ? "All" : getSubjectChipLabel(sub)}
              </button>
            );
          })}
        </div>
      )}

      {/* Breadcrumb Bar when inside a Folder */}
      {currentPath.length > 0 && (
        <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={goUp}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 press-scale cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600 truncate">
                Notes / {currentPath.slice(0, -1).join(" / ") || "Library"}
              </div>
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {currentPath[currentPath.length - 1]}
              </div>
            </div>
          </div>
          {activeFolder && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
              {activeFolder.totalFiles} {activeFolder.totalFiles === 1 ? "file" : "files"}
            </span>
          )}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card rounded-2xl p-4 flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl shimmer shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/3 rounded shimmer" />
                <div className="h-2.5 w-1/3 rounded shimmer" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error Banner */}
      {!loading && error && (
        <div className="glass-card rounded-3xl p-6 text-center space-y-3 border-rose-200">
          <p className="text-xs font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadNotes}
            className="rounded-xl bg-blue-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Quick Recent Notes Highlights (only on root when files exist) */}
      {!loading && !error && currentPath.length === 0 && !searchQuery && recentFiles.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
            Available Quick Sheets ({recentFiles.length})
          </div>
          <div className="space-y-2.5">
            {recentFiles.slice(0, 4).map((file) => (
              <div
                key={`quick-${file.path}`}
                className="glass-card rounded-3xl p-4 space-y-3 border-blue-100/80"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      file.fileType === "pdf"
                        ? "bg-rose-50 text-rose-600 border border-rose-100"
                        : file.fileType === "image"
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                        : "bg-blue-50 text-blue-600 border border-blue-100"
                    }`}
                  >
                    {file.fileType === "pdf" ? (
                      <FileText className="h-5 w-5" />
                    ) : file.fileType === "image" ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : (
                      <File className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {file.displayName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-bold">
                      <span className="rounded-md bg-blue-50 text-blue-700 px-2 py-0.5">
                        {getSubjectChipLabel(file.subjectLabel)}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 uppercase ${
                          file.fileType === "pdf"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {file.ext.replace(".", "") || file.fileType}
                      </span>
                      <span className="text-slate-400">{formatFileSize(file.sizeBytes)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setPreviewFile(file);
                    }}
                    className="flex-1 lean-blue-gradient text-white text-xs font-bold py-2.5 rounded-xl shadow-sm press-scale cursor-pointer"
                  >
                    Read Notes →
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(file)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 press-scale cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Offline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Folder & File Explorer */}
      {!loading && !error && (
        <div className="space-y-2.5">
          {currentPath.length === 0 && !searchQuery && (
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
              Subject &amp; Chapter Folders
            </div>
          )}

          {visibleItems.length === 0 ? (
            <div className="glass-card rounded-3xl p-7 text-center space-y-2.5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-blue-500 border border-sky-100">
                <FolderOpen className="h-7 w-7" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {searchQuery ? "No matching notes found" : "Notes coming soon"}
              </h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                {searchQuery
                  ? "Try another keyword or clear the search filter."
                  : "This folder is ready for PDFs & diagram images. Add files to public/notes/ in GitHub and they appear here automatically."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5">
              {visibleItems.map((item) => {
                if (item.kind === "folder") {
                  const isSubjectLevel = currentPath.length === 0 && !searchQuery;
                  const accent = getSubjectAccent(item.name);
                  const folderCount = item.children.filter((c) => c.kind === "folder").length;

                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => openFolder(item)}
                      className={`w-full rounded-3xl border p-4 text-left flex items-center justify-between gap-3 press-scale cursor-pointer shadow-xs ${
                        isSubjectLevel
                          ? `bg-gradient-to-br ${accent.bg}`
                          : "glass-card hover:border-blue-300"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-xs border border-white/80 ${
                            isSubjectLevel
                              ? accent.icon
                              : item.totalFiles > 0
                              ? "bg-amber-50 text-amber-600"
                              : "bg-sky-50 text-blue-500"
                          }`}
                        >
                          {item.totalFiles > 0 ? (
                            <FolderOpen className="h-5 w-5" />
                          ) : (
                            <Folder className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-slate-900 truncate">
                            {item.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-semibold text-slate-600">
                            {folderCount > 0 && <span>{folderCount} Chapters</span>}
                            {item.pdfCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-rose-700">
                                <FileText className="h-3 w-3" /> {item.pdfCount} PDF
                              </span>
                            )}
                            {item.imageCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700">
                                <ImageIcon className="h-3 w-3" /> {item.imageCount} Img
                              </span>
                            )}
                            {item.totalFiles === 0 && (
                              <span className="text-slate-400">Empty folder</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          item.totalFiles > 0
                            ? "bg-blue-600 text-white"
                            : "bg-white/80 text-slate-500 border border-slate-200/80"
                        }`}
                      >
                        {item.totalFiles > 0 ? `${item.totalFiles} files` : "Open"}
                      </span>
                    </button>
                  );
                }

                // File Item (PDF, Image, or Document)
                const isPdf = item.fileType === "pdf";
                const isImg = item.fileType === "image";

                return (
                  <div
                    key={item.path}
                    className="glass-card rounded-3xl p-3.5 space-y-3 border-slate-200/80"
                  >
                    <div className="flex items-center gap-3">
                      {isImg ? (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setPreviewFile(item);
                          }}
                          className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50 cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={item.displayName}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                            isPdf
                              ? "bg-rose-50 text-rose-600 border-rose-200/70"
                              : "bg-blue-50 text-blue-600 border-blue-200/70"
                          }`}
                        >
                          {isPdf ? (
                            <FileText className="h-6 w-6" />
                          ) : (
                            <File className="h-6 w-6" />
                          )}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {item.displayName}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] font-semibold">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 uppercase text-[10px] font-bold ${
                              isPdf
                                ? "bg-rose-100 text-rose-700"
                                : isImg
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {isPdf ? (
                              <FileText className="h-3 w-3" />
                            ) : isImg ? (
                              <ImageIcon className="h-3 w-3" />
                            ) : (
                              <File className="h-3 w-3" />
                            )}
                            {isPdf ? "PDF" : isImg ? "IMAGE" : item.ext.replace(".", "") || "FILE"}
                          </span>
                          <span className="text-slate-400">{formatFileSize(item.sizeBytes)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setPreviewFile(item);
                        }}
                        className="flex-1 lean-blue-gradient text-white text-xs font-bold py-2.5 rounded-xl shadow-xs press-scale cursor-pointer"
                      >
                        {isPdf ? "Read PDF →" : isImg ? "View Image →" : "Open File →"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 press-scale cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Doubt Community Teaser Strip (matches mockup bottom card) */}
      {onOpenDoubts && !activeFolder && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic("selection");
            onOpenDoubts();
          }}
          className="w-full glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left press-scale cursor-pointer border-blue-100 hover:border-blue-300"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900">Doubt Community</div>
              <div className="text-[11px] text-slate-500 truncate">
                Stuck on a concept? Ask classmates &amp; vAyu AI →
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
            Open
          </span>
        </button>
      )}

      {/* Built-in PDF / Image Preview Lightbox Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col p-3 animate-slide-in">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 mb-2.5 shadow-lg">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 truncate">
                {previewFile.displayName}
              </div>
              <div className="text-[10px] text-slate-500">
                {previewFile.ext.toUpperCase().replace(".", "")} • {formatFileSize(previewFile.sizeBytes)}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={previewFile.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100"
                title="Open in new tab"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => handleDownload(previewFile)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                title="Download"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto rounded-2xl bg-white flex items-center justify-center">
            {previewFile.fileType === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewFile.url}
                alt={previewFile.displayName}
                className="max-h-full max-w-full object-contain p-2"
              />
            ) : previewFile.fileType === "pdf" ? (
              <iframe
                src={previewFile.url}
                title={previewFile.displayName}
                className="w-full h-full min-h-[70vh] rounded-2xl border-0"
              />
            ) : (
              <div className="p-8 text-center space-y-3">
                <File className="h-10 w-10 text-blue-500 mx-auto" />
                <p className="text-sm font-bold text-slate-800">{previewFile.name}</p>
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl lean-blue-gradient px-4 py-2 text-xs font-bold text-white"
                >
                  Open File <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
