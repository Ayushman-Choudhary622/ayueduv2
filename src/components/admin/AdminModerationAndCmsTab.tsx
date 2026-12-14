"use client";

import { useState } from "react";
import {
  BellPlus,
  Edit3,
  ImagePlus,
  Pin,
  PinOff,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AppSettings, DoubtPost, SafeUser } from "@/types";
import { compressImageToUnder200KB } from "@/lib/imageCompression";

export function AdminModerationTab({
  doubts,
  onRefresh,
}: {
  doubts: DoubtPost[];
  onRefresh: () => Promise<void>;
}) {
  async function togglePin(d: DoubtPost) {
    await fetch("/api/admin/doubts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doubtId: d.id, isPinned: !d.isPinned }),
    });
    await onRefresh();
  }

  async function editDoubt(d: DoubtPost) {
    const newTitle = window.prompt("Edit Doubt Title:", d.title);
    if (newTitle === null) return;
    const newDesc = window.prompt("Edit Doubt Description:", d.description);
    if (newDesc === null) return;
    await fetch("/api/admin/doubts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doubtId: d.id, title: newTitle, description: newDesc }),
    });
    await onRefresh();
  }

  async function removeDoubtImage(d: DoubtPost) {
    await fetch("/api/admin/doubts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doubtId: d.id, removeImage: true }),
    });
    await onRefresh();
  }

  async function deleteDoubt(doubtId: string) {
    if (!window.confirm("Permanently delete this doubt post and all replies?")) return;
    await fetch(`/api/admin/doubts?doubtId=${encodeURIComponent(doubtId)}`, {
      method: "DELETE",
    });
    await onRefresh();
  }

  async function editReply(doubtId: string, replyId: string, currentText: string) {
    const next = window.prompt("Edit reply content:", currentText);
    if (next === null) return;
    await fetch("/api/admin/doubts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doubtId, replyId, content: next }),
    });
    await onRefresh();
  }

  async function deleteReply(doubtId: string, replyId: string) {
    await fetch(
      `/api/admin/doubts?doubtId=${encodeURIComponent(doubtId)}&replyId=${encodeURIComponent(replyId)}`,
      { method: "DELETE" }
    );
    await onRefresh();
  }

  return (
    <div className="space-y-3.5">
      {doubts.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
          No community doubts posted yet.
        </div>
      ) : (
        doubts.map((d) => (
          <div key={d.id} className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 font-bold">
                    {d.subject}
                  </span>
                  <span className="text-slate-500">by {d.authorName}</span>
                  {d.isPinned && (
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-bold">
                      PINNED
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 mt-1">{d.title}</h3>
                <p className="text-xs text-slate-600 mt-0.5">{d.description}</p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={d.isPinned ? "Unpin" : "Pin"}
                  onClick={() => togglePin(d)}
                  className="rounded-lg p-1.5 bg-white border border-slate-200 text-amber-600 cursor-pointer"
                >
                  {d.isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  title="Edit Post"
                  onClick={() => editDoubt(d)}
                  className="rounded-lg p-1.5 bg-white border border-slate-200 text-blue-600 cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Delete Post"
                  onClick={() => deleteDoubt(d.id)}
                  className="rounded-lg p-1.5 bg-white border border-slate-200 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {d.imageUrl && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.imageUrl} alt="Doubt img" className="h-16 rounded-xl border object-cover" />
                <button
                  type="button"
                  onClick={() => removeDoubtImage(d)}
                  className="text-xs font-bold text-rose-600 underline cursor-pointer"
                >
                  Delete Attached Image
                </button>
              </div>
            )}

            {/* Replies moderation */}
            <div className="space-y-2 border-t border-slate-100 pt-2.5">
              {d.replies.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white border border-slate-100 p-3 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 flex items-center gap-1">
                      {r.isAi && <Sparkles className="h-3 w-3 text-blue-600" />}
                      {r.authorName}
                    </div>
                    <p className="text-slate-600 mt-0.5 line-clamp-3 whitespace-pre-line">
                      {r.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => editReply(d.id, r.id, r.content)}
                      className="p-1 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReply(d.id, r.id)}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function AdminCmsAndBroadcastTab({
  settings,
  users,
  onRefresh,
}: {
  settings: AppSettings;
  users: SafeUser[];
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Broadcast notification state
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMsg, setNotifMsg] = useState("");
  const [sendToAll, setSendToAll] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState(
    users.find((u) => u.role === "student")?.id || ""
  );
  const [sendingNotif, setSendingNotif] = useState(false);

  async function handleImagePick(
    key: "logoUrl" | "splashBannerUrl" | "testSeriesBannerUrl" | "upiQrUrl",
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file);
    setForm((prev) => ({ ...prev, [key]: compressed.dataUrl }));
    e.target.value = "";
  }

  async function saveCms(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setSavedMsg("CMS & App Settings updated live!");
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function sendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMsg.trim()) return;
    setSendingNotif(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: notifTitle.trim(),
          message: notifMsg.trim(),
          sendToAll,
          targetUserIds: sendToAll ? [] : [selectedUserId],
        }),
      });
      if (res.ok) {
        setNotifTitle("");
        setNotifMsg("");
        alert("Notification sent!");
        await onRefresh();
      }
    } finally {
      setSendingNotif(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Dynamic App & CMS Settings */}
      <form onSubmit={saveCms} className="glass-card rounded-3xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Dynamic App Branding & CMS Settings
            </h2>
            <p className="text-xs text-slate-500">
              Replace any image, pricing, UPI QR, daily AI quota, or Routine Planner text live.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="lean-blue-gradient text-white font-bold px-4 py-2.5 rounded-2xl text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save All Settings"}
          </button>
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
            {savedMsg}
          </div>
        )}

        {/* Images Upload Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { key: "logoUrl", label: "App Logo" },
              { key: "splashBannerUrl", label: "Splash Banner" },
              { key: "testSeriesBannerUrl", label: "Test Series Banner" },
              { key: "upiQrUrl", label: "UPI QR Code Image" },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="rounded-2xl bg-white border border-blue-100 p-3 space-y-2 text-xs"
            >
              <div className="font-bold text-slate-800">{item.label}</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={form[item.key] || "/images/ayuedu-logo.svg"}
                alt={item.label}
                className="h-24 w-full rounded-xl object-contain bg-slate-50 border border-slate-100"
              />
              <label className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 border border-blue-200 py-1.5 font-bold text-blue-700 cursor-pointer hover:bg-sky-100">
                <ImagePlus className="h-3.5 w-3.5" />
                Replace (&lt;200KB)
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImagePick(item.key, e)}
                />
              </label>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">App Name</label>
            <input
              value={form.appName}
              onChange={(e) => setForm({ ...form, appName: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Test Series Original Price (₹)
            </label>
            <input
              type="number"
              value={form.testSeriesOriginalPrice}
              onChange={(e) =>
                setForm({ ...form, testSeriesOriginalPrice: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Test Series Offer Price (₹)
            </label>
            <input
              type="number"
              value={form.testSeriesOfferPrice}
              onChange={(e) =>
                setForm({ ...form, testSeriesOfferPrice: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">UPI ID</label>
            <input
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Daily vAyu AI Limit / Student
            </label>
            <input
              type="number"
              min={1}
              value={form.dailyAiLimit}
              onChange={(e) => setForm({ ...form, dailyAiLimit: Number(e.target.value) })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Test Series Title</label>
            <input
              value={form.testSeriesTitle}
              onChange={(e) => setForm({ ...form, testSeriesTitle: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Top Announcement Banner</label>
            <input
              value={form.announcementBanner || ""}
              onChange={(e) => setForm({ ...form, announcementBanner: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="block font-bold text-slate-700 mb-1">Test Series Description</label>
          <textarea
            rows={2}
            value={form.testSeriesDescription}
            onChange={(e) => setForm({ ...form, testSeriesDescription: e.target.value })}
            className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Routine Planner Title</label>
            <input
              value={form.routinePlannerTitle}
              onChange={(e) => setForm({ ...form, routinePlannerTitle: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Routine Planner Upcoming Teaser Text
            </label>
            <input
              value={form.routinePlannerText}
              onChange={(e) => setForm({ ...form, routinePlannerText: e.target.value })}
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
        </div>

        {/* Advanced AI & Platform Access Controls */}
        <div className="rounded-2xl bg-sky-50/80 border border-sky-200 p-4 space-y-3 text-xs">
          <div className="font-extrabold text-blue-900">
            AI Engine & Platform Access Controls
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex items-center gap-2 font-bold text-slate-800 bg-white rounded-xl px-3 py-2 border border-blue-100 cursor-pointer">
              <input
                type="checkbox"
                checked={form.aiEnabled !== false}
                onChange={(e) => setForm({ ...form, aiEnabled: e.target.checked })}
              />
              Enable vAyu AI
            </label>

            <label className="flex items-center gap-2 font-bold text-slate-800 bg-white rounded-xl px-3 py-2 border border-blue-100 cursor-pointer">
              <input
                type="checkbox"
                checked={form.registrationOpen !== false}
                onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
              />
              Allow New Sign-Ups
            </label>

            <label className="flex items-center gap-2 font-bold text-slate-800 bg-white rounded-xl px-3 py-2 border border-blue-100 cursor-pointer">
              <input
                type="checkbox"
                checked={form.testSeriesOpen !== false}
                onChange={(e) => setForm({ ...form, testSeriesOpen: e.target.checked })}
              />
              Test Series Open
            </label>

            <label className="flex items-center gap-2 font-bold text-rose-700 bg-white rounded-xl px-3 py-2 border border-rose-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.maintenanceMode)}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              />
              Maintenance Mode
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                vAyu AI Provider Routing
              </label>
              <select
                value={form.aiProviderMode || "auto"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    aiProviderMode: e.target.value as AppSettings["aiProviderMode"],
                  })
                }
                className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
              >
                <option value="auto">Auto (Groq Fast First → Gemini Fallback)</option>
                <option value="groq">Groq Only (Ultra-Fast)</option>
                <option value="gemini">Gemini Only</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Maintenance Banner Message
              </label>
              <input
                value={form.maintenanceMessage || ""}
                onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
                placeholder="Shown when Maintenance Mode is enabled"
                className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Custom vAyu AI Tutor Guidance (System Prompt Add-on)
            </label>
            <textarea
              rows={2}
              value={form.aiCustomInstruction || ""}
              onChange={(e) => setForm({ ...form, aiCustomInstruction: e.target.value })}
              placeholder="e.g., Always mention NCERT page/exercise references and CBSE 2026 marking tips."
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
        </div>
      </form>

      {/* 2. Broadcast Notification Tool */}
      <form onSubmit={sendBroadcast} className="glass-card rounded-3xl p-5 space-y-3.5">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <BellPlus className="h-4 w-4 text-blue-600" />
          Broadcast Notification Tool
        </h3>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="radio"
              checked={sendToAll}
              onChange={() => setSendToAll(true)}
            />
            All Students
          </label>
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="radio"
              checked={!sendToAll}
              onChange={() => setSendToAll(false)}
            />
            Specific Student
          </label>
          {!sendToAll && (
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="rounded-xl border border-blue-100 bg-white px-3 py-1.5"
            >
              {users
                .filter((u) => u.role === "student")
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
            </select>
          )}
        </div>

        <input
          type="text"
          required
          value={notifTitle}
          onChange={(e) => setNotifTitle(e.target.value)}
          placeholder="Notification Title (e.g., Board Exam Mock Schedule)"
          className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm outline-none"
        />
        <textarea
          required
          rows={2}
          value={notifMsg}
          onChange={(e) => setNotifMsg(e.target.value)}
          placeholder="Write announcement message..."
          className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2 text-sm outline-none"
        />

        <button
          type="submit"
          disabled={sendingNotif}
          className="lean-blue-gradient text-white font-bold px-5 py-2.5 rounded-2xl text-xs shadow-md inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          {sendingNotif ? "Sending..." : "Send Notification"}
        </button>
      </form>
    </div>
  );
}
