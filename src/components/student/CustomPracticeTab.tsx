"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Flame,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Trophy,
} from "lucide-react";
import type { Chapter, ChapterQuestionCounts, DifficultyLevel, Question, Subject } from "@/types";
import { QuestionCard } from "@/components/QuestionCard";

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
}) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || "");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "Mixed">("Mixed");
  const [questionCount, setQuestionCount] = useState<number>(5);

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

  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [sessionResults, setSessionResults] = useState<Record<string, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);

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
    setSelectedChapterIds((prev) =>
      prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
    );
  }

  function handleLaunchPractice() {
    if (matchingPool.length === 0) return;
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
    setShowSummary(false);
    onStartSession(`${sub?.name || "Custom"} Practice`);
  }

  if (inSession && sessionQuestions.length > 0) {
    if (showSummary) {
      const answeredCount = Object.keys(sessionResults).length;
      const correctCount = Object.values(sessionResults).filter(Boolean).length;
      const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

      return (
        <div className="glass-card rounded-3xl p-6 text-center space-y-5 my-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl lean-blue-gradient text-white shadow-lg shadow-blue-600/30">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Practice Complete!</h3>
            <p className="text-xs text-slate-500 mt-1">
              Wrong answers were automatically synced to your Improvement Book.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-blue-50 p-3 border border-blue-100">
              <div className="text-lg font-extrabold text-blue-700">{sessionQuestions.length}</div>
              <div className="text-[11px] font-medium text-slate-600">Questions</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-100">
              <div className="text-lg font-extrabold text-emerald-700">{correctCount}</div>
              <div className="text-[11px] font-medium text-slate-600">Correct</div>
            </div>
            <div className="rounded-2xl bg-sky-50 p-3 border border-sky-100">
              <div className="text-lg font-extrabold text-sky-700">{accuracy}%</div>
              <div className="text-[11px] font-medium text-slate-600">Accuracy</div>
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSessionIndex(0);
                setShowSummary(false);
              }}
              className="flex-1 rounded-2xl border border-blue-200 bg-white py-3 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="h-4 w-4" />
              Review Answers
            </button>
            <button
              type="button"
              onClick={onEndSession}
              className="flex-1 rounded-2xl lean-blue-gradient py-3 text-xs font-bold text-white shadow-md cursor-pointer"
            >
              New Session
            </button>
          </div>
        </div>
      );
    }

    const activeQ = sessionQuestions[sessionIndex];

    return (
      <div className="space-y-4 pb-6">
        <div className="flex items-center justify-between text-xs px-1">
          <span className="font-bold text-blue-800">
            Question {sessionIndex + 1} of {sessionQuestions.length}
          </span>
          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-semibold text-blue-800">
            {difficulty} Mode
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
            if (!isCorrect) onRecordWrong(qId);
          }}
        />

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={sessionIndex === 0}
            onClick={() => setSessionIndex((i) => Math.max(0, i - 1))}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-white border border-blue-100 py-3 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>
          {sessionIndex < sessionQuestions.length - 1 ? (
            <button
              type="button"
              onClick={() => setSessionIndex((i) => i + 1)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl lean-blue-gradient py-3 text-xs font-bold text-white shadow-md cursor-pointer"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowSummary(true)}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 py-3 text-xs font-bold text-white shadow-md cursor-pointer"
            >
              <Trophy className="h-4 w-4" />
              Finish & Summary
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl lean-blue-gradient text-white shadow-md">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Build Custom Practice</h2>
            <p className="text-xs text-slate-500">
              Mix chapters, pick difficulty, and sharpen weak areas
            </p>
          </div>
        </div>

        {/* 1. Subject Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">1. Select Subject</label>
          <div className="flex flex-wrap gap-2">
            {subjects.map((sub) => {
              const active = sub.id === selectedSubjectId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setSelectedSubjectId(sub.id);
                    setSelectedChapterIds([]);
                  }}
                  className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "lean-blue-gradient text-white shadow-md shadow-blue-600/20"
                      : "bg-white border border-blue-100 text-slate-700 hover:bg-blue-50"
                  }`}
                >
                  {sub.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Multi-Chapter Selector */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-slate-700">
              2. Choose Chapters ({selectedChapterIds.length || "All"} selected)
            </label>
            <button
              type="button"
              onClick={() =>
                setSelectedChapterIds(
                  selectedChapterIds.length === availableChapters.length
                    ? []
                    : availableChapters.map((c) => c.id)
                )
              }
              className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
            >
              {selectedChapterIds.length === availableChapters.length ? "Clear" : "Select All"}
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {availableChapters.map((ch) => {
              const checked = selectedChapterIds.includes(ch.id);
              const count =
                chapterCounts?.[ch.id]?.total ??
                questions.filter((q) => q.chapterId === ch.id).length;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => toggleChapter(ch.id)}
                  className={`w-full flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-xs transition-all cursor-pointer ${
                    checked
                      ? "bg-blue-50 border-blue-400 text-blue-900 font-semibold"
                      : "bg-white/80 border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-blue-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <span>
                      Ch {ch.chapterNumber}: {ch.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-semibold">{count} Qs</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Difficulty */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">3. Difficulty Level</label>
          <div className="grid grid-cols-4 gap-2">
            {(["Mixed", "Easy", "Medium", "Hard"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficulty(level)}
                className={`rounded-xl py-2 text-xs font-bold border transition-all cursor-pointer ${
                  difficulty === level
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-blue-50"
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Question Count */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            4. Number of Questions (Available: {matchingPool.length})
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[5, 10, 15, 20].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setQuestionCount(cnt)}
                className={`rounded-xl py-2 text-xs font-bold border transition-all cursor-pointer ${
                  questionCount === cnt
                    ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-sky-50"
                }`}
              >
                {cnt} Qs
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={matchingPool.length === 0}
          onClick={handleLaunchPractice}
          className="w-full lean-blue-gradient text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-45 cursor-pointer transition-all"
        >
          <Play className="h-4 w-4 fill-white" />
          {loadingSubjectId === selectedSubjectId && matchingPool.length === 0
            ? "Loading subject questions..."
            : `Start Practice (${Math.min(questionCount, matchingPool.length)} Questions)`}
        </button>

        {matchingPool.length === 0 && loadingSubjectId !== selectedSubjectId && (
          <p className="text-center text-xs text-rose-600 font-medium flex items-center justify-center gap-1">
            <Flame className="h-3.5 w-3.5" />
            No questions match this difficulty filter. Try &ldquo;Mixed&rdquo;!
          </p>
        )}
      </div>
    </div>
  );
}
