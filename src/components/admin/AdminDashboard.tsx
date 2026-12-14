"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  Database,
  Download,
  LayoutDashboard,
  LogOut,
  MessageCircleQuestion,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  AppSettings,
  Chapter,
  DoubtPost,
  DynamicFormField,
  Question,
  SafeUser,
  Subject,
  TestSeriesPaper,
  TestSeriesRegistration,
} from "@/types";
import { AdminLogin } from "./AdminLogin";
import { AdminContentTab } from "./AdminContentTab";
import { AdminUsersTab } from "./AdminUsersTab";
import { AdminTestSeriesTab } from "./AdminTestSeriesTab";
import {
  AdminCmsAndBroadcastTab,
  AdminModerationTab,
} from "./AdminModerationAndCmsTab";

interface AdminOverviewData {
  persistenceMode?: "supabase" | "supabase_error" | "local";
  persistenceError?: string | null;
  stats: {
    totalUsers: number;
    activeUsers: number;
    pendingPayments: number;
    totalPyqs: number;
    totalDoubts: number;
    aiQueriesToday: number;
    aiQueriesTotal: number;
  };
  users: SafeUser[];
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  totalQuestionsCount?: number;
  questionCountsBySubject?: Record<string, number>;
  questionCountsByChapter?: Record<string, number>;
  registrations: TestSeriesRegistration[];
  formFields: DynamicFormField[];
  papers: TestSeriesPaper[];
  doubts: DoubtPost[];
  settings: AppSettings;
}

type AdminSection =
  | "overview"
  | "content"
  | "users"
  | "test_series"
  | "moderation"
  | "cms";

export function AdminDashboard() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminUser, setAdminUser] = useState<SafeUser | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [section, setSection] = useState<AdminSection>("overview");

  const loadOverview = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meJson = await meRes.json();
      if (!meJson.user || meJson.user.role !== "admin") {
        setAdminUser(null);
        setData(null);
        return;
      }
      setAdminUser(meJson.user);

      const ovRes = await fetch("/api/admin/overview");
      if (ovRes.ok) {
        setData(await ovRes.json());
      }
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAdminUser(null);
    setData(null);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center text-sm font-semibold">
        Loading Super Admin Panel...
      </div>
    );
  }

  if (!adminUser || !data) {
    return <AdminLogin onSuccess={() => loadOverview()} />;
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "content", label: "Questions & CSV", icon: BookOpen },
    { id: "users", label: "Users", icon: Users },
    {
      id: "test_series",
      label: "Test Series",
      icon: ClipboardCheck,
      badge: data.stats.pendingPayments || undefined,
    },
    { id: "moderation", label: "Doubts Mod", icon: MessageCircleQuestion },
    { id: "cms", label: "CMS & Push", icon: Settings2 },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 glass-nav border-b px-4 py-3">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-100 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Student App
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl lean-blue-gradient text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-slate-900">
                  {data.settings.appName} Super Admin
                </h1>
                <p className="text-[11px] text-slate-500">{adminUser.email}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>

        {/* Navigation Strip (Desktop & Mobile friendly) */}
        <div className="mx-auto max-w-6xl mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "lean-blue-gradient text-white shadow-md"
                    : "bg-white/85 border border-blue-100 text-slate-700 hover:bg-blue-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
                {item.badge !== undefined && (
                  <span className="rounded-full bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[10px] font-extrabold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6 space-y-6">
        {section === "overview" && (
          <div className="space-y-5">
            {/* Database Persistence & Backup Strip */}
            <div
              className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                data.persistenceMode === "supabase"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : data.persistenceMode === "supabase_error"
                  ? "bg-rose-50 border-rose-200 text-rose-900"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <Database className="h-4 w-4 shrink-0" />
                {data.persistenceMode === "supabase"
                  ? "Supabase PostgreSQL Connected — All questions, users, payments & progress persist permanently."
                  : data.persistenceMode === "supabase_error"
                  ? `Supabase Error: ${data.persistenceError || "Tables missing or key invalid — run supabase/schema.sql in Supabase SQL Editor."}`
                  : "Local/Ephemeral Mode — Connect NEXT_PUBLIC_SUPABASE_URL & keys in Vercel Env Vars for permanent cloud persistence."}
              </div>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(data, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `ayuedu-backup-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-current/20 px-3 py-1.5 font-bold hover:opacity-90 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON Backup
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: "Total Students", val: data.stats.totalUsers, icon: Users },
                { label: "Active (24h)", val: data.stats.activeUsers, icon: Activity },
                { label: "Pending Payments", val: data.stats.pendingPayments, icon: CreditCard },
                { label: "Total PYQs", val: data.stats.totalPyqs, icon: BookOpen },
                { label: "Community Doubts", val: data.stats.totalDoubts, icon: MessageCircleQuestion },
                {
                  label: "vAyu AI Today",
                  val: `${data.stats.aiQueriesToday} (${data.stats.aiQueriesTotal} total)`,
                  icon: Sparkles,
                },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="glass-card rounded-3xl p-4 space-y-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="text-xl font-extrabold text-slate-900">{kpi.val}</div>
                    <div className="text-[11px] font-semibold text-slate-500">{kpi.label}</div>
                  </div>
                );
              })}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="glass-card rounded-3xl p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSection("content")}
                    className="rounded-2xl bg-white border border-blue-100 p-3 text-left font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                  >
                    + Bulk CSV/Excel Import
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("test_series")}
                    className="rounded-2xl bg-white border border-blue-100 p-3 text-left font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                  >
                    Review UPI Payments ({data.stats.pendingPayments})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("users")}
                    className="rounded-2xl bg-white border border-blue-100 p-3 text-left font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                  >
                    Manage Students ({data.stats.totalUsers})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("cms")}
                    className="rounded-2xl bg-white border border-blue-100 p-3 text-left font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                  >
                    Edit Branding & AI Limit
                  </button>
                </div>
              </div>

              <div className="glass-card rounded-3xl p-5 space-y-2.5">
                <h3 className="text-sm font-extrabold text-slate-900">Free-Tier Guardrails Active</h3>
                <div className="text-xs text-slate-600 space-y-1.5">
                  <div>• Client-side WebP/JPEG image compression (&lt;200KB) enabled on all uploads</div>
                  <div>• Daily vAyu AI cap: <strong>{data.settings.dailyAiLimit} queries/student/day</strong></div>
                  <div>• Smart local catalog cache + batched progress sync active</div>
                  <div>• Test Series Offer: <strong>₹{data.settings.testSeriesOfferPrice}</strong> (<s>₹{data.settings.testSeriesOriginalPrice}</s>) via UPI <code>{data.settings.upiId}</code></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === "content" && (
          <AdminContentTab
            subjects={data.subjects}
            chapters={data.chapters}
            questions={data.questions}
            questionCountsBySubject={data.questionCountsBySubject}
            questionCountsByChapter={data.questionCountsByChapter}
            onRefresh={loadOverview}
          />
        )}

        {section === "users" && (
          <AdminUsersTab users={data.users} onRefresh={loadOverview} />
        )}

        {section === "test_series" && (
          <AdminTestSeriesTab
            registrations={data.registrations}
            formFields={data.formFields}
            papers={data.papers}
            onRefresh={loadOverview}
          />
        )}

        {section === "moderation" && (
          <AdminModerationTab doubts={data.doubts} onRefresh={loadOverview} />
        )}

        {section === "cms" && (
          <AdminCmsAndBroadcastTab
            settings={data.settings}
            users={data.users}
            onRefresh={loadOverview}
          />
        )}
      </main>
    </div>
  );
}
