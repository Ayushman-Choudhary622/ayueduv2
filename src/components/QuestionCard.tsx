"use client";

import { useState } from "react";
import {
  Award,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import type { Question } from "@/types";
import { InlineRichText, MarkdownLite } from "./MarkdownLite";
import { triggerHaptic } from "@/lib/haptics";
import { useToast } from "@/components/ToastProvider";

export function QuestionCard({
  question,
  index,
  total,
  isStarred,
  initialStatus,
  showMasterButton,
  onToggleStar,
  onAnswerResult,
  onMarkMastered,
  onAskVayu,
}: {
  question: Question;
  index: number;
  total: number;
  isStarred: boolean;
  initialStatus?: "correct" | "wrong" | null;
  showMasterButton?: boolean;
  onToggleStar: (questionId: string) => void;
  onAnswerResult: (questionId: string, isCorrect: boolean) => void;
  onMarkMastered?: (questionId: string) => void;
  onAskVayu?: (prompt: string, subject?: string) => void;
}) {
  const { showToast } = useToast();
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [selfResult, setSelfResult] = useState<"correct" | "wrong" | null>(
    initialStatus || null
  );
  const [zoomImg, setZoomImg] = useState(false);

  const mcqOptions = [
    { key: "A", text: question.optionA },
    { key: "B", text: question.optionB },
    { key: "C", text: question.optionC },
    { key: "D", text: question.optionD },
  ].filter((o) => Boolean(o.text));

  function handleMcqPick(optionKey: string) {
    if (selectedOption) return;
    setSelectedOption(optionKey);
    const isCorrect = optionKey.toUpperCase() === question.correctAnswer.toUpperCase();
    setSelfResult(isCorrect ? "correct" : "wrong");
    triggerHaptic(isCorrect ? "success" : "error");
    if (isCorrect) {
      showToast("Spot on! Correct answer.", "success");
    } else {
      showToast("Added to Improvement Book for revision", "info");
    }
    onAnswerResult(question.id, isCorrect);
  }

  function handleSelfCheck(isCorrect: boolean) {
    setSelfResult(isCorrect ? "correct" : "wrong");
    triggerHaptic(isCorrect ? "success" : "error");
    showToast(
      isCorrect
        ? "Great job! Marked as correct."
        : "Saved to Improvement Book for quick revision.",
      isCorrect ? "success" : "info"
    );
    onAnswerResult(question.id, isCorrect);
  }

  async function handleCopyAnswer() {
    try {
      const content =
        question.type === "MCQ"
          ? `Answer: Option ${question.correctAnswer}\n\n${question.explanation || ""}`
          : `${question.correctAnswer}\n\n${question.explanation || ""}`;
      await navigator.clipboard.writeText(content.trim());
      triggerHaptic("light");
      showToast("Answer copied!", "success");
    } catch {
      showToast("Could not copy on this device", "error");
    }
  }

  // Split multi-line subjective model answers into clean tactile step cards (mockup Part 2)
  const answerSteps = question.correctAnswer
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const useStepCards =
    question.type === "Subjective" && answerSteps.length >= 2 && answerSteps.length <= 16;

  const weightBadge =
    question.marks >= 3
      ? "High Weightage"
      : question.difficulty;

  const difficultyTone =
    question.difficulty === "Easy"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
      : question.difficulty === "Hard"
      ? "bg-rose-50 text-rose-700 border-rose-200/80"
      : "bg-amber-50 text-amber-700 border-amber-200/80";

  return (
    <div className="space-y-3 animate-slide-in">
      {/* Main Question Card */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Meta header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              {question.yearLabel || question.year}
            </span>
            <span className="rounded-full bg-sky-50 border border-sky-200/80 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
              {question.marks} {question.marks === 1 ? "Mark" : "Marks"}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${difficultyTone}`}>
              {weightBadge}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              onToggleStar(question.id);
              showToast(
                isStarred ? "Removed bookmark" : "Bookmarked to Improvement Book",
                "info"
              );
            }}
            className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border press-scale cursor-pointer ${
              isStarred
                ? "bg-amber-50 border-amber-300 text-amber-700 shadow-xs"
                : "bg-white border-slate-200 text-slate-500 hover:text-amber-600"
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isStarred ? "fill-amber-400 text-amber-500" : ""}`} />
            {isStarred ? "Bookmarked" : `Q${index + 1}/${total}`}
          </button>
        </div>

        {(question.subjectName || question.chapterName) && (
          <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1.5">
            <BookMarked className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {question.subjectName}
              {question.chapterName ? ` • ${question.chapterName}` : ""}
            </span>
          </div>
        )}

        {/* Question Text */}
        <MarkdownLite
          text={question.questionText}
          className="space-y-2 text-[15.5px] font-semibold text-slate-900 leading-relaxed"
        />

        {/* Optional Diagram / Image */}
        {question.imageUrl && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.imageUrl}
              alt="Question diagram"
              onClick={() => setZoomImg(true)}
              className="max-h-56 w-auto rounded-2xl border border-blue-100 object-contain bg-white cursor-zoom-in"
            />
            {zoomImg && (
              <div
                onClick={() => setZoomImg(false)}
                className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={question.imageUrl}
                  alt="Zoomed question diagram"
                  className="max-h-[85vh] max-w-full rounded-2xl object-contain bg-white p-2"
                />
              </div>
            )}
          </div>
        )}

        {/* MCQ Options */}
        {question.type === "MCQ" && mcqOptions.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {mcqOptions.map((opt) => {
              const isSelected = selectedOption === opt.key;
              const isCorrect =
                opt.key.toUpperCase() === question.correctAnswer.toUpperCase();

              let style =
                "bg-slate-50/70 border-slate-200/90 text-slate-800 hover:border-blue-400 hover:bg-blue-50/60";
              let badgeStyle = "bg-white border border-slate-200 text-slate-700";

              if (selectedOption) {
                if (isCorrect) {
                  style = "bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold";
                  badgeStyle = "bg-emerald-500 text-white border-emerald-500";
                } else if (isSelected && !isCorrect) {
                  style = "bg-rose-50 border-rose-400 text-rose-900";
                  badgeStyle = "bg-rose-500 text-white border-rose-500";
                } else {
                  style = "bg-white/60 border-slate-200/70 text-slate-400";
                }
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={Boolean(selectedOption)}
                  onClick={() => handleMcqPick(opt.key)}
                  className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm transition-all cursor-pointer disabled:cursor-default press-scale ${style}`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span
                      className={`mt-0.5 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${badgeStyle}`}
                    >
                      {opt.key}
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <InlineRichText text={opt.text || ""} />
                    </span>
                  </div>
                  {selectedOption && isCorrect && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {selectedOption && isSelected && !isCorrect && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                  )}
                </button>
              );
            })}

            {selectedOption && (
              <div
                className={`rounded-2xl border p-4 space-y-2.5 animate-sheet-up ${
                  selfResult === "correct"
                    ? "bg-emerald-50/85 border-emerald-200"
                    : "bg-sky-50/90 border-sky-200"
                }`}
              >
                <div className="text-xs font-extrabold text-slate-900 flex items-center justify-between gap-2">
                  <span>
                    {selfResult === "correct"
                      ? "Spot on! Correct answer."
                      : `Correct Answer: Option ${question.correctAnswer}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyAnswer}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {onAskVayu && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          onAskVayu(
                            `Explain this Class 10 question step-by-step:\n${question.questionText}`,
                            question.subjectName
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[10px] font-bold text-white cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" /> Ask vAyu
                      </button>
                    )}
                  </div>
                </div>
                {question.explanation && <MarkdownLite text={question.explanation} />}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Subjective Interactive Model Answer (CBSE Marking Key) */}
      {question.type === "Subjective" && (
        <>
          <div className="glass-card rounded-3xl overflow-hidden border-blue-100/90">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setAnswerRevealed((v) => !v);
              }}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-blue-50/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-blue-700">
                  <Award className="h-4.5 w-4.5" />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    Model Answer (CBSE Marking Key)
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {answerRevealed ? "Tap to hide solution steps" : "Tap to reveal step-by-step marking scheme"}
                  </div>
                </div>
              </div>
              {answerRevealed ? (
                <ChevronUp className="h-5 w-5 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="h-5 w-5 text-slate-500 shrink-0" />
              )}
            </button>

            {answerRevealed && (
              <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3 animate-sheet-up">
                {useStepCards ? (
                  <div className="space-y-2">
                    {answerSteps.map((step, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-slate-50/90 border border-slate-100 px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed"
                      >
                        <MarkdownLite
                          text={step}
                          className="space-y-1 text-sm font-medium text-slate-800 leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl bg-slate-50/90 border border-slate-100 p-3.5">
                    <MarkdownLite
                      text={question.correctAnswer}
                      className="space-y-1.5 text-sm font-medium text-slate-900 leading-relaxed"
                    />
                  </div>
                )}

                {question.explanation && (
                  <div className="rounded-2xl bg-amber-50/85 border border-amber-200/80 p-3 space-y-1">
                    <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      {question.marks}/{question.marks} Marks Value Points
                    </div>
                    <MarkdownLite
                      text={question.explanation}
                      className="space-y-1 text-xs font-medium text-amber-950 leading-relaxed"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyAnswer}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 press-scale cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Answer
                  </button>
                  {onAskVayu && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        onAskVayu(
                          `Explain this Class 10 board question in simple steps:\n${question.questionText}`,
                          question.subjectName
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 press-scale cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Explain with vAyu AI
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Tactile Self-Check Rating Card */}
          <div className="glass-card rounded-3xl p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-slate-800">
              Tactile self-check rating
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSelfCheck(true)}
                className={`flex items-center justify-center gap-1.5 rounded-2xl py-3 text-sm font-extrabold border press-scale cursor-pointer transition-all ${
                  selfResult === "correct"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-600/25"
                    : "bg-emerald-500 text-white border-emerald-500 hover:bg-emerald-600 shadow-sm"
                }`}
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                Got it Right!
              </button>
              <button
                type="button"
                onClick={() => handleSelfCheck(false)}
                className={`flex flex-col items-center justify-center rounded-2xl py-2.5 px-2 text-sm font-extrabold border press-scale cursor-pointer transition-all ${
                  selfResult === "wrong"
                    ? "bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-600/25"
                    : "bg-rose-500 text-white border-rose-500 hover:bg-rose-600 shadow-sm"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <XCircle className="h-4.5 w-4.5" />
                  Got it Wrong
                </span>
              </button>
            </div>
            <p className="text-right text-[10px] font-semibold text-slate-400">
              {selfResult === "wrong"
                ? "✓ Added to your Improvement Book for revision"
                : "Wrong answers auto-add to Improvement Book"}
            </p>
          </div>
        </>
      )}

      {/* Improvement Book Mastered Button */}
      {showMasterButton && onMarkMastered && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("success");
              showToast("Marked as Mastered!", "success");
              onMarkMastered(question.id);
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold shadow-md press-scale cursor-pointer"
          >
            <Award className="h-4 w-4" />
            Mark as Mastered
          </button>
        </div>
      )}
    </div>
  );
}
