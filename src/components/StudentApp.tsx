"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ClipboardCheck,
  Menu,
  MessageCircleQuestion,
  SlidersHorizontal,
  Sparkles,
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
import { TestSeriesTab } from "@/components/student/TestSeriesTab";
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
  getLocalProgressMap,
  setCachedData,
} from "@/lib/cache";

type BottomTab = "pyqs" | "custom" | "vayu" | "test_series" | "doubts";
type DrawerRoute = null | "profile" | "improvement" | "routine";

const DEFAULT_SETTINGS: AppSettings = {
  appName: "AyuEdu",
  tagline: "Class 10 Board Mastery",
  logoUrl: "/images/ayuedu-logo.svg",
  splashBannerUrl: "/images/test-series-banner.svg",
  testSeriesBannerUrl: "/images/test-series-banner.svg",
  testSeriesTitle: "Class 10 Board-Level Probable Test Series",
  testSeriesDescription: "",
  testSeriesOriginalPrice: 100,
  testSeriesOfferPrice: 21,
  upiId: "ayuedu@upi",
  upiQrUrl: "/images/upi-qr-demo.svg",
  dailyAiLimit: 25,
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

  const [activePaperId, setActivePaperId] = useState<string | null>(null);
  const [activePaperTitle, setActivePaperTitle] = useState("");

  const [selectedDoubtId, setSelectedDoubtId] = useState<string | null>(null);
  const [selectedDoubtTitle, setSelectedDoubtTitle] = useState("");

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

    const cachedSubQs = await getCachedData<Question[]>(`subject_qs_v1_${subjectId}`, true);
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
        await setCachedData(`subject_qs_v1_${subjectId}`, subQs);
      }
    } catch {
      // Offline graceful fallback
    } finally {
      setLoadingSubjectId((cur) => (cur === subjectId ? null : cur));
    }
  }, []);

  const loadCatalog = useCallback(async (currentUser: SafeUser) => {
    // 1. Hydrate instantly from smart local cache (reduces DB reads for 2hr/day sessions)
    const cached = await getCachedData<{
      subjects: Subject[];
      chapters: Chapter[];
      questions: Question[];
      chapterCounts?: Record<string, ChapterQuestionCounts>;
      subjectCounts?: Record<string, number>;
      chapterProgress: ChapterProgress[];
      improvementBook: Array<{ questionId: string; reason: string }>;
    }>("catalog_v2", true);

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

    // 2. Refresh in background from server & flush any queued progress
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
          // Prefer whichever is newer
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
        await setCachedData("catalog_v2", fresh);
      }
    } catch {
      // Offline mode keeps using cached catalog
    }
  }, [hydrateSession]);

  useEffect(() => {
    if (user) {
      loadCatalog(user);
    }
  }, [user, loadCatalog]);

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
    });
  }

  async function handleRecordWrong(questionId: string) {
    await fetch("/api/improvement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, action: "add_wrong" }),
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setDrawerOpen(false);
    setDrawerScreen(null);
    setUser(null);
  }

  async function handleDeleteAccount() {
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
  } else if (activeTab === "test_series" && activePaperId) {
    innerTitle = activePaperTitle || "Board Paper";
    handleBack = () => setActivePaperId(null);
  } else if (activeTab === "doubts" && selectedDoubtId) {
    innerTitle = selectedDoubtTitle ? selectedDoubtTitle.slice(0, 26) : "Doubt Discussion";
    handleBack = () => setSelectedDoubtId(null);
  }

  function switchTab(tab: BottomTab) {
    setDrawerScreen(null);
    setActiveTab(tab);
  }

  const isFocusRunner =
    !drawerScreen &&
    ((activeTab === "pyqs" && Boolean(pyqChapterId)) ||
      (activeTab === "custom" && customInSession) ||
      (activeTab === "test_series" && Boolean(activePaperId)));

  if (user && settings.maintenanceMode && user.role !== "admin") {
    return (
      <div className="min-h-screen mesh-bg flex items-center justify-center p-5">
        <div className="glass-card rounded-3xl p-7 max-w-sm text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl lean-blue-gradient text-white">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">Scheduled Maintenance</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {settings.maintenanceMessage || "AyuEdu is updating. Please check back in a few minutes!"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {showSplash && (
        <SplashIntro settings={settings} onDone={() => setShowSplash(false)} />
      )}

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
        <div className="relative min-h-screen mesh-bg pb-22">
          {/* Liquid flow ambient backgrounds */}
          <div className="pointer-events-none fixed -top-24 -left-24 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl animate-liquid-1" />
          <div className="pointer-events-none fixed top-1/2 -right-24 h-80 w-80 rounded-full bg-blue-400/20 blur-3xl animate-liquid-2" />

          {/* Mobile-First Centered App Container */}
          <div className="relative z-10 mx-auto max-w-lg min-h-screen flex flex-col">
            {/* Top Navigation Bar */}
            <header className="sticky top-0 z-30 glass-nav border-b px-3.5 py-3 flex items-center justify-between gap-2">
              {/* Left: Hamburger 3-Bars */}
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setDrawerOpen(true)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/80 border border-blue-100 text-slate-700 hover:bg-blue-50 cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Center: AyuEdu Branding OR Back Button + Screen Title */}
              {innerTitle && handleBack ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="flex-1 min-w-0 flex items-center justify-center gap-2 rounded-2xl bg-blue-50/80 border border-blue-200/70 px-3 py-1.5 text-slate-900 hover:bg-blue-100/80 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 text-blue-700 shrink-0" />
                  <span className="text-sm font-extrabold truncate">{innerTitle}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.logoUrl || "/images/ayuedu-logo.svg"}
                    alt={settings.appName}
                    className="h-8 w-8 rounded-xl object-cover shadow-xs"
                  />
                  <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-800 to-sky-600 bg-clip-text text-transparent">
                    {settings.appName || "AyuEdu"}
                  </span>
                </div>
              )}

              {/* Right: Notification Bell */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen(true)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/85 border border-blue-100 text-slate-700 hover:bg-blue-50 cursor-pointer shadow-xs"
                >
                  <Bell className="h-5 w-5" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm">
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </span>
                  )}
                </button>
              </div>
            </header>

            {/* Optional Dynamic Announcement Strip */}
            {settings.announcementBanner && !innerTitle && (
              <div className="mx-3.5 mt-3 rounded-2xl bg-sky-100/85 border border-sky-200 px-3.5 py-2 text-[11px] font-semibold text-blue-900 flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span className="line-clamp-2">{settings.announcementBanner}</span>
              </div>
            )}

            {/* Main Content */}
            <main className="flex-1 px-3.5 pt-3.5">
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
              {drawerScreen === "routine" && (
                <RoutinePlannerTeaser settings={settings} />
              )}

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
                />
              )}

              {!drawerScreen && activeTab === "vayu" && (
                <VayuAiTab
                  initialRemaining={aiRemaining}
                  dailyLimit={aiDailyLimit}
                  onCreditsChange={(rem) => setAiRemaining(rem)}
                />
              )}

              {!drawerScreen && activeTab === "test_series" && (
                <TestSeriesTab
                  activePaperId={activePaperId}
                  onOpenPaper={(paperId, title) => {
                    setActivePaperId(paperId);
                    setActivePaperTitle(title);
                  }}
                  onClosePaper={() => setActivePaperId(null)}
                  onStatusRefresh={hydrateSession}
                />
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

            {/* Bottom Navigation Bar (5 Tabs — auto-hides inside Focus Mode runners) */}
            {!isFocusRunner && (
              <nav className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
                <div className="pointer-events-auto w-full max-w-lg glass-nav border-t px-1.5 py-1.5 grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: "pyqs", label: "PYQs", icon: BookOpen },
                      { id: "custom", label: "Practice", icon: SlidersHorizontal },
                      { id: "vayu", label: "vAyu AI", icon: Sparkles },
                      { id: "test_series", label: "Tests", icon: ClipboardCheck },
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
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 px-1 transition-all cursor-pointer ${
                          active
                            ? "lean-blue-gradient text-white shadow-md shadow-blue-600/25"
                            : "text-slate-500 hover:text-blue-700 hover:bg-blue-50/70"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="text-[10px] font-bold leading-tight">{tab.label}</span>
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
            onNavigate={(screen) => setDrawerScreen(screen)}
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
