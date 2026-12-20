"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  RotateCcw,
  Square,
  Star,
  Target,
  Trophy,
} from "lucide-react";
import type { Chapter, ChapterQuestionCounts, DifficultyLevel, Question, Subject } from "@/types";
import { QuestionCard } from "@/components/QuestionCard";
import { triggerHaptic } from "@/lib/haptics";

export function CustomPracticeTab({
  subjects,
  chapters,
  questions,
  chapterCounts,
  loadingSubjectId,
  onEnsureSubjectQuestions,
  starredIds,
  inSession,
  onStartSession,
  onEndSession,
  onToggleStar,
  onRecordWrong,
  onQuestionSolved,
  onAskVayu,
}: {
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  chapterCounts?: Record<string, ChapterQuestionCounts>;
  loadingSubjectId?: string | null;
  onEnsureSubjectQuestions?: (subjectId: string) => void;
  starredIds: Set<string>;
  inSession: boolean;
  onStartSession: (title: string) => void;
  onEndSession: () => void;
  onToggleStar: (questionId: string) => void;
  onRecordWrong: (questionId: string) => void;
  onQuestionSolved?: (questionId: string) => void;
  onAskVayu?: (prompt: string, subject?: string) => void;
}) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || "");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "Mixed">("Mixed");
  const [questionCount, setQuestionCount] = useState<number>(20);

  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [sessionResults, setSessionResults] = useState<Record<string, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!selectedSubjectId && subjects[0]?.id) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    if (selectedSubjectId && onEnsureSubjectQuestions) {
      onEnsureSubjectQuestions(selectedSubjectId);
    }
  }, [selectedSubjectId, onEnsureSubjectQuestions]);

  useEffect(() => {
    if (!inSession || showSummary) return;
    const t = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [inSession, showSummary]);

  const availableChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subjectId === selectedSubjectId)
        .sort((a, b) => a.chapterNumber - b.chapterNumber),
    [chapters, selectedSubjectId]
  );

  const matchingPool = useMemo(() => {
    const chSet = new Set(
      selectedChapterIds.length > 0
        ? selectedChapterIds
        : availableChapters.map((c) => c.id)
    );
    return questions.filter((q) => {
      if (q.subjectId !== selectedSubjectId) return false;
      if (!chSet.has(q.chapterId)) return false;
      if (difficulty !== "Mixed" && q.difficulty !== difficulty) return false;
      return true;
    });
  }, [questions, selectedSubjectId, selectedChapterIds, availableChapters, difficulty]);

  function toggleChapter(chId: string) {
    triggerHaptic("selection");
    setSelectedChapterIds((prev) =>
      prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
    );
  }

  function handleLaunchPractice() {
    if (matchingPool.length === 0) return;
    triggerHaptic("medium");
    const shuffled = [...matchingPool].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, Math.min(questionCount, shuffled.length));
    const sub = subjects.find((s) => s.id === selectedSubjectId);

    setSessionQuestions(
      chosen.map((q) => ({
        ...q,
        subjectName: sub?.name,
        chapterName: chapters.find((c) => c.id === q.chapterId)?.name,
      }))
    );
    setSessionIndex(0);
    setSessionResults({});
    setElapsedSeconds(0);
    setShowSummary(false);
    onStartSession(`${sub?.name || "Custom"} Practice`);
  }

  if (inSession && sessionQuestions.length > 0) {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;

    if (showSummary) {
      const answeredCount = Object.keys(sessionResults).length;
      const correctCount = Object.values(sessionResults).filter(Boolean).length;
      const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

      return (
        <div className="glass-card rounded-3xl p-6 text-center space-y-5 my-2 animate-sheet-up">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl lean-blue-gradient text-white shadow-lg shadow-blue-600/30">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Practice Complete!</h3>
            <p className="text-xs text-slate-500 mt-1">
              Time taken: <strong>{mins}m {secs}s</strong> • Wrong answers synced to Improvement Book.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            <div className="rounded-2xl bg-blue-50 p-3 border border-blue-100">
              <div className="text-lg font-extrabold text-blue-700">{sessionQuestions.length}</div>
              <div className="text-[11px] font-semibold text-slate-600">Questions</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-100">
              <div className="text-lg font-extrabold text-emerald-700">{correctCount}</div>
              <div className="text-[11px] font-semibold text-slate-600">Correct</div>
            </div>
            <div className="rounded-2xl bg-sky-50 p-3 border border-sky-100">
              <div className="text-lg font-extrabold text-sky-700">{accuracy}%</div>
              <div className="text-[11px] font-semibold text-slate-600">Accuracy</div>
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setSessionIndex(0);
                setShowSummary(false);
              }}
              className="flex-1 rounded-2xl border border-blue-200 bg-white py-3 text-xs font-bold text-blue-700 hover:bg-blue-50 press-scale cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="h-4 w-4" />
              Review Answers
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                onEndSession();
              }}
              className="flex-1 rounded-2xl lean-blue-gradient py-3 text-xs font-bold text-white shadow-md press-scale cursor-pointer"
            >
              New Session
            </button>
          </div>
        </div>
      );
    }

    const activeQ = sessionQuestions[sessionIndex];

    return (
      <div className="space-y-3.5 pb-24 animate-slide-in">
        <div className="glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="font-extrabold text-blue-800">
            Q{sessionIndex + 1} / {sessionQuestions.length}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 font-bold text-blue-700 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700">
            {difficulty}
          </span>
        </div>

        <QuestionCard
          key={activeQ.id}
          question={activeQ}
          index={sessionIndex}
          total={sessionQuestions.length}
          isStarred={starredIds.has(activeQ.id)}
          initialStatus={
            sessionResults[activeQ.id] === true
              ? "correct"
              : sessionResults[activeQ.id] === false
              ? "wrong"
              : null
          }
          onToggleStar={onToggleStar}
          onAnswerResult={(qId, isCorrect) => {
            setSessionResults((prev) => ({ ...prev, [qId]: isCorrect }));
            onQuestionSolved?.(qId);
            if (!isCorrect) onRecordWrong(qId);
          }}
          onAskVayu={onAskVayu}
        />

        {/* Sticky Practice Bottom Controls */}
        <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-lg glass-nav border-t px-3.5 py-2.5 flex items-center gap-2.5">
            <button
              type="button"
              disabled={sessionIndex === 0}
              onClick={() => {
                triggerHaptic("selection");
                setSessionIndex((i) => Math.max(0, i - 1));
              }}
              className="flex-1 flex items-center justify-center gap-1 rounded-2xl bg-white border border-slate-200 py-2.5 text-xs font-bold text-slate-700 disabled:opacity-40 press-scale cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            {sessionIndex < sessionQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  setSessionIndex((i) => i + 1);
                }}
                className="flex-1 flex items-center justify-center gap-1 rounded-2xl lean-blue-gradient py-2.5 text-xs font-bold text-white shadow-md press-scale cursor-pointer"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("success");
                  setShowSummary(true);
                }}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white shadow-md press-scale cursor-pointer"
              >
                <Trophy className="h-4 w-4" />
                Finish
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 pb-6 animate-slide-in">
      {/* Arena Title */}
      <h2 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2 px-0.5">
        <Target className="h-5 w-5 text-rose-500" />
        Custom Practice Arena
      </h2>

      {/* Assemble Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50 border border-blue-200/70 p-4 flex items-center justify-between gap-3 shadow-xs">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Assemble Your Board Test</h3>
          <p className="text-[11px] font-medium text-slate-500 mt-0.5">
            Shuffled &amp; Timer-ready • Instant marking key
          </p>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm border border-blue-100">
          <Target className="h-6 w-6 text-blue-600" />
        </div>
      </div>

      {/* Subject Dropdown Selector */}
      <div className="glass-card rounded-2xl p-3">
        <select
          value={selectedSubjectId}
          onChange={(e) => {
            triggerHaptic("selection");
            setSelectedSubjectId(e.target.value);
            setSelectedChapterIds([]);
          }}
          className="w-full rounded-xl bg-transparent text-sm font-extrabold text-slate-900 outline-none cursor-pointer"
        >
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>
      </div>

      {/* Chapter Selector Card */}
      <div className="glass-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-800">
            Chapter Selector ({selectedChapterIds.length || "All"})
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setSelectedChapterIds(
                selectedChapterIds.length === availableChapters.length
                  ? []
                  : availableChapters.map((c) => c.id)
              );
            }}
            className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
          >
            {selectedChapterIds.length === availableChapters.length ? "Clear" : "Select All"}
          </button>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {availableChapters.map((ch) => {
            const checked = selectedChapterIds.includes(ch.id);
            const count =
              chapterCounts?.[ch.id]?.total ??
              questions.filter((q) => q.chapterId === ch.id).length;
            const isImportant = count >= 150;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => toggleChapter(ch.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs transition-all press-scale cursor-pointer ${
                  checked
                    ? "bg-blue-50 border-blue-400 text-blue-950 font-bold"
                    : "bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-blue-50/50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {checked ? (
                    <CheckSquare className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                  ) : (
                    <Square className="h-4.5 w-4.5 text-slate-300 shrink-0" />
                  )}
                  <span className="truncate">{ch.name}</span>
                  {isImportant && (
                    <span className="shrink-0 rounded-md bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[9px] font-extrabold">
                      Important
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 font-bold shrink-0 tabular-nums">
                  {count} Qs
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty Segmented Control */}
      <div className="glass-card rounded-2xl p-1.5 grid grid-cols-4 gap-1">
        {(["Easy", "Medium", "Hard", "Mixed"] as const).map((level) => {
          const active = difficulty === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setDifficulty(level);
              }}
              className={`rounded-xl py-2 text-xs font-bold press-scale cursor-pointer transition-all flex items-center justify-center gap-1 ${
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "text-slate-600 hover:bg-blue-50"
              }`}
            >
              {level === "Mixed" && (
                <Star className={`h-3 w-3 ${active ? "fill-amber-300 text-amber-300" : "fill-amber-400 text-amber-400"}`} />
              )}
              {level}
            </button>
          );
        })}
      </div>

      {/* Question Count Selector */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { cnt: 10, est: "~15 mins" },
          { cnt: 20, est: "~30 mins" },
          { cnt: 30, est: "~45 mins" },
        ].map((opt) => {
          const active = questionCount === opt.cnt;
          return (
            <button
              key={opt.cnt}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setQuestionCount(opt.cnt);
              }}
              className={`rounded-2xl py-2.5 px-2 border text-center press-scale cursor-pointer transition-all ${
                active
                  ? "bg-sky-50 border-blue-400 text-blue-900 shadow-xs"
                  : "bg-white border-slate-200/80 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="text-xs font-extrabold">{opt.cnt} Qs</div>
              <div className="text-[10px] font-semibold text-slate-400">{opt.est}</div>
            </button>
          );
        })}
      </div>

      {/* Generate CTA */}
      <button
        type="button"
        disabled={matchingPool.length === 0}
        onClick={handleLaunchPractice}
        className="w-full hero-blue-gradient text-white font-extrabold py-3.5 rounded-2xl shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 press-scale disabled:opacity-45 cursor-pointer text-sm"
      >
        {loadingSubjectId === selectedSubjectId && matchingPool.length === 0 ? (
          "Loading subject questions..."
        ) : (
          <>
            Generate Practice Paper ({Math.min(questionCount, matchingPool.length)})
            <ArrowRight className="h-4.5 w-4.5" />
          </>
        )}
      </button>

      {matchingPool.length === 0 && loadingSubjectId !== selectedSubjectId && (
        <p className="text-center text-xs text-rose-600 font-semibold flex items-center justify-center gap-1">
          <Flame className="h-3.5 w-3.5" />
          No questions match this filter. Try &ldquo;Mixed&rdquo;!
        </p>
      )}
    </div>
  );
}
