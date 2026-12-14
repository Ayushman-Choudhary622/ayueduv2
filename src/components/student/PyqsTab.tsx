"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe2,
  LayoutGrid,
  PlayCircle,
  ScrollText,
  Sparkles,
  Star,
} from "lucide-react";
import type { Chapter, ChapterProgress, ChapterQuestionCounts, Question, Subject } from "@/types";
import { QuestionCard } from "@/components/QuestionCard";
import { saveLocalChapterProgress } from "@/lib/cache";

function SubjectIcon({ subject }: { subject: Subject }) {
  if (subject.iconUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={subject.iconUrl}
        alt={subject.name}
        className="h-7 w-7 rounded-lg object-cover"
      />
    );
  }
  const map: Record<string, React.ComponentType<{ className?: string }>> = {
    Calculator,
    Atom,
    Globe2,
    BookOpenText,
    ScrollText,
    Cpu,
    BookOpen,
  };
  const Icon = map[subject.iconName] || BookOpen;
  return <Icon className="h-6 w-6 text-white" />;
}

export function PyqsTab({
  userId,
  subjects,
  chapters,
  questions,
  subjectCounts,
  chapterCounts,
  loadingSubjectId,
  progressMap,
  starredIds,
  selectedSubjectId,
  selectedChapterId,
  onSelectSubject,
  onSelectChapter,
  onUpdateProgress,
  onToggleStar,
  onRecordWrong,
}: {
  userId: string;
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  subjectCounts?: Record<string, number>;
  chapterCounts?: Record<string, ChapterQuestionCounts>;
  loadingSubjectId?: string | null;
  progressMap: Record<string, ChapterProgress>;
  starredIds: Set<string>;
  selectedSubjectId: string | null;
  selectedChapterId: string | null;
  onSelectSubject: (subjectId: string | null, title?: string) => void;
  onSelectChapter: (chapterId: string | null, title?: string) => void;
  onUpdateProgress: (progress: ChapterProgress) => void;
  onToggleStar: (questionId: string) => void;
  onRecordWrong: (questionId: string) => void;
}) {
  const [filterType, setFilterType] = useState<"ALL" | "MCQ" | "Subjective">("ALL");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) || null,
    [chapters, selectedChapterId]
  );

  const subjectChapters = useMemo(
    () =>
      activeSubject
        ? chapters
            .filter((c) => c.subjectId === activeSubject.id)
            .sort((a, b) => a.chapterNumber - b.chapterNumber)
        : [],
    [activeSubject, chapters]
  );

  const chapterQuestions = useMemo(() => {
    if (!activeChapter) return [];
    const list = questions
      .filter((q) => q.chapterId === activeChapter.id)
      .sort((a, b) => b.year - a.year);
    if (filterType === "ALL") return list;
    return list.filter((q) => q.type === filterType);
  }, [activeChapter, questions, filterType]);

  // 3. Question Feed View (Inside a Chapter)
  if (activeSubject && activeChapter) {
    const existingProg: ChapterProgress = progressMap[activeChapter.id] || {
      userId,
      chapterId: activeChapter.id,
      currentIndex: 0,
      solvedIds: [],
      correctIds: [],
      wrongIds: [],
      updatedAt: new Date().toISOString(),
    };

    const safeIndex =
      chapterQuestions.length > 0
        ? Math.min(existingProg.currentIndex, chapterQuestions.length - 1)
        : 0;
    const currentQuestion = chapterQuestions[safeIndex];

    const persistProgress = (next: ChapterProgress) => {
      onUpdateProgress(next);
      saveLocalChapterProgress(next);
    };

    const goToIndex = (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= chapterQuestions.length) return;
      persistProgress({
        ...existingProg,
        currentIndex: nextIdx,
        updatedAt: new Date().toISOString(),
      });
    };

    const handleAnswerResult = (questionId: string, isCorrect: boolean) => {
      const solvedIds = Array.from(new Set([...existingProg.solvedIds, questionId]));
      const correctIds = isCorrect
        ? Array.from(new Set([...existingProg.correctIds, questionId]))
        : existingProg.correctIds.filter((id) => id !== questionId);
      const wrongIds = !isCorrect
        ? Array.from(new Set([...existingProg.wrongIds, questionId]))
        : existingProg.wrongIds.filter((id) => id !== questionId);

      persistProgress({
        ...existingProg,
        solvedIds,
        correctIds,
        wrongIds,
        updatedAt: new Date().toISOString(),
      });

      if (!isCorrect) {
        onRecordWrong(questionId);
      }
    };

    const totalInChapter =
      chapterCounts?.[activeChapter.id]?.total ??
      questions.filter((q) => q.chapterId === activeChapter.id).length;
    const solvedCount = existingProg.solvedIds.length;
    const pct = totalInChapter > 0 ? Math.round((solvedCount / totalInChapter) * 100) : 0;

    return (
      <div className="space-y-4 pb-20 animate-slide-in">
        {/* Progress & Focus Header */}
        <div className="glass-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              Progress: <strong className="text-blue-700">{solvedCount}/{totalInChapter}</strong> Solved
            </span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-blue-700 tabular-nums">{pct}%</span>
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-700 cursor-pointer"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Palette
              </button>
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
            <div
              className="h-full lean-blue-gradient rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              {(["ALL", "MCQ", "Subjective"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                    filterType === t
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-500 font-semibold">2022–2026</span>
          </div>

          {/* Collapsible Question Palette Grid */}
          {paletteOpen && chapterQuestions.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-slate-500">
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Correct</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Wrong</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Current</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-slate-200" /> Unvisited</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                {chapterQuestions.map((q, idx) => {
                  const isCurrent = idx === safeIndex;
                  const isCorrect = existingProg.correctIds.includes(q.id);
                  const isWrong = existingProg.wrongIds.includes(q.id);
                  let dotStyle = "bg-slate-100 text-slate-700 border-slate-200";
                  if (isCorrect) dotStyle = "bg-emerald-50 text-emerald-700 border-emerald-300";
                  if (isWrong) dotStyle = "bg-rose-50 text-rose-700 border-rose-300";
                  if (isCurrent) dotStyle = "bg-blue-600 text-white border-blue-600 shadow-xs";

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        goToIndex(idx);
                        setPaletteOpen(false);
                      }}
                      className={`h-8 rounded-xl border text-xs font-bold transition-all cursor-pointer ${dotStyle}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Active Question Card */}
        {currentQuestion ? (
          <>
            <QuestionCard
              key={currentQuestion.id}
              question={{
                ...currentQuestion,
                subjectName: activeSubject.name,
                chapterName: activeChapter.name,
              }}
              index={safeIndex}
              total={chapterQuestions.length}
              isStarred={starredIds.has(currentQuestion.id)}
              initialStatus={
                existingProg.correctIds.includes(currentQuestion.id)
                  ? "correct"
                  : existingProg.wrongIds.includes(currentQuestion.id)
                  ? "wrong"
                  : null
              }
              onToggleStar={onToggleStar}
              onAnswerResult={handleAnswerResult}
            />

            {/* Sticky Distraction-Free Focus Bottom Bar */}
            <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
              <div className="pointer-events-auto w-full max-w-lg glass-nav border-t px-3.5 py-2.5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => goToIndex(safeIndex - 1)}
                  className="flex-1 flex items-center justify-center gap-1 rounded-2xl bg-white border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStar(currentQuestion.id)}
                  className={`flex items-center justify-center gap-1 rounded-2xl border px-3.5 py-2.5 text-xs font-bold cursor-pointer ${
                    starredIds.has(currentQuestion.id)
                      ? "bg-amber-50 border-amber-300 text-amber-700"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  <Star className={`h-4 w-4 ${starredIds.has(currentQuestion.id) ? "fill-amber-400 text-amber-500" : ""}`} />
                  {starredIds.has(currentQuestion.id) ? "Saved" : "Star"}
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= chapterQuestions.length - 1}
                  onClick={() => goToIndex(safeIndex + 1)}
                  className="flex-1 flex items-center justify-center gap-1 rounded-2xl lean-blue-gradient py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : loadingSubjectId === activeSubject.id ? (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-blue-700 font-semibold">
            Loading {activeChapter.name} questions...
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
            No {filterType !== "ALL" ? filterType : ""} questions found in this chapter yet.
          </div>
        )}
      </div>
    );
  }

  // 2. Chapter List View (Inside a Subject)
  if (activeSubject) {
    return (
      <div className="space-y-3.5 pb-6">
        <div className="glass-card rounded-3xl p-4 flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-md"
            style={{ backgroundColor: activeSubject.accentColor || "#2563eb" }}
          >
            <SubjectIcon subject={activeSubject} />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{activeSubject.name}</h2>
            <p className="text-xs text-slate-600">{activeSubject.description}</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {subjectChapters.map((ch) => {
            const chQuestions = questions.filter((q) => q.chapterId === ch.id);
            const prog = progressMap[ch.id];
            const solved = prog?.solvedIds.length || 0;
            const total = chapterCounts?.[ch.id]?.total ?? chQuestions.length;
            const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
            const resumeIdx = prog ? Math.min(prog.currentIndex + 1, Math.max(1, total)) : 1;

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setFilterType("ALL");
                  onSelectChapter(ch.id, ch.name);
                }}
                className="w-full glass-card rounded-2xl p-4 text-left hover:border-blue-300 active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                      Chapter {ch.chapterNumber}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{ch.name}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 border border-blue-100 shrink-0">
                    <PlayCircle className="h-3.5 w-3.5" />
                    {prog && prog.currentIndex > 0 ? `Resume Q${resumeIdx}` : `${total} PYQs`}
                  </span>
                </div>

                <div className="mt-3 space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-slate-500">
                    <span>
                      {solved} of {total} completed
                    </span>
                    <span className="font-bold text-blue-700">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
                    <div
                      className="h-full lean-blue-gradient rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 1. Subjects Grid View (PYQs Home)
  const countsValues = Object.values(subjectCounts || {});
  const totalPyqCount =
    countsValues.length > 0
      ? countsValues.reduce((sum, n) => sum + n, 0)
      : questions.length;
  const totalSolvedCount = Object.values(progressMap).reduce(
    (sum, p) => sum + p.solvedIds.length,
    0
  );
  const totalCorrectCount = Object.values(progressMap).reduce(
    (sum, p) => sum + p.correctIds.length,
    0
  );
  const accuracyPct =
    totalSolvedCount > 0 ? Math.round((totalCorrectCount / totalSolvedCount) * 100) : 0;
  const overallPct =
    totalPyqCount > 0 ? Math.min(100, Math.round((totalSolvedCount / totalPyqCount) * 100)) : 0;

  // Find most recently studied chapter for 1-Tap Resume Card
  const latestProg = Object.values(progressMap).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )[0];
  const resumeChapter = latestProg
    ? chapters.find((c) => c.id === latestProg.chapterId) || null
    : null;
  const resumeSubject = resumeChapter
    ? subjects.find((s) => s.id === resumeChapter.subjectId) || null
    : null;

  return (
    <div className="space-y-4 pb-6 animate-slide-in">
      <div className="lean-blue-gradient rounded-3xl p-5 text-white shadow-xl shadow-blue-700/20 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sky-300/25 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 -bottom-12 h-32 w-32 rounded-full bg-indigo-400/20 blur-2xl" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-sky-200" />
              2022–2026 Board PYQs
            </div>
            <h2 className="text-lg font-extrabold leading-snug">Class 10 Study Hub</h2>
            <p className="text-xs text-sky-100/90 max-w-[230px]">
              Structured chapter-wise Board prep with automatic progress memory.
            </p>
          </div>

          {/* Circular Readiness Pill */}
          <div className="shrink-0 flex flex-col items-center justify-center h-20 w-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 shadow-inner tabular-nums">
            <span className="text-xl font-extrabold">{overallPct}%</span>
            <span className="text-[10px] font-semibold text-sky-100">
              {totalSolvedCount}/{totalPyqCount} Done
            </span>
          </div>
        </div>
      </div>

      {/* 3-Stat Readiness Strip */}
      <div className="grid grid-cols-3 gap-2.5 tabular-nums">
        <div className="glass-card rounded-2xl p-3 text-center">
          <div className="text-base font-extrabold text-slate-900">{totalSolvedCount}</div>
          <div className="text-[10px] font-semibold text-slate-500">PYQs Solved</div>
        </div>
        <div className="glass-card rounded-2xl p-3 text-center">
          <div className="text-base font-extrabold text-emerald-600">{accuracyPct}%</div>
          <div className="text-[10px] font-semibold text-slate-500">Accuracy</div>
        </div>
        <div className="glass-card rounded-2xl p-3 text-center">
          <div className="text-base font-extrabold text-amber-600">{starredIds.size}</div>
          <div className="text-[10px] font-semibold text-slate-500">Starred</div>
        </div>
      </div>

      {/* 1-Tap Continue Studying Card */}
      {resumeChapter && resumeSubject && (
        <button
          type="button"
          onClick={() => {
            onSelectSubject(resumeSubject.id, resumeSubject.name);
            onSelectChapter(resumeChapter.id, resumeChapter.name);
          }}
          className="w-full glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left border-blue-200 hover:border-blue-400 transition-all cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600">
              Continue Where You Left Off
            </div>
            <div className="text-xs font-extrabold text-slate-900 truncate mt-0.5">
              {resumeSubject.name} • {resumeChapter.name}
            </div>
            <div className="text-[11px] text-slate-500">
              Resume at Question {latestProg.currentIndex + 1}
            </div>
          </div>
          <span className="shrink-0 flex h-9 w-9 items-center justify-center rounded-xl lean-blue-gradient text-white shadow-sm">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3">
        {subjects.map((sub) => {
          const subChs = chapters.filter((c) => c.subjectId === sub.id);
          const subTotal =
            subjectCounts?.[sub.id] ??
            questions.filter((q) => q.subjectId === sub.id).length;
          const solved = subChs.reduce(
            (sum, c) => sum + (progressMap[c.id]?.solvedIds.length || 0),
            0
          );
          const pct = subTotal > 0 ? Math.round((solved / subTotal) * 100) : 0;

          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSelectSubject(sub.id, sub.name)}
              className="group glass-card rounded-3xl p-4 text-left hover:border-blue-300 hover:-translate-y-0.5 active:scale-[0.98] transition-all flex flex-col justify-between gap-3 cursor-pointer relative overflow-hidden"
            >
              <div
                className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-15 blur-xl transition-opacity group-hover:opacity-25"
                style={{ backgroundColor: sub.accentColor || "#2563eb" }}
              />
              <div>
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl shadow-lg mb-3"
                  style={{
                    background: `linear-gradient(135deg, ${sub.accentColor || "#2563eb"}, #0ea5e9)`,
                  }}
                >
                  <SubjectIcon subject={sub} />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">{sub.name}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                  {subChs.length} Chapters • {subTotal} PYQs
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-blue-700">
                  <span>Mastery</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
                  <div
                    className="h-full lean-blue-gradient rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
