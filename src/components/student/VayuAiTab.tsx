"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Copy,
  History,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Plus,
  ScanLine,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import type { AiChatThread } from "@/types";
import { compressImageToUnder200KB, formatBytesKB } from "@/lib/imageCompression";
import { MarkdownLite } from "@/components/MarkdownLite";
import { triggerHaptic } from "@/lib/haptics";
import { useToast } from "@/components/ToastProvider";

const SUBJECT_OPTIONS = [
  "Mathematics Standard",
  "Mathematics Basic",
  "Science",
  "Social Science",
  "English",
  "Sanskrit",
  "Artificial Intelligence",
];

export function VayuAiTab({
  initialRemaining,
  dailyLimit,
  prefillPrompt,
  prefillSubject,
  onPrefillConsumed,
  onCreditsChange,
}: {
  initialRemaining: number;
  dailyLimit: number;
  prefillPrompt?: string | null;
  prefillSubject?: string | null;
  onPrefillConsumed?: () => void;
  onCreditsChange: (remaining: number) => void;
}) {
  const { showToast } = useToast();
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
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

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

  useEffect(() => {
    if (prefillPrompt) {
      setPrompt(prefillPrompt);
      if (prefillSubject && SUBJECT_OPTIONS.includes(prefillSubject)) {
        setSubject(prefillSubject);
      }
      setActiveThreadId(null);
      onPrefillConsumed?.();
    }
  }, [prefillPrompt, prefillSubject, onPrefillConsumed]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, sending]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  async function handleImagePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToUnder200KB(file);
      setAttachedImg(compressed.dataUrl);
      setCompressionNote(
        `Scanned & compressed ${formatBytesKB(compressed.originalBytes)} → ${formatBytesKB(compressed.compressedBytes)}`
      );
      triggerHaptic("success");
      showToast("Question image ready!", "success");
    } catch {
      setError("Could not process that image. Please try another.");
      triggerHaptic("error");
    } finally {
      e.target.value = "";
    }
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast("Voice input isn't supported on this browser", "info");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
          triggerHaptic("success");
        }
      };
      rec.onerror = () => {
        setListening(false);
        showToast("Could not hear audio — please try again", "error");
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      triggerHaptic("selection");
      rec.start();
    } catch {
      setListening(false);
      showToast("Microphone access unavailable", "error");
    }
  }

  function toggleListen(msgId: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Audio playback isn't supported on this browser", "info");
      return;
    }
    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = text
      .replace(/[*_`#>$\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utter = new SpeechSynthesisUtterance(plain);
    utter.lang = "en-IN";
    utter.rate = 0.98;
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    triggerHaptic("light");
    window.speechSynthesis.speak(utter);
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic("light");
      showToast("Solution copied!", "success");
    } catch {
      showToast("Could not copy on this device", "error");
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    if (sending) return;
    if (!prompt.trim() && !attachedImg) return;

    triggerHaptic("medium");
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
        triggerHaptic("error");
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
      triggerHaptic("success");
    } catch {
      setError("Network error while contacting vAyu AI.");
      triggerHaptic("error");
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteThread(threadId: string) {
    triggerHaptic("light");
    await fetch(`/api/ai?threadId=${encodeURIComponent(threadId)}`, { method: "DELETE" });
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
    }
    showToast("Chat deleted", "info");
  }

  return (
    <div className="flex flex-col h-[calc(100vh-175px)] min-h-[480px] space-y-2.5 animate-slide-in">
      {/* Header Strip (matches Mockup Part 2) */}
      <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-blue-100 text-blue-700 border border-blue-200/70">
            <ScanLine className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">AyuEdu • vAyu AI</div>
            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-500 fill-amber-400" />
              <span className="text-slate-900 tabular-nums">
                {remaining} / {limit}
              </span>{" "}
              Daily Left
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setShowHistory((v) => !v);
            }}
            className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 flex items-center gap-1 press-scale cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            {threads.length}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setActiveThreadId(null);
              setShowHistory(false);
            }}
            className="rounded-xl lean-blue-gradient px-2.5 py-1.5 text-[11px] font-bold text-white flex items-center gap-1 press-scale cursor-pointer shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>
      </div>

      {/* Saved Chat History */}
      {showHistory && (
        <div className="glass-card rounded-2xl p-3 space-y-2 max-h-48 overflow-y-auto shrink-0 animate-sheet-up">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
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
                    ? "bg-blue-50 border-blue-300 text-blue-900 font-bold"
                    : "bg-white border-slate-100 text-slate-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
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

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {(!activeThread || activeThread.messages.length === 0) && (
          <div className="glass-card rounded-3xl p-5 text-center space-y-4 my-1">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 text-blue-600 border border-blue-200/70">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Scan a Question or Ask Anything
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Instant step-by-step CBSE Board solutions with KaTeX math &amp; marking tips.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {[
                "Prove √5 is irrational",
                "Ohm's Law & V-I graph",
                "4Ws Canvas in AI Cycle",
                "Non-Cooperation causes",
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    setPrompt(starter);
                  }}
                  className="rounded-full bg-sky-50 border border-blue-200/70 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 press-scale cursor-pointer"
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
            {m.role === "user" ? (
              <div className="max-w-[85%] rounded-2xl rounded-br-sm lean-blue-gradient text-white px-4 py-3 text-sm shadow-md shadow-blue-600/15 space-y-2">
                {m.imageUrl && (
                  <div className="rounded-xl overflow-hidden bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.imageUrl}
                      alt="Scanned question"
                      className="max-h-44 w-auto rounded-lg object-contain"
                    />
                  </div>
                )}
                <p className="whitespace-pre-line font-medium">{m.content}</p>
              </div>
            ) : (
              <div className="w-full ai-solution-glow rounded-3xl p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-blue-700">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  vAyu AI — Step-by-Step Board Solution
                </div>

                <MarkdownLite text={m.content} />

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleCopy(m.content)}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 press-scale cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Answer
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleListen(m.id, m.content)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold press-scale cursor-pointer ${
                      speakingMsgId === m.id
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    }`}
                  >
                    {speakingMsgId === m.id ? (
                      <>
                        <Square className="h-3 w-3 fill-white" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Listen
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="ai-solution-glow rounded-3xl p-4 flex items-center gap-2.5 text-xs font-bold text-blue-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            vAyu AI is writing your step-by-step board solution...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Scanner Frame Preview (matches Mockup Part 2) */}
      {attachedImg && (
        <div className="relative rounded-2xl bg-slate-900/90 p-2.5 flex items-center gap-3 text-white shadow-lg shrink-0 animate-sheet-up">
          <div className="relative h-14 w-14 shrink-0 rounded-xl overflow-hidden bg-white border-2 border-sky-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={attachedImg} alt="Scanned preview" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold flex items-center gap-1">
              <Camera className="h-3.5 w-3.5 text-sky-400" />
              Question Scanned ({subject})
            </div>
            {compressionNote && (
              <div className="text-[10px] text-sky-200 truncate mt-0.5">{compressionNote}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setAttachedImg(null);
              setCompressionNote(null);
            }}
            className="rounded-xl p-1.5 bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Floating Bottom Composer */}
      <form
        onSubmit={handleSend}
        className="glass-card rounded-3xl p-2 space-y-1.5 shrink-0 border-blue-200/80 shadow-lg"
      >
        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl bg-sky-50 border border-blue-100 px-2.5 py-1 text-[10.5px] font-bold text-blue-800 outline-none cursor-pointer"
          >
            {SUBJECT_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <span className="text-[10px] font-semibold text-slate-400">CBSE Class 10 Tutor</span>
        </div>

        <div className="flex items-center gap-1">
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
            title="Scan with Camera"
            onClick={() => cameraInputRef.current?.click()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-sky-50 hover:text-blue-700 press-scale cursor-pointer"
          >
            <ScanLine className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            title="Upload Photo"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-sky-50 hover:text-blue-700 press-scale cursor-pointer"
          >
            <ImagePlus className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            title="Voice Input"
            onClick={toggleVoiceInput}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl press-scale cursor-pointer ${
              listening
                ? "bg-rose-100 text-rose-600 animate-pulse"
                : "text-slate-600 hover:bg-sky-50 hover:text-blue-700"
            }`}
          >
            {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>

          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask vAyu anything..."
            className="flex-1 min-w-0 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-400"
          />

          <button
            type="submit"
            disabled={sending || (!prompt.trim() && !attachedImg)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl lean-blue-gradient text-white shadow-md shadow-blue-600/20 disabled:opacity-40 press-scale cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
