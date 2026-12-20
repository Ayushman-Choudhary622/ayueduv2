"use client";

import { useMemo, useState } from "react";
import {
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Flame,
  Globe2,
  LayoutGrid,
  Play,
  ScrollText,
  Search,
  Star,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import type { Chapter, ChapterProgress, ChapterQuestionCounts, Question, Subject } from "@/types";
import { QuestionCard } from "@/components/QuestionCard";
import { saveLocalChapterProgress, type DailyStudyStats } from "@/lib/cache";
import { triggerHaptic } from "@/lib/haptics";

function getSubjectPastelTheme(subject: Subject) {
  const n = subject.name.toLowerCase();
  if (n.includes("mathematics standard")) {
    return {
      card: "from-sky-50 via-blue-50 to-sky-100/90 border-blue-200/70",
      iconWrap: "bg-white/90 text-blue-600 shadow-blue-200/60",
      bar: "bg-blue-600",
    };
  }
  if (n.includes("mathematics basic")) {
    return {
      card: "from-indigo-50 via-blue-50 to-indigo-100/80 border-indigo-200/70",
      iconWrap: "bg-white/90 text-indigo-600 shadow-indigo-200/60",
      bar: "bg-indigo-600",
    };
  }
  if (n.includes("science") && !n.includes("social")) {
    return {
      card: "from-emerald-50 via-green-50 to-teal-100/75 border-emerald-200/70",
      iconWrap: "bg-white/90 text-emerald-600 shadow-emerald-200/60",
      bar: "bg-emerald-500",
    };
  }
  if (n.includes("english")) {
    return {
      card: "from-violet-50 via-purple-50 to-fuchsia-100/65 border-violet-200/70",
      iconWrap: "bg-white/90 text-violet-600 shadow-violet-200/60",
      bar: "bg-violet-600",
    };
  }
  if (n.includes("social")) {
    return {
      card: "from-amber-50 via-yellow-50 to-orange-100/70 border-amber-200/70",
      iconWrap: "bg-white/90 text-amber-600 shadow-amber-200/60",
      bar: "bg-amber-500",
    };
  }
  if (n.includes("sanskrit")) {
    return {
      card: "from-rose-50 via-pink-50 to-rose-100/80 border-rose-200/70",
      iconWrap: "bg-white/90 text-rose-500 shadow-rose-200/60",
      bar: "bg-rose-500",
    };
  }
  return {
    card: "from-cyan-50 via-sky-50 to-blue-100/75 border-cyan-200/70",
    iconWrap: "bg-white/90 text-cyan-600 shadow-cyan-200/60",
    bar: "bg-cyan-600",
  };
}

function SubjectGlyph({ subject, className = "h-6 w-6" }: { subject: Subject; className?: string }) {
  if (subject.iconUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={subject.iconUrl}
        alt={subject.name}
        className={`${className} rounded-lg object-cover`}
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
  return <Icon className={className} />;
}

function computeCountdownDays(examDate?: string): number {
  const target = examDate ? new Date(`${examDate}T00:00:00`) : new Date("2027-02-15T00:00:00");
  if (Number.isNaN(target.getTime())) return 0;
  const diffMs = target.getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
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
  dailyStats,
  dailyGoalTarget,
  boardExamDate,
  selectedSubjectId,
  selectedChapterId,
  onSelectSubject,
  onSelectChapter,
  onUpdateProgress,
  onToggleStar,
  onRecordWrong,
  onQuestionSolved,
  onAskVayu,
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
  dailyStats: DailyStudyStats;
  dailyGoalTarget: number;
  boardExamDate?: string;
  selectedSubjectId: string | null;
  selectedChapterId: string | null;
  onSelectSubject: (subjectId: string | null, title?: string) => void;
  onSelectChapter: (chapterId: string | null, title?: string) => void;
  onUpdateProgress: (progress: ChapterProgress) => void;
  onToggleStar: (questionId: string) => void;
  onRecordWrong: (questionId: string) => void;
  onQuestionSolved: (questionId: string) => void;
  onAskVayu?: (prompt: string, subject?: string) => void;
}) {
  const [filterType, setFilterType] = useState<"ALL" | "MCQ" | "Subjective">("ALL");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [chapterFilter, setChapterFilter] = useState<"all" | "in_progress" | "weak">("all");
  const [chapterSearch, setChapterSearch] = useState("");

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

  // 3. Question Player View (Level 3 — matches Mockup Part 2)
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
      triggerHaptic("selection");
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

      onQuestionSolved(questionId);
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
      <div className="space-y-3 pb-24 animate-slide-in">
        {/* Progress & Filter Strip */}
        <div className="glass-card rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">
              Q{chapterQuestions.length ? safeIndex + 1 : 0}/{chapterQuestions.length || totalInChapter}
              <span className="text-slate-400 font-medium"> • {solvedCount}/{totalInChapter} Solved</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-blue-700 tabular-nums">{pct}%</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setPaletteOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200/80 px-2.5 py-1 text-[11px] font-bold text-blue-700 press-scale cursor-pointer"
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

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(["ALL", "MCQ", "Subjective"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    setFilterType(t);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all press-scale cursor-pointer ${
                    filterType === t
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400 font-bold">2022–2026</span>
          </div>

          {paletteOpen && chapterQuestions.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2 animate-sheet-up">
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Correct
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Wrong
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Current
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" /> Unvisited
                </span>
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
                      className={`h-8 rounded-xl border text-xs font-bold transition-all press-scale cursor-pointer ${dotStyle}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Active Question Card or Loading Shimmer */}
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
              onAskVayu={onAskVayu}
            />

            {/* Sticky Distraction-Free Bottom Bar */}
            <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
              <div className="pointer-events-auto w-full max-w-lg glass-nav border-t px-3.5 py-2.5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => goToIndex(safeIndex - 1)}
                  className="flex-1 flex items-center justify-center gap-1 rounded-2xl bg-white border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 press-scale cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    onToggleStar(currentQuestion.id);
                  }}
                  className={`flex items-center justify-center gap-1 rounded-2xl border px-3.5 py-2.5 text-xs font-bold press-scale cursor-pointer ${
                    starredIds.has(currentQuestion.id)
                      ? "bg-amber-50 border-amber-300 text-amber-700"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${
                      starredIds.has(currentQuestion.id) ? "fill-amber-400 text-amber-500" : ""
                    }`}
                  />
                  {starredIds.has(currentQuestion.id) ? "Saved" : "Star"}
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= chapterQuestions.length - 1}
                  onClick={() => goToIndex(safeIndex + 1)}
                  className="flex-1 flex items-center justify-center gap-1 rounded-2xl lean-blue-gradient py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 disabled:opacity-40 press-scale cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        ) : loadingSubjectId === activeSubject.id ? (
          <div className="glass-card rounded-3xl p-5 space-y-3">
            <div className="h-4 w-1/3 rounded shimmer" />
            <div className="h-5 w-full rounded shimmer" />
            <div className="h-5 w-4/5 rounded shimmer" />
            <div className="h-12 w-full rounded-2xl shimmer" />
            <div className="h-12 w-full rounded-2xl shimmer" />
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
            No {filterType !== "ALL" ? filterType : ""} questions found in this chapter yet.
          </div>
        )}
      </div>
    );
  }

  // 2. Chapter Drill-Down View (Level 2 — matches Mockup Part 1)
  if (activeSubject) {
    const subTotal =
      subjectCounts?.[activeSubject.id] ??
      questions.filter((q) => q.subjectId === activeSubject.id).length;
    const subSolved = subjectChapters.reduce(
      (sum, c) => sum + (progressMap[c.id]?.solvedIds.length || 0),
      0
    );
    const subPct = subTotal > 0 ? Math.min(100, Math.round((subSolved / subTotal) * 100)) : 0;

    const filteredChapters = subjectChapters.filter((ch) => {
      const q = chapterSearch.trim().toLowerCase();
      if (q && !ch.name.toLowerCase().includes(q)) return false;
      const prog = progressMap[ch.id];
      const solved = prog?.solvedIds.length || 0;
      const wrong = prog?.wrongIds.length || 0;
      if (chapterFilter === "in_progress") return solved > 0;
      if (chapterFilter === "weak") return wrong > 0;
      return true;
    });

    return (
      <div className="space-y-3.5 pb-6 animate-slide-in">
        {/* Overall Subject Progress Card */}
        <div className="glass-card rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-slate-900">
              {subSolved} / {subTotal} PYQs Completed
            </span>
            <span className="font-extrabold text-blue-600 tabular-nums">{subPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-blue-100/90 overflow-hidden">
            <div
              className="h-full lean-blue-gradient rounded-full transition-all duration-500"
              style={{ width: `${subPct}%` }}
            />
          </div>
        </div>

        {/* Inline Chapter Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={chapterSearch}
            onChange={(e) => setChapterSearch(e.target.value)}
            placeholder={`Search ${activeSubject.name} chapters...`}
            className="w-full rounded-2xl border border-slate-200/90 bg-white/95 pl-10 pr-9 py-2 text-xs font-medium outline-none focus:border-blue-400 shadow-xs"
          />
          {chapterSearch && (
            <button
              type="button"
              onClick={() => setChapterSearch("")}
              className="absolute right-3 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Filter Pills: All Chapters | In Progress | Weak Chapters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "all", label: "All Chapters" },
              { id: "in_progress", label: "In Progress" },
              { id: "weak", label: "Weak Chapters ★" },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setChapterFilter(pill.id);
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold press-scale cursor-pointer transition-all ${
                chapterFilter === pill.id
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-blue-50"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Chapter List */}
        {filteredChapters.length === 0 ? (
          <div className="glass-card rounded-3xl p-7 text-center text-xs text-slate-500">
            No chapters match this filter yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredChapters.map((ch) => {
              const meta = chapterCounts?.[ch.id];
              const prog = progressMap[ch.id];
              const solved = prog?.solvedIds.length || 0;
              const wrong = prog?.wrongIds.length || 0;
              const total =
                meta?.total ?? questions.filter((q) => q.chapterId === ch.id).length;
              const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
              const resumeIdx = prog ? Math.min(prog.currentIndex + 1, Math.max(1, total)) : 1;
              const isHighWeight = total >= 150 || (activeSubject.name.includes("Basic") && total >= 32) || (activeSubject.name.includes("Artificial") && total >= 20);
              const isTrending = meta && meta.latestYear && meta.latestYear >= 2026;

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setFilterType("ALL");
                    onSelectChapter(ch.id, ch.name);
                  }}
                  className="w-full glass-card rounded-2xl p-4 text-left hover:border-blue-300 press-scale cursor-pointer space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 border border-sky-200/80 text-xs font-extrabold text-blue-700 tabular-nums">
                        {String(ch.chapterNumber).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                          {ch.name}
                        </h3>
                        <div className="text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                          {solved > 0 ? `${pct}% • ${solved}/${total} Qs` : `Not Started • ${total} Qs`}
                        </div>
                      </div>
                    </div>

                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
                  </div>

                  {/* Smart Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-11">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isTrending && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 border border-sky-200/70 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          <TrendingUp className="h-2.5 w-2.5" /> 2026 Set Added
                        </span>
                      )}
                      {isHighWeight && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-500" /> High Weightage
                        </span>
                      )}
                      {wrong > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200/70 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          <Flame className="h-2.5 w-2.5" /> {wrong} To Revise
                        </span>
                      )}
                    </div>

                    {solved > 0 && (
                      <span className="rounded-lg bg-blue-600 text-white px-2.5 py-1 text-[10px] font-bold shadow-xs">
                        Resume Q{resumeIdx}
                      </span>
                    )}
                  </div>

                  {solved > 0 && (
                    <div className="pl-11">
                      <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
                        <div
                          className="h-full lean-blue-gradient rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 1. Dynamic Dashboard Bento Hub (Tab 1 — matches Mockup Part 1)
  const countsValues = Object.values(subjectCounts || {});
  const totalPyqCount =
    countsValues.length > 0
      ? countsValues.reduce((sum, n) => sum + n, 0)
      : questions.length;
  const totalSolvedCount = Object.values(progressMap).reduce(
    (sum, p) => sum + p.solvedIds.length,
    0
  );
  const overallPct =
    totalPyqCount > 0 ? Math.min(100, Math.round((totalSolvedCount / totalPyqCount) * 100)) : 0;

  const daysLeft = computeCountdownDays(boardExamDate);
  const goalPct = Math.min(100, Math.round((dailyStats.todayCount / Math.max(1, dailyGoalTarget)) * 100));

  // Circular SVG progress ring math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (overallPct / 100) * circumference;

  // Most recently studied chapter for Resume sub-card
  const latestProg = Object.values(progressMap).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )[0];
  const resumeChapter = latestProg
    ? chapters.find((c) => c.id === latestProg.chapterId) || null
    : null;
  const resumeSubject = resumeChapter
    ? subjects.find((s) => s.id === resumeChapter.subjectId) || null
    : null;
  const resumeChTotal = resumeChapter
    ? chapterCounts?.[resumeChapter.id]?.total ?? 0
    : 0;
  const resumeChPct =
    resumeChapter && resumeChTotal > 0
      ? Math.round(((latestProg?.solvedIds.length || 0) / resumeChTotal) * 100)
      : 0;

  return (
    <div className="space-y-4 pb-6 animate-slide-in">
      {/* Hero Blue Gradient Card */}
      <div className="hero-blue-gradient rounded-3xl p-4 sm:p-5 text-white shadow-xl shadow-blue-600/20 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 -bottom-10 h-32 w-32 rounded-full bg-sky-200/20 blur-2xl" />

        <div className="relative z-10 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-[13px] font-extrabold tracking-tight text-white/95">
              CBSE Board Countdown: {daysLeft} Days Left
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-bold">
              {totalPyqCount.toLocaleString()} PYQs
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            {/* Circular SVG Syllabus Progress Ring */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="#ffffff"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight tabular-nums">
                <span className="text-xl font-extrabold">{overallPct}%</span>
                <span className="text-[9px] font-semibold text-sky-100 max-w-[54px]">
                  syllabus covered
                </span>
              </div>
            </div>

            {/* Right Stack: Resume + Today's Goal */}
            <div className="flex-1 min-w-0 space-y-2">
              {/* Resume Card */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  if (resumeSubject && resumeChapter) {
                    onSelectSubject(resumeSubject.id, resumeSubject.name);
                    onSelectChapter(resumeChapter.id, resumeChapter.name);
                  } else if (subjects[0]) {
                    onSelectSubject(subjects[0].id, subjects[0].name);
                  }
                }}
                className="w-full rounded-2xl bg-white/18 hover:bg-white/25 backdrop-blur-md border border-white/25 px-3 py-2 flex items-center justify-between gap-2 text-left press-scale cursor-pointer transition-all"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-sky-100">
                    {resumeChapter ? "Resume:" : "Start Practice:"}
                  </div>
                  <div className="text-xs font-extrabold text-white truncate">
                    {resumeChapter ? resumeChapter.name : subjects[0]?.name || "PYQ Bank"}
                  </div>
                  <div className="text-[10px] font-semibold text-sky-100/90 tabular-nums">
                    {resumeChapter
                      ? `Q${(latestProg?.currentIndex || 0) + 1} • ${resumeChPct}%`
                      : `${totalPyqCount.toLocaleString()} Board Qs`}
                  </div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-blue-600 shadow-sm">
                  <Play className="h-3.5 w-3.5 fill-blue-600 ml-0.5" />
                </span>
              </button>

              {/* Today's Goal Card */}
              <div className="rounded-2xl bg-white/16 backdrop-blur-md border border-white/20 px-3 py-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="flex items-center gap-1 text-sky-50">
                    <Target className="h-3 w-3" /> Today&apos;s Goal:
                  </span>
                  <span className="tabular-nums text-white">
                    {dailyStats.todayCount}/{dailyGoalTarget} Qs
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-500"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Pastel Bento Subject Grid (matches Mockup Part 1) */}
      <div className="grid grid-cols-2 gap-3">
        {subjects.map((sub) => {
          const theme = getSubjectPastelTheme(sub);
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
              onClick={() => {
                triggerHaptic("light");
                onSelectSubject(sub.id, sub.name);
              }}
              className={`rounded-3xl border bg-gradient-to-br p-4 text-left flex flex-col justify-between gap-3.5 shadow-sm press-scale cursor-pointer ${theme.card}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[13.5px] font-extrabold text-slate-900 leading-tight">
                    {sub.name}
                  </h3>
                  <p className="text-[10.5px] font-semibold text-slate-600 mt-1 tabular-nums">
                    {subTotal.toLocaleString()} Qs • {subChs.length} Ch
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${theme.iconWrap}`}
                >
                  <SubjectGlyph subject={sub} className="h-5.5 w-5.5" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/75 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${theme.bar}`}
                    style={{ width: `${Math.max(pct, solved > 0 ? 4 : 0)}%` }}
                  />
                </div>
                {pct > 0 && (
                  <div className="text-[10px] font-bold text-slate-600 tabular-nums">
                    {pct}% done
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
