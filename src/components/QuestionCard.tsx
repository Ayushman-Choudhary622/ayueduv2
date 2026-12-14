"use client";

import { useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Star,
  XCircle,
  BookMarked,
} from "lucide-react";
import type { Question } from "@/types";
import { InlineRichText, MarkdownLite } from "./MarkdownLite";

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
}) {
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
    onAnswerResult(question.id, isCorrect);
  }

  function handleSelfCheck(isCorrect: boolean) {
    setSelfResult(isCorrect ? "correct" : "wrong");
    onAnswerResult(question.id, isCorrect);
  }

  const difficultyTone =
    question.difficulty === "Easy"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : question.difficulty === "Hard"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-4 transition-all">
      {/* Meta header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
            Q{index + 1}/{total}
          </span>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
            {question.yearLabel || question.year}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {question.marks} {question.marks === 1 ? "Mark" : "Marks"}
          </span>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 border border-indigo-100">
            {question.type}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${difficultyTone}`}>
            {question.difficulty}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleStar(question.id)}
          title={isStarred ? "Remove from Improvement Book" : "Save to Improvement Book"}
          className={`shrink-0 rounded-xl p-2 border transition-all cursor-pointer ${
            isStarred
              ? "bg-amber-50 border-amber-300 text-amber-500 shadow-sm"
              : "bg-white/80 border-slate-200 text-slate-400 hover:text-amber-500"
          }`}
        >
          <Star className={`h-4 w-4 ${isStarred ? "fill-amber-400" : ""}`} />
        </button>
      </div>

      {/* Optional subject/chapter label (useful in Custom Practice / Improvement Book) */}
      {(question.subjectName || question.chapterName) && (
        <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1.5">
          <BookMarked className="h-3.5 w-3.5" />
          <span>
            {question.subjectName}
            {question.chapterName ? ` • ${question.chapterName}` : ""}
          </span>
        </div>
      )}

      {/* Question Text */}
      <MarkdownLite
        text={question.questionText}
        className="space-y-2 text-[15px] font-medium text-slate-900 leading-relaxed"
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
              className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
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
        <div className="space-y-2.5">
          {mcqOptions.map((opt) => {
            const isSelected = selectedOption === opt.key;
            const isCorrect =
              opt.key.toUpperCase() === question.correctAnswer.toUpperCase();

            let style =
              "bg-white/90 border-blue-100 text-slate-800 hover:border-blue-400 hover:bg-blue-50/60";
            if (selectedOption) {
              if (isCorrect) {
                style = "bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold";
              } else if (isSelected && !isCorrect) {
                style = "bg-rose-50 border-rose-400 text-rose-900";
              } else {
                style = "bg-white/50 border-slate-200 text-slate-400";
              }
            }

            return (
              <button
                key={opt.key}
                type="button"
                disabled={Boolean(selectedOption)}
                onClick={() => handleMcqPick(opt.key)}
                className={`w-full flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm transition-all cursor-pointer disabled:cursor-default ${style}`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-100/80 text-xs font-bold text-blue-800">
                    {opt.key}
                  </span>
                  <span className="min-w-0 flex-1">
                    <InlineRichText text={opt.text || ""} />
                  </span>
                </div>
                {selectedOption && isCorrect && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                )}
                {selectedOption && isSelected && !isCorrect && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </button>
            );
          })}

          {selectedOption && (
            <div
              className={`rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                selfResult === "correct"
                  ? "bg-emerald-50/80 border-emerald-200"
                  : "bg-sky-50/90 border-sky-200"
              }`}
            >
              <div className="font-bold text-slate-900 flex items-center justify-between">
                <span>
                  {selfResult === "correct"
                    ? "Spot on! Correct answer."
                    : `Correct Answer: Option ${question.correctAnswer} (Added to Improvement Book)`}
                </span>
              </div>
              {question.explanation && <MarkdownLite text={question.explanation} />}
            </div>
          )}
        </div>
      )}

      {/* Subjective Reveal Answer + Self-Check */}
      {question.type === "Subjective" && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setAnswerRevealed((v) => !v)}
            className="w-full flex items-center justify-between rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50 border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-800 hover:from-sky-100 hover:to-blue-100 transition-all cursor-pointer"
          >
            <span>{answerRevealed ? "Hide Model Answer" : "Reveal Answer & Marking Scheme"}</span>
            {answerRevealed ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {answerRevealed && (
            <div className="rounded-2xl border border-blue-100 bg-white/95 p-4 space-y-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-1.5">
                  Model Answer
                </div>
                <MarkdownLite
                  text={question.correctAnswer}
                  className="space-y-1.5 text-sm font-medium text-slate-900 leading-relaxed"
                />
              </div>
              {question.explanation && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    CBSE Marking Scheme & Steps
                  </div>
                  <MarkdownLite text={question.explanation} />
                </div>
              )}

              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-600 mb-2">
                  Self-Check: Did your answer match the key points?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelfCheck(true)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold border transition-all cursor-pointer ${
                      selfResult === "correct"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Got it Right
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelfCheck(false)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold border transition-all cursor-pointer ${
                      selfResult === "wrong"
                        ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                        : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    <XCircle className="h-4 w-4" />
                    Got it Wrong
                  </button>
                </div>
                {selfResult === "wrong" && (
                  <p className="mt-2 text-[11px] text-rose-700 font-medium">
                    Saved automatically to your Improvement Book for revision.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Improvement Book Mastered Button */}
      {showMasterButton && onMarkMastered && (
        <div className="pt-2 border-t border-blue-100 flex justify-end">
          <button
            type="button"
            onClick={() => onMarkMastered(question.id)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            <Award className="h-4 w-4" />
            Mark as Mastered
          </button>
        </div>
      )}
    </div>
  );
}
