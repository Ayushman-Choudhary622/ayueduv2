"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  History,
  ImagePlus,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type { AiChatThread } from "@/types";
import { compressImageToUnder200KB, formatBytesKB } from "@/lib/imageCompression";
import { MarkdownLite } from "@/components/MarkdownLite";

export function VayuAiTab({
  initialRemaining,
  dailyLimit,
  onCreditsChange,
}: {
  initialRemaining: number;
  dailyLimit: number;
  onCreditsChange: (remaining: number) => void;
}) {
  const [threads, setThreads] = useState<AiChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [limit, setLimit] = useState(dailyLimit);

  const [prompt, setPrompt] = useState("");
  const [subject, setSubject] = useState("Science");
  const [attachedImg, setAttachedImg] = useState<string | null>(null);
  const [compressionNote, setCompressionNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/ai")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.threads)) {
          setThreads(data.threads);
          if (data.threads[0]) setActiveThreadId(data.threads[0].id);
        }
        if (typeof data.remaining === "number") {
          setRemaining(data.remaining);
          onCreditsChange(data.remaining);
        }
        if (typeof data.dailyLimit === "number") setLimit(data.dailyLimit);
      })
      .catch(() => {});
  }, [onCreditsChange]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, sending]);

  async function handleImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToUnder200KB(file);
      setAttachedImg(compressed.dataUrl);
      setCompressionNote(
        `Compressed ${formatBytesKB(compressed.originalBytes)} → ${formatBytesKB(compressed.compressedBytes)}`
      );
    } catch {
      setError("Could not process that image. Please try another.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (sending) return;
    if (!prompt.trim() && !attachedImg) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          imageDataUrl: attachedImg,
          threadId: activeThreadId,
          subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to get response from vAyu AI.");
        if (typeof data.remaining === "number") setRemaining(data.remaining);
        return;
      }

      const updatedThread = data.thread as AiChatThread;
      setThreads((prev) => {
        const exists = prev.some((t) => t.id === updatedThread.id);
        if (exists) {
          return prev.map((t) => (t.id === updatedThread.id ? updatedThread : t));
        }
        return [updatedThread, ...prev];
      });
      setActiveThreadId(updatedThread.id);
      setRemaining(data.remaining);
      onCreditsChange(data.remaining);
      setPrompt("");
      setAttachedImg(null);
      setCompressionNote(null);
    } catch {
      setError("Network error while contacting vAyu AI.");
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteThread(threadId: string) {
    await fetch(`/api/ai?threadId=${encodeURIComponent(threadId)}`, { method: "DELETE" });
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-185px)] min-h-[460px] space-y-3">
      {/* Header Strip */}
      <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl lean-blue-gradient text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900">vAyu AI Tutor</div>
            <div className="text-[10px] font-semibold text-blue-700 flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-500" />
              {remaining} / {limit} daily credits left
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="rounded-xl bg-white border border-blue-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 flex items-center gap-1 cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            Chats ({threads.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveThreadId(null);
              setShowHistory(false);
            }}
            className="rounded-xl lean-blue-gradient px-2.5 py-1.5 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>
      </div>

      {/* Saved Chat History Drawer */}
      {showHistory && (
        <div className="glass-card rounded-2xl p-3 space-y-2 max-h-48 overflow-y-auto shrink-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Recent Doubt Sessions
          </div>
          {threads.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">No saved chats yet.</p>
          ) : (
            threads.map((t) => (
              <div
                key={t.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs border ${
                  t.id === activeThreadId
                    ? "bg-blue-50 border-blue-300 text-blue-900 font-semibold"
                    : "bg-white border-slate-100 text-slate-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId(t.id);
                    setShowHistory(false);
                  }}
                  className="flex-1 text-left truncate cursor-pointer"
                >
                  {t.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteThread(t.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {(!activeThread || activeThread.messages.length === 0) && (
          <div className="glass-card rounded-3xl p-5 text-center space-y-4 my-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-blue-700">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Snap a Question or Ask Any Class 10 Doubt
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Photos are auto-compressed under 200KB for fast, zero-lag solving.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {[
                "Prove root 2 is irrational",
                "Explain Ohm's Law & V-I graph",
                "4Ws Canvas in AI Project Cycle",
                "Non-Cooperation Movement causes",
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setPrompt(starter)}
                  className="rounded-full bg-white border border-blue-100 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeThread?.messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                m.role === "user"
                  ? "lean-blue-gradient text-white rounded-br-sm"
                  : "glass-card text-slate-800 rounded-bl-sm"
              }`}
            >
              {m.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.imageUrl}
                  alt="Attached question"
                  className="mb-2 max-h-48 rounded-xl object-contain bg-white/90"
                />
              )}
              {m.role === "user" ? (
                <p className="whitespace-pre-line">{m.content}</p>
              ) : (
                <MarkdownLite text={m.content} />
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="glass-card rounded-2xl px-4 py-3 text-xs font-semibold text-blue-700 flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              vAyu AI is writing your step-by-step solution...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="glass-card rounded-3xl p-2.5 space-y-2 shrink-0 border border-blue-200/80"
      >
        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700">
            {error}
          </div>
        )}

        {attachedImg && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-sky-50 p-2 border border-sky-200">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={attachedImg}
                alt="Preview"
                className="h-11 w-11 rounded-xl object-cover border border-white"
              />
              <div className="text-[11px]">
                <div className="font-bold text-slate-800">Question photo ready</div>
                {compressionNote && (
                  <div className="text-emerald-700 font-medium">{compressionNote}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedImg(null);
                setCompressionNote(null);
              }}
              className="rounded-lg p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 px-1">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-800 outline-none"
          >
            {["Mathematics", "Science", "SST", "English", "Sanskrit", "AI"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="text-[10px] text-slate-400">CBSE / Board Tutor</span>
        </div>

        <div className="flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImagePicked}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleImagePicked}
          />

          <button
            type="button"
            title="Upload Question Photo"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-blue-700 hover:bg-sky-100 cursor-pointer"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Camera Capture"
            onClick={() => cameraInputRef.current?.click()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-blue-700 hover:bg-sky-100 cursor-pointer"
          >
            <Camera className="h-4 w-4" />
          </button>

          <textarea
            rows={1}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask a Class 10 doubt..."
            className="flex-1 resize-none rounded-2xl bg-white/90 border border-blue-100 px-3 py-2.5 text-sm outline-none focus:border-blue-400 max-h-24"
          />

          <button
            type="submit"
            disabled={sending || (!prompt.trim() && !attachedImg)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl lean-blue-gradient text-white shadow-md disabled:opacity-45 cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
