"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowBigUp,
  ImagePlus,
  Loader2,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { DoubtPost } from "@/types";
import { compressImageToUnder200KB, formatBytesKB } from "@/lib/imageCompression";
import { MarkdownLite } from "@/components/MarkdownLite";
import { triggerHaptic } from "@/lib/haptics";
import { useToast } from "@/components/ToastProvider";

const SUBJECT_FILTERS = [
  "All",
  "Mathematics Standard",
  "Mathematics Basic",
  "Science",
  "Social Science",
  "English",
  "Sanskrit",
  "Artificial Intelligence",
];

export function DoubtsTab({
  currentUserId,
  selectedDoubtId,
  onSelectDoubt,
}: {
  currentUserId: string;
  selectedDoubtId: string | null;
  onSelectDoubt: (doubtId: string | null, title?: string) => void;
}) {
  const { showToast } = useToast();
  const [doubts, setDoubts] = useState<DoubtPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAskModal, setShowAskModal] = useState(false);

  // Ask Doubt form
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathematics Standard");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imgNote, setImgNote] = useState("");
  const [posting, setPosting] = useState(false);

  // Reply composer
  const [replyText, setReplyText] = useState("");
  const [replyImg, setReplyImg] = useState("");
  const [replying, setReplying] = useState(false);

  async function loadDoubts() {
    setLoading(true);
    try {
      const res = await fetch("/api/doubts");
      if (res.ok) {
        const json = await res.json();
        setDoubts(json.doubts || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDoubts();
  }, []);

  const filteredDoubts = useMemo(() => {
    return doubts.filter((d) => {
      if (subjectFilter !== "All" && d.subject.toLowerCase() !== subjectFilter.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q) ||
          d.subject.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doubts, subjectFilter, searchQuery]);

  const activeDoubt = useMemo(
    () => doubts.find((d) => d.id === selectedDoubtId) || null,
    [doubts, selectedDoubtId]
  );

  async function handlePickImage(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "doubt" | "reply"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file);
    if (target === "doubt") {
      setImageUrl(compressed.dataUrl);
      setImgNote(
        `Compressed ${formatBytesKB(compressed.originalBytes)} → ${formatBytesKB(compressed.compressedBytes)}`
      );
    } else {
      setReplyImg(compressed.dataUrl);
    }
    e.target.value = "";
  }

  async function handleCreateDoubt(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setPosting(true);
    try {
      const res = await fetch("/api/doubts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          subject,
          description: description.trim(),
          imageUrl: imageUrl || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.doubt) {
        setDoubts((prev) => [json.doubt, ...prev]);
        setTitle("");
        setDescription("");
        setImageUrl("");
        setImgNote("");
        setShowAskModal(false);
        triggerHaptic("success");
        showToast("Doubt posted! vAyu AI solution added.", "success");
        onSelectDoubt(json.doubt.id, json.doubt.title);
      } else {
        showToast(json.error || "Could not post doubt.", "error");
        triggerHaptic("error");
      }
    } finally {
      setPosting(false);
    }
  }

  async function handleUpvoteDoubt(doubtId: string) {
    const res = await fetch(`/api/doubts/${doubtId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upvote_doubt" }),
    });
    const json = await res.json();
    if (res.ok && json.doubt) {
      setDoubts((prev) => prev.map((d) => (d.id === doubtId ? json.doubt : d)));
    }
  }

  async function handleUpvoteReply(doubtId: string, replyId: string) {
    const res = await fetch(`/api/doubts/${doubtId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upvote_reply", replyId }),
    });
    const json = await res.json();
    if (res.ok && json.doubt) {
      setDoubts((prev) => prev.map((d) => (d.id === doubtId ? json.doubt : d)));
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDoubt || (!replyText.trim() && !replyImg)) return;
    setReplying(true);
    try {
      const res = await fetch(`/api/doubts/${activeDoubt.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          content: replyText.trim(),
          imageUrl: replyImg || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.doubt) {
        setDoubts((prev) =>
          prev.map((d) => (d.id === activeDoubt.id ? json.doubt : d))
        );
        setReplyText("");
        setReplyImg("");
      }
    } finally {
      setReplying(false);
    }
  }

  // Detail View of a Doubt
  if (activeDoubt) {
    const sortedReplies = [...activeDoubt.replies].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    const isUpvoted = activeDoubt.upvotes.includes(currentUserId);

    return (
      <div className="space-y-4 pb-6">
        <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
              {activeDoubt.subject}
            </span>
            <span className="text-[11px] text-slate-400">
              by {activeDoubt.authorName}
            </span>
          </div>

          <h2 className="text-base font-extrabold text-slate-900">
            {activeDoubt.title}
          </h2>
          <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
            {activeDoubt.description}
          </p>

          {activeDoubt.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeDoubt.imageUrl}
              alt="Doubt attachment"
              className="max-h-60 rounded-2xl border border-blue-100 object-contain bg-white"
            />
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleUpvoteDoubt(activeDoubt.id)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer transition-all ${
                isUpvoted
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-blue-50"
              }`}
            >
              <ArrowBigUp className="h-4 w-4" />
              {activeDoubt.upvotes.length} Helpful
            </button>
            <span className="text-xs text-slate-500 font-medium">
              {activeDoubt.replies.length} Replies
            </span>
          </div>
        </div>

        {/* Replies */}
        <div className="space-y-2.5">
          {sortedReplies.map((rep) => {
            const repUpvoted = rep.upvotes.includes(currentUserId);
            return (
              <div
                key={rep.id}
                className={`rounded-3xl p-4 space-y-2 border ${
                  rep.isAi
                    ? "bg-gradient-to-br from-sky-50 via-blue-50/90 to-indigo-50 border-blue-200 shadow-sm"
                    : "glass-card border-white/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {rep.isAi ? (
                      <span className="inline-flex items-center gap-1 rounded-full lean-blue-gradient px-2.5 py-0.5 text-[10px] font-bold text-white">
                        <Sparkles className="h-3 w-3" />
                        {rep.authorName}
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-800">
                        {rep.authorName}
                      </span>
                    )}
                    {rep.isPinned && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700">
                        <Pin className="h-3 w-3" />
                        Pinned Solution
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpvoteReply(activeDoubt.id, rep.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold border cursor-pointer ${
                      repUpvoted
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    <ArrowBigUp className="h-3.5 w-3.5" />
                    {rep.upvotes.length}
                  </button>
                </div>

                <MarkdownLite text={rep.content} />

                {rep.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={rep.imageUrl}
                    alt="Reply diagram"
                    className="max-h-48 rounded-xl border border-blue-100 object-contain bg-white"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Add Community Reply */}
        <form onSubmit={handleSendReply} className="glass-card rounded-3xl p-3 space-y-2">
          {replyImg && (
            <div className="flex items-center justify-between bg-sky-50 rounded-xl p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={replyImg} alt="Reply preview" className="h-12 w-12 rounded-lg object-cover" />
              <button
                type="button"
                onClick={() => setReplyImg("")}
                className="text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-blue-700 hover:bg-sky-100 cursor-pointer">
              <ImagePlus className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePickImage(e, "reply")}
              />
            </label>
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Help a classmate with your explanation..."
              className="flex-1 rounded-2xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={replying || (!replyText.trim() && !replyImg)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl lean-blue-gradient text-white shadow-md disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Community Forum List View
  return (
    <div className="space-y-3.5 pb-6">
      {/* Header + Ask Doubt CTA */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doubts..."
            className="w-full rounded-2xl border border-blue-100 bg-white/90 pl-10 pr-3 py-2.5 text-sm outline-none focus:border-blue-400"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAskModal(true)}
          className="shrink-0 lean-blue-gradient text-white font-bold px-4 py-2.5 rounded-2xl text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Ask Doubt
        </button>
      </div>

      {/* Subject Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {SUBJECT_FILTERS.map((sub) => (
          <button
            key={sub}
            type="button"
            onClick={() => setSubjectFilter(sub)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              subjectFilter === sub
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-600 border border-blue-100 hover:bg-blue-50"
            }`}
          >
            {sub}
          </button>
        ))}
      </div>

      {/* Ask Doubt Modal */}
      {showAskModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleCreateDoubt}
            className="w-full max-w-md rounded-3xl bg-white p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Post a Doubt (Instant vAyu AI Reply)
              </h3>
              <button
                type="button"
                onClick={() => setShowAskModal(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-blue-100 bg-slate-50 px-3 py-2 text-sm outline-none"
              >
                {SUBJECT_FILTERS.filter((s) => s !== "All").map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Doubt Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., How to solve quadratic word problem on upstream speed?"
                className="w-full rounded-xl border border-blue-100 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe where you got stuck..."
                className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-blue-300 bg-sky-50/60 py-2.5 px-3 text-xs font-semibold text-blue-700 cursor-pointer">
                <ImagePlus className="h-4 w-4" />
                {imageUrl ? "Change Attached Photo" : "Attach Question Photo (Auto <200KB)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePickImage(e, "doubt")}
                />
              </label>
              {imgNote && (
                <p className="mt-1 text-[11px] text-emerald-700 font-medium">{imgNote}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={posting}
              className="w-full lean-blue-gradient text-white font-bold py-3 rounded-2xl shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {posting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Posting & Generating AI Solution...
                </>
              ) : (
                "Post Doubt"
              )}
            </button>
          </form>
        </div>
      )}

      {/* Doubts Feed */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-card rounded-3xl p-4 space-y-2.5">
              <div className="h-4 w-24 rounded-full shimmer" />
              <div className="h-4 w-3/4 rounded shimmer" />
              <div className="h-3 w-full rounded shimmer" />
            </div>
          ))}
        </div>
      ) : filteredDoubts.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
          No doubts found. Be the first to ask!
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDoubts.map((doubt) => (
            <button
              key={doubt.id}
              type="button"
              onClick={() => onSelectDoubt(doubt.id, doubt.title)}
              className="w-full glass-card rounded-3xl p-4 text-left hover:border-blue-300 transition-all space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[10px] font-bold">
                    {doubt.subject}
                  </span>
                  {doubt.isPinned && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                      <Pin className="h-2.5 w-2.5" />
                      Pinned
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">{doubt.authorName}</span>
              </div>

              <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2">
                {doubt.title}
              </h3>
              <p className="text-xs text-slate-600 line-clamp-2">{doubt.description}</p>

              <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-blue-700">
                    <ArrowBigUp className="h-4 w-4" />
                    {doubt.upvotes.length}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" />
                    {doubt.replies.length} replies
                  </span>
                </div>
                {doubt.replies.some((r) => r.isAi) && (
                  <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                    <Sparkles className="h-3 w-3" />
                    vAyu AI Solved
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
