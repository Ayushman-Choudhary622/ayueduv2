"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  FileText,
  Flame,
  MessageCircleQuestion,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import type {
  AppSettings,
  Chapter,
  ChapterProgress,
  ChapterQuestionCounts,
  Question,
  SafeUser,
  Subject,
} from "@/types";
import { SplashIntro } from "@/components/SplashIntro";
import { AuthScreen } from "@/components/AuthScreen";
import { PyqsTab } from "@/components/student/PyqsTab";
import { CustomPracticeTab } from "@/components/student/CustomPracticeTab";
import { VayuAiTab } from "@/components/student/VayuAiTab";
import { NotesTab } from "@/components/student/NotesTab";
import { DoubtsTab } from "@/components/student/DoubtsTab";
import {
  EditProfileScreen,
  HamburgerDrawer,
  ImprovementBookScreen,
  NotificationCentreModal,
  RoutinePlannerTeaser,
} from "@/components/student/DrawerScreens";
import {
  flushProgressSync,
  getCachedData,
  getDailyStudyStats,
  getLocalProgressMap,
  recordDailyQuestionSolved,
  setCachedData,
  type DailyStudyStats,
} from "@/lib/cache";
import { triggerHaptic } from "@/lib/haptics";

type BottomTab = "pyqs" | "custom" | "vayu" | "notes" | "doubts";
type DrawerRoute = null | "profile" | "improvement" | "routine";

const DEFAULT_SETTINGS: AppSettings = {
  appName: "AyuEdu",
  tagline: "Class 10 Board Mastery",
  logoUrl: "/images/ayuedu-logo.svg",
  splashBannerUrl: "",
  dailyAiLimit: 25,
  dailyGoalTarget: 10,
  boardExamDate: "2027-02-15",
  routinePlannerTitle: "Smart Routine Planner",
  routinePlannerText: "",
  updatedAt: "",
};

export function StudentApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [hydrating, setHydrating] = useState(true);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [aiRemaining, setAiRemaining] = useState(25);
  const [aiDailyLimit, setAiDailyLimit] = useState(25);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Navigation state
  const [activeTab, setActiveTab] = useState<BottomTab>("pyqs");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerScreen, setDrawerScreen] = useState<DrawerRoute>(null);

  // Nested screen states
  const [pyqSubjectId, setPyqSubjectId] = useState<string | null>(null);
  const [pyqSubjectTitle, setPyqSubjectTitle] = useState<string>("");
  const [pyqChapterId, setPyqChapterId] = useState<string | null>(null);
  const [pyqChapterTitle, setPyqChapterTitle] = useState<string>("");

  const [customInSession, setCustomInSession] = useState(false);
  const [customTitle, setCustomTitle] = useState("");

  const [selectedDoubtId, setSelectedDoubtId] = useState<string | null>(null);
  const [selectedDoubtTitle, setSelectedDoubtTitle] = useState("");

  // Quick handoff to vAyu AI from any question card
  const [aiPrefillPrompt, setAiPrefillPrompt] = useState<string | null>(null);
  const [aiPrefillSubject, setAiPrefillSubject] = useState<string | null>(null);

  // Catalog data (smart-cached locally + lazy per-subject question loading)
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [chapterCounts, setChapterCounts] = useState<Record<string, ChapterQuestionCounts>>({});
  const [subjectCounts, setSubjectCounts] = useState<Record<string, number>>({});
  const [loadingSubjectId, setLoadingSubjectId] = useState<string | null>(null);
  const loadedSubjectsRef = useRef<Set<string>>(new Set());
  const [progressMap, setProgressMap] = useState<Record<string, ChapterProgress>>({});
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [dailyStats, setDailyStats] = useState<DailyStudyStats>({
    streakDays: 0,
    todayCount: 0,
    todayDate: "",
    solvedTodayIds: [],
  });

  const hydrateSession = useCallback(async () => {
    setHydrating(true);
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (res.status === 403 && data.blockedReason) {
        setBlockedReason(data.blockedReason);
        setUser(null);
      } else if (data.user) {
        setUser(data.user);
        setBlockedReason(null);
        setAiRemaining(data.aiCreditsRemaining ?? 25);
        setAiDailyLimit(data.aiDailyLimit ?? 25);
        setUnreadNotifications(data.unreadNotifications ?? 0);
        setDailyStats(getDailyStudyStats(data.user.id));
      } else {
        setUser(null);
      }
    } catch {
      // Offline graceful fallback
    } finally {
      setHydrating(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const ensureSubjectQuestions = useCallback(async (subjectId: string) => {
    if (!subjectId || loadedSubjectsRef.current.has(subjectId)) return;

    const cachedSubQs = await getCachedData<Question[]>(`subject_qs_v2_${subjectId}`, true);
    if (cachedSubQs && cachedSubQs.length > 0) {
      setQuestions((prev) => {
        const others = prev.filter((q) => q.subjectId !== subjectId);
        return [...others, ...cachedSubQs];
      });
      loadedSubjectsRef.current.add(subjectId);
      return;
    }

    setLoadingSubjectId(subjectId);
    try {
      const res = await fetch(`/api/catalog?subjectId=${encodeURIComponent(subjectId)}`);
      if (res.ok) {
        const payload = await res.json();
        const subQs: Question[] = payload.questions || [];
        setQuestions((prev) => {
          const others = prev.filter((q) => q.subjectId !== subjectId);
          return [...others, ...subQs];
        });
        loadedSubjectsRef.current.add(subjectId);
        await setCachedData(`subject_qs_v2_${subjectId}`, subQs);
      }
    } catch {
      // Offline graceful fallback
    } finally {
      setLoadingSubjectId((cur) => (cur === subjectId ? null : cur));
    }
  }, []);

  const loadCatalog = useCallback(
    async (currentUser: SafeUser) => {
      const cached = await getCachedData<{
        subjects: Subject[];
        chapters: Chapter[];
        questions: Question[];
        chapterCounts?: Record<string, ChapterQuestionCounts>;
        subjectCounts?: Record<string, number>;
        chapterProgress: ChapterProgress[];
        improvementBook: Array<{ questionId: string; reason: string }>;
      }>("catalog_v3", true);

      const localProgress = getLocalProgressMap(currentUser.id);

      if (cached) {
        setSubjects(cached.subjects || []);
        setChapters(cached.chapters || []);
        if (cached.questions?.length) setQuestions(cached.questions);
        if (cached.chapterCounts) setChapterCounts(cached.chapterCounts);
        if (cached.subjectCounts) setSubjectCounts(cached.subjectCounts);
        const merged: Record<string, ChapterProgress> = {};
        for (const p of cached.chapterProgress || []) merged[p.chapterId] = p;
        for (const [chId, lp] of Object.entries(localProgress)) merged[chId] = lp;
        setProgressMap(merged);
        setStarredIds(
          new Set(
            (cached.improvementBook || [])
              .filter((i) => i.reason === "starred" || i.reason === "both")
              .map((i) => i.questionId)
          )
        );
      }

      await flushProgressSync();
      try {
        const res = await fetch("/api/catalog");
        if (res.status === 401 || res.status === 403) {
          hydrateSession();
          return;
        }
        if (res.ok) {
          const fresh = await res.json();
          setSubjects(fresh.subjects || []);
          setChapters(fresh.chapters || []);
          if (fresh.chapterCounts) setChapterCounts(fresh.chapterCounts);
          if (fresh.subjectCounts) setSubjectCounts(fresh.subjectCounts);
          if (!fresh.lazyQuestions && Array.isArray(fresh.questions)) {
            setQuestions(fresh.questions);
            loadedSubjectsRef.current = new Set((fresh.subjects || []).map((s: Subject) => s.id));
          }
          if (fresh.settings) setSettings(fresh.settings);

          const merged: Record<string, ChapterProgress> = {};
          for (const p of fresh.chapterProgress || []) merged[p.chapterId] = p;
          for (const [chId, lp] of Object.entries(getLocalProgressMap(currentUser.id))) {
            if (
              !merged[chId] ||
              new Date(lp.updatedAt).getTime() >= new Date(merged[chId].updatedAt).getTime()
            ) {
              merged[chId] = lp;
            }
          }
          setProgressMap(merged);
          setStarredIds(
            new Set(
              (fresh.improvementBook || [])
                .filter((i: { reason: string }) => i.reason === "starred" || i.reason === "both")
                .map((i: { questionId: string }) => i.questionId)
            )
          );
          await setCachedData("catalog_v3", fresh);
        }
      } catch {
        // Offline mode keeps using cached catalog
      }
    },
    [hydrateSession]
  );

  useEffect(() => {
    if (user) {
      loadCatalog(user);
    }
  }, [user, loadCatalog]);

  function handleQuestionSolved(questionId: string) {
    if (!user) return;
    setDailyStats(recordDailyQuestionSolved(user.id, questionId));
  }

  function handleAskVayu(prompt: string, subject?: string) {
    setAiPrefillPrompt(prompt);
    setAiPrefillSubject(subject || null);
    setDrawerScreen(null);
    setActiveTab("vayu");
  }

  async function handleToggleStar(questionId: string) {
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
    await fetch("/api/improvement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, action: "toggle_star" }),
    }).catch(() => {});
  }

  async function handleRecordWrong(questionId: string) {
    await fetch("/api/improvement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, action: "add_wrong" }),
    }).catch(() => {});
  }

  async function handleLogout() {
    triggerHaptic("light");
    await fetch("/api/auth/logout", { method: "POST" });
    setDrawerOpen(false);
    setDrawerScreen(null);
    setUser(null);
  }

  async function handleDeleteAccount() {
    triggerHaptic("error");
    await fetch("/api/auth/me", { method: "DELETE" });
    setDrawerOpen(false);
    setDrawerScreen(null);
    setUser(null);
  }

  // Determine inner screen state for Back Button + Screen Title
  let innerTitle: string | null = null;
  let handleBack: (() => void) | null = null;

  if (drawerScreen === "profile") {
    innerTitle = "Edit Profile";
    handleBack = () => setDrawerScreen(null);
  } else if (drawerScreen === "improvement") {
    innerTitle = "Improvement Book";
    handleBack = () => setDrawerScreen(null);
  } else if (drawerScreen === "routine") {
    innerTitle = "Routine Planner";
    handleBack = () => setDrawerScreen(null);
  } else if (activeTab === "pyqs" && pyqChapterId) {
    innerTitle = pyqChapterTitle || "Chapter PYQs";
    handleBack = () => setPyqChapterId(null);
  } else if (activeTab === "pyqs" && pyqSubjectId) {
    innerTitle = pyqSubjectTitle || "Chapters";
    handleBack = () => setPyqSubjectId(null);
  } else if (activeTab === "custom" && customInSession) {
    innerTitle = customTitle || "Custom Practice";
    handleBack = () => setCustomInSession(false);
  } else if (activeTab === "doubts" && selectedDoubtId) {
    innerTitle = selectedDoubtTitle ? selectedDoubtTitle.slice(0, 26) : "Doubt Discussion";
    handleBack = () => setSelectedDoubtId(null);
  }

  function switchTab(tab: BottomTab) {
    triggerHaptic("selection");
    setDrawerScreen(null);
    setActiveTab(tab);
  }

  const isFocusRunner =
    !drawerScreen &&
    ((activeTab === "pyqs" && Boolean(pyqChapterId)) ||
      (activeTab === "custom" && customInSession));

  if (user && settings.maintenanceMode && user.role !== "admin") {
    return (
      <div className="min-h-screen mesh-bg flex items-center justify-center p-5">
        <div className="glass-card rounded-3xl p-7 max-w-sm text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl lean-blue-gradient text-white">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">Scheduled Maintenance</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {settings.maintenanceMessage ||
              "AyuEdu is updating. Please check back in a few minutes!"}
          </p>
        </div>
      </div>
    );
  }

  const firstName = user?.fullName?.split(" ")[0] || "Student";

  return (
    <>
      {showSplash && <SplashIntro settings={settings} onDone={() => setShowSplash(false)} />}

      {!hydrating && !user && (
        <AuthScreen
          settings={settings}
          blockedReason={blockedReason}
          onSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setBlockedReason(null);
            hydrateSession();
          }}
        />
      )}

      {user && (
        <div className="relative min-h-screen mesh-bg pb-24">
          {/* Soft ambient liquid-light accents */}
          <div className="pointer-events-none fixed -top-24 -left-24 h-80 w-80 rounded-full bg-sky-200/40 blur-3xl animate-liquid-1" />
          <div className="pointer-events-none fixed top-1/2 -right-24 h-80 w-80 rounded-full bg-indigo-200/30 blur-3xl animate-liquid-2" />

          {/* Centered Mobile-First App Container */}
          <div className="relative z-10 mx-auto max-w-lg min-h-screen flex flex-col">
            {/* Top Bar (matches Mockup Part 1 profile header on Home, Back bar on inner screens) */}
            <header className="sticky top-0 z-30 glass-nav border-b px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              {innerTitle && handleBack ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    handleBack?.();
                  }}
                  className="flex-1 min-w-0 flex items-center gap-2 rounded-2xl bg-sky-50/90 border border-blue-200/70 px-3 py-2 text-slate-900 hover:bg-blue-100/70 transition-colors press-scale cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 text-blue-700 shrink-0" />
                  <span className="text-sm font-extrabold truncate">{innerTitle}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setDrawerOpen(true);
                  }}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left press-scale cursor-pointer"
                  aria-label="Open menu and profile"
                >
                  <div className="h-10 w-10 shrink-0 rounded-full overflow-hidden border-2 border-blue-200 bg-gradient-to-br from-blue-600 to-sky-500 text-white font-extrabold flex items-center justify-center shadow-xs">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      firstName.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900 truncate leading-tight">
                      {firstName}
                    </div>
                    <div className="flex items-center gap-2 text-[10.5px] font-bold text-slate-500 mt-0.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 text-amber-600">
                        <Flame className="h-3 w-3 fill-amber-500 text-orange-500" />
                        {dailyStats.streakDays} {dailyStats.streakDays === 1 ? "Day" : "Days"}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="inline-flex items-center gap-0.5 text-rose-600">
                        <Target className="h-3 w-3" />
                        Target: {user.targetPercentage || "95%+"}
                      </span>
                    </div>
                  </div>
                </button>
              )}

              {/* Right: Notification Bell */}
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  triggerHaptic("light");
                  setNotifOpen(true);
                }}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white border border-slate-200/80 text-slate-700 hover:bg-blue-50 press-scale cursor-pointer shadow-xs"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-extrabold text-white shadow-sm">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </button>
            </header>

            {/* Optional Announcement Strip */}
            {settings.announcementBanner && !innerTitle && activeTab === "pyqs" && (
              <div className="mx-3.5 mt-2.5 rounded-2xl bg-sky-50/95 border border-sky-200/80 px-3.5 py-2 text-[11px] font-semibold text-blue-900 flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span className="line-clamp-1">{settings.announcementBanner}</span>
              </div>
            )}

            {/* Main Content */}
            <main className="flex-1 px-3.5 pt-3">
              {drawerScreen === "profile" && (
                <EditProfileScreen
                  user={user}
                  onUpdated={(updatedUser) => setUser(updatedUser)}
                />
              )}
              {drawerScreen === "improvement" && (
                <ImprovementBookScreen
                  starredIds={starredIds}
                  onToggleStar={handleToggleStar}
                  onMasteredCallback={(qId) => {
                    setStarredIds((prev) => {
                      const next = new Set(prev);
                      next.delete(qId);
                      return next;
                    });
                  }}
                />
              )}
              {drawerScreen === "routine" && <RoutinePlannerTeaser settings={settings} />}

              {!drawerScreen && activeTab === "pyqs" && (
                <PyqsTab
                  userId={user.id}
                  subjects={subjects}
                  chapters={chapters}
                  questions={questions}
                  subjectCounts={subjectCounts}
                  chapterCounts={chapterCounts}
                  loadingSubjectId={loadingSubjectId}
                  progressMap={progressMap}
                  starredIds={starredIds}
                  dailyStats={dailyStats}
                  dailyGoalTarget={settings.dailyGoalTarget || 10}
                  boardExamDate={settings.boardExamDate}
                  selectedSubjectId={pyqSubjectId}
                  selectedChapterId={pyqChapterId}
                  onSelectSubject={(id, title) => {
                    setPyqSubjectId(id);
                    setPyqSubjectTitle(title || "");
                    if (id) ensureSubjectQuestions(id);
                  }}
                  onSelectChapter={(id, title) => {
                    setPyqChapterId(id);
                    setPyqChapterTitle(title || "");
                  }}
                  onUpdateProgress={(prog) =>
                    setProgressMap((prev) => ({ ...prev, [prog.chapterId]: prog }))
                  }
                  onToggleStar={handleToggleStar}
                  onRecordWrong={handleRecordWrong}
                  onQuestionSolved={handleQuestionSolved}
                  onAskVayu={handleAskVayu}
                />
              )}

              {!drawerScreen && activeTab === "custom" && (
                <CustomPracticeTab
                  subjects={subjects}
                  chapters={chapters}
                  questions={questions}
                  chapterCounts={chapterCounts}
                  loadingSubjectId={loadingSubjectId}
                  onEnsureSubjectQuestions={ensureSubjectQuestions}
                  starredIds={starredIds}
                  inSession={customInSession}
                  onStartSession={(title) => {
                    setCustomTitle(title);
                    setCustomInSession(true);
                  }}
                  onEndSession={() => setCustomInSession(false)}
                  onToggleStar={handleToggleStar}
                  onRecordWrong={handleRecordWrong}
                  onQuestionSolved={handleQuestionSolved}
                  onAskVayu={handleAskVayu}
                />
              )}

              {!drawerScreen && activeTab === "vayu" && (
                <VayuAiTab
                  initialRemaining={aiRemaining}
                  dailyLimit={aiDailyLimit}
                  prefillPrompt={aiPrefillPrompt}
                  prefillSubject={aiPrefillSubject}
                  onPrefillConsumed={() => {
                    setAiPrefillPrompt(null);
                    setAiPrefillSubject(null);
                  }}
                  onCreditsChange={(rem) => setAiRemaining(rem)}
                />
              )}

              {!drawerScreen && activeTab === "notes" && (
                <NotesTab user={user} onOpenDoubts={() => switchTab("doubts")} />
              )}

              {!drawerScreen && activeTab === "doubts" && (
                <DoubtsTab
                  currentUserId={user.id}
                  selectedDoubtId={selectedDoubtId}
                  onSelectDoubt={(id, title) => {
                    setSelectedDoubtId(id);
                    setSelectedDoubtTitle(title || "");
                  }}
                />
              )}
            </main>

            {/* Bottom Navigation Bar (5 Tabs: PYQs | Practice | vAyu AI | Notes | Doubts) */}
            {!isFocusRunner && (
              <nav className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
                <div className="pointer-events-auto w-full max-w-lg glass-nav border-t px-2 py-2 grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: "pyqs", label: "PYQs", icon: BookOpen },
                      { id: "custom", label: "Practice", icon: SlidersHorizontal },
                      { id: "vayu", label: "vAyu AI", icon: Sparkles },
                      { id: "notes", label: "Notes", icon: FileText },
                      { id: "doubts", label: "Doubts", icon: MessageCircleQuestion },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = !drawerScreen && activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchTab(tab.id)}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 px-1 transition-all press-scale cursor-pointer ${
                          active
                            ? "bg-blue-50 border border-blue-200/80 text-blue-700 shadow-xs"
                            : "text-slate-500 border border-transparent hover:text-blue-700 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className={`h-4.5 w-4.5 ${active ? "text-blue-600" : ""}`} />
                        <span className={`text-[10px] leading-tight ${active ? "font-extrabold" : "font-semibold"}`}>
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
          </div>

          <HamburgerDrawer
            open={drawerOpen}
            user={user}
            settings={settings}
            onClose={() => setDrawerOpen(false)}
            onNavigate={(screen) => {
              triggerHaptic("selection");
              setDrawerScreen(screen);
            }}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
          />

          <NotificationCentreModal
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            onCountUpdated={(count) => setUnreadNotifications(count)}
          />
        </div>
      )}
    </>
  );
}
