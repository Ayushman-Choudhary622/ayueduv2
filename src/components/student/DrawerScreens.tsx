"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookMarked,
  CalendarClock,
  Camera,
  CheckCheck,
  LogOut,
  Sparkles,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import type { AppNotification, AppSettings, ImprovementItem, Question, SafeUser } from "@/types";
import { compressImageToUnder200KB, formatBytesKB } from "@/lib/imageCompression";
import { QuestionCard } from "@/components/QuestionCard";

export function EditProfileScreen({
  user,
  onUpdated,
}: {
  user: SafeUser;
  onUpdated: (user: SafeUser) => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [board, setBoard] = useState(user.board);
  const [targetPercentage, setTargetPercentage] = useState(user.targetPercentage || "95%+");
  const [password, setPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || "");
  const [imgNote, setImgNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file, 512);
    setAvatarUrl(compressed.dataUrl);
    setImgNote(
      `Compressed ${formatBytesKB(compressed.originalBytes)} → ${formatBytesKB(compressed.compressedBytes)}`
    );
    e.target.value = "";
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          board,
          targetPercentage,
          avatarUrl,
          password: password || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.user) {
        onUpdated(json.user);
        setPassword("");
        setMessage("Profile updated successfully!");
      } else {
        setMessage(json.error || "Could not update profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="glass-card rounded-3xl p-5 space-y-4 pb-6">
      <div className="flex flex-col items-center gap-2">
        <div className="relative h-20 w-20 rounded-full overflow-hidden border-2 border-blue-200 bg-blue-50 flex items-center justify-center">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={fullName} className="h-full w-full object-cover" />
          ) : (
            <span className="text-2xl font-extrabold text-blue-700">
              {fullName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <label className="absolute bottom-0 inset-x-0 bg-slate-900/60 text-white py-1 flex justify-center cursor-pointer">
            <Camera className="h-3.5 w-3.5" />
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </label>
        </div>
        {imgNote && <span className="text-[11px] text-emerald-700 font-medium">{imgNote}</span>}
      </div>

      {message && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs font-semibold text-blue-800">
          {message}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Board</label>
          <select
            value={board}
            onChange={(e) => setBoard(e.target.value)}
            className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="CBSE">CBSE</option>
            <option value="ICSE">ICSE</option>
            <option value="State Board">State Board</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Target Board Percentage
        </label>
        <select
          value={targetPercentage}
          onChange={(e) => setTargetPercentage(e.target.value)}
          className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
        >
          <option value="98%+">98%+ (Topper)</option>
          <option value="95%+">95%+ (Distinction)</option>
          <option value="90%+">90%+ (Merit)</option>
          <option value="85%+">85%+</option>
          <option value="80%+">80%+</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          New Password (leave blank to keep current)
        </label>
        <input
          type="password"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full lean-blue-gradient text-white font-bold py-3 rounded-2xl shadow-md cursor-pointer"
      >
        {saving ? "Saving..." : "Save Profile Changes"}
      </button>
    </form>
  );
}

interface EnrichedImprovement extends ImprovementItem {
  question: Question;
}

export function ImprovementBookScreen({
  starredIds,
  onToggleStar,
  onMasteredCallback,
}: {
  starredIds: Set<string>;
  onToggleStar: (questionId: string) => void;
  onMasteredCallback: (questionId: string) => void;
}) {
  const [items, setItems] = useState<EnrichedImprovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState("All");

  async function loadItems() {
    setLoading(true);
    try {
      const res = await fetch("/api/improvement");
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, []);

  async function handleMarkMastered(questionId: string) {
    await fetch("/api/improvement", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, mastered: true }),
    });
    setItems((prev) => prev.filter((i) => i.questionId !== questionId));
    onMasteredCallback(questionId);
  }

  const subjects = Array.from(
    new Set(items.map((i) => i.question.subjectName || "General"))
  );
  const visible =
    subjectFilter === "All"
      ? items
      : items.filter((i) => (i.question.subjectName || "General") === subjectFilter);

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
        Loading your Improvement Book...
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="lean-blue-gradient rounded-3xl p-4 text-white shadow-lg">
        <div className="flex items-center gap-2 font-extrabold text-base">
          <BookMarked className="h-5 w-5" />
          Improvement Book ({items.length})
        </div>
        <p className="text-xs text-sky-100 mt-1">
          Every wrong answer & starred PYQ appears here. Re-attempt and mark as &ldquo;Mastered&rdquo; once confident!
        </p>
      </div>

      {subjects.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {["All", ...subjects].map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                subjectFilter === sub
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-600 border border-blue-100"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-2">
          <Award className="h-10 w-10 text-emerald-500 mx-auto" />
          <div className="text-sm font-extrabold text-slate-900">
            Your Improvement Book is clear!
          </div>
          <p className="text-xs text-slate-500">
            Questions you get wrong or star while solving PYQs & Custom Practice will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visible.map((item, idx) => (
            <QuestionCard
              key={item.id}
              question={item.question}
              index={idx}
              total={visible.length}
              isStarred={starredIds.has(item.questionId) || item.reason !== "wrong"}
              showMasterButton
              onToggleStar={onToggleStar}
              onAnswerResult={() => {}}
              onMarkMastered={handleMarkMastered}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function RoutinePlannerTeaser({ settings }: { settings: AppSettings }) {
  return (
    <div className="glass-card rounded-3xl p-6 text-center space-y-4">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl lean-blue-gradient text-white shadow-lg">
        <CalendarClock className="h-8 w-8" />
      </div>
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-xs font-bold">
        <Sparkles className="h-3.5 w-3.5" />
        Coming Soon / Upcoming Feature
      </span>
      <h2 className="text-xl font-extrabold text-slate-900">
        {settings.routinePlannerTitle || "Smart Routine Planner"}
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        {settings.routinePlannerText}
      </p>
      <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 text-left space-y-2 text-xs text-slate-700">
        <div className="font-bold text-blue-800">What&apos;s Coming in v2:</div>
        <div>• Auto-scheduled revision slots for your Improvement Book chapters</div>
        <div>• Subject-wise Board Exam countdown targets</div>
        <div>• Daily Pomodoro & streak tracking</div>
      </div>
    </div>
  );
}

export function NotificationCentreModal({
  open,
  onClose,
  onCountUpdated,
}: {
  open: boolean;
  onClose: () => void;
  onCountUpdated: (unread: number) => void;
}) {
  const [items, setItems] = useState<Array<AppNotification & { isRead: boolean }>>([]);

  async function load() {
    const res = await fetch("/api/notifications");
    if (res.ok) {
      const json = await res.json();
      const list = json.notifications || [];
      setItems(list);
      onCountUpdated(list.filter((n: { isRead: boolean }) => !n.isRead).length);
    }
  }

  useEffect(() => {
    if (open) load();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    onCountUpdated(0);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-sm bg-slate-50 h-full shadow-2xl flex flex-col">
        <div className="p-4 border-b border-blue-100 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-slate-900">
            <Bell className="h-4 w-4 text-blue-600" />
            Notifications
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {items.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-10">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl p-3.5 border text-xs space-y-1 ${
                  n.isRead
                    ? "bg-white border-slate-100 text-slate-600"
                    : "bg-sky-50 border-blue-200 text-slate-800 shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{n.title}</span>
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />}
                </div>
                <p className="leading-relaxed">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function HamburgerDrawer({
  open,
  user,
  settings,
  onClose,
  onNavigate,
  onLogout,
  onDeleteAccount,
}: {
  open: boolean;
  user: SafeUser;
  settings: AppSettings;
  onClose: () => void;
  onNavigate: (screen: "profile" | "improvement" | "routine") => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex">
      <div className="w-76 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col justify-between p-4">
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logoUrl || "/images/ayuedu-logo.svg"}
                alt={settings.appName}
                className="h-9 w-9 rounded-xl object-cover"
              />
              <div>
                <div className="text-sm font-extrabold text-slate-900">{settings.appName}</div>
                <div className="text-[11px] text-blue-600 font-semibold">{user.board} Class 10</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Student card */}
          <div className="rounded-2xl bg-gradient-to-br from-sky-50 to-blue-50 border border-blue-100 p-3.5 flex items-center gap-3">
            <div className="h-11 w-11 rounded-full overflow-hidden bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt={user.fullName} className="h-full w-full object-cover" />
              ) : (
                user.fullName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 truncate">{user.fullName}</div>
              <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
            </div>
          </div>

          {/* Menu Items */}
          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("profile");
              }}
              className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800 transition-colors cursor-pointer"
            >
              <UserCog className="h-4 w-4 text-blue-600" />
              Edit Profile
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("improvement");
              }}
              className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800 transition-colors cursor-pointer"
            >
              <BookMarked className="h-4 w-4 text-blue-600" />
              Improvement Book
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("routine");
              }}
              className="w-full flex items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <CalendarClock className="h-4 w-4 text-blue-600" />
                Routine Planner
              </span>
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                Coming Soon
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <LogOut className="h-4 w-4 text-slate-500" />
            Logout
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-60 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">Delete Account Permanently?</h3>
        <div className="text-xs text-slate-600 leading-relaxed">
          This will permanently erase your AyuEdu profile, PYQ progress, and Improvement Book. This cannot be undone.
        </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 rounded-2xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDeleteAccount();
                }}
                className="flex-1 rounded-2xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
