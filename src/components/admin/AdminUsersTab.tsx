"use client";

import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Edit3, KeyRound, Search, Trash2, X } from "lucide-react";
import type { SafeUser } from "@/types";

export function AdminUsersTab({
  users,
  onRefresh,
}: {
  users: SafeUser[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [editingUser, setEditingUser] = useState<SafeUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBoard, setEditBoard] = useState("CBSE");
  const [editTsStatus, setEditTsStatus] = useState("not_applied");
  const [editBonusCredits, setEditBonusCredits] = useState(0);
  const [tempPassword, setTempPassword] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
      );
    });
  }, [users, search]);

  function openEdit(u: SafeUser) {
    setEditingUser(u);
    setEditName(u.fullName);
    setEditEmail(u.email);
    setEditPhone(u.phone);
    setEditBoard(u.board);
    setEditTsStatus(u.testSeriesStatus);
    setEditBonusCredits(u.bonusAiCredits || 0);
    setTempPassword("");
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: editingUser.id,
        fullName: editName,
        email: editEmail,
        phone: editPhone,
        board: editBoard,
        testSeriesStatus: editTsStatus,
        bonusAiCredits: editBonusCredits,
        temporaryPassword: tempPassword || undefined,
      }),
    });
    setEditingUser(null);
    await onRefresh();
  }

  async function resetStudentProgress(u: SafeUser) {
    if (!window.confirm(`Reset PYQ progress and Improvement Book for ${u.fullName}?`)) return;
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, resetProgress: true }),
    });
    alert(`Progress reset for ${u.fullName}.`);
  }

  async function setStatus(userId: string, accountStatus: "active" | "suspended") {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, accountStatus }),
    });
    await onRefresh();
  }

  async function resetPasswordQuick(u: SafeUser) {
    const pwd = window.prompt(`Enter temporary password (min 6 chars) for ${u.fullName}:`, "Reset@123");
    if (!pwd || pwd.length < 6) return;
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, temporaryPassword: pwd }),
    });
    alert(`Temporary password set to "${pwd}" for ${u.email}`);
  }

  async function terminateUser(u: SafeUser) {
    if (!window.confirm(`Permanently delete ${u.fullName} (${u.email}) and all their data?`)) {
      return;
    }
    await fetch(`/api/admin/users?userId=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    await onRefresh();
  }

  return (
    <div className="space-y-4">
      <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students by name, email, or phone..."
            className="w-full rounded-2xl border border-blue-100 bg-white pl-10 pr-3 py-2.5 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <span className="text-xs font-bold text-slate-600">{filtered.length} Users</span>
      </div>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-blue-50/90 text-blue-900 font-bold border-b border-blue-100">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Phone & Board</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Test Series</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white/80">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-blue-50/40">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">
                      {u.fullName}{" "}
                      {u.role === "admin" && (
                        <span className="ml-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                          ADMIN
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{u.phone || "—"}</div>
                    <div className="text-[11px] text-blue-700 font-semibold">{u.board}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        u.testSeriesStatus === "approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : u.testSeriesStatus === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : u.testSeriesStatus === "rejected"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {u.testSeriesStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        u.accountStatus === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Edit User"
                        onClick={() => openEdit(u)}
                        className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Set Temporary Password"
                        onClick={() => resetPasswordQuick(u)}
                        className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 cursor-pointer"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      {u.role !== "admin" && (
                        <>
                          {u.accountStatus === "active" ? (
                            <button
                              type="button"
                              title="Suspend Account"
                              onClick={() => setStatus(u.id, "suspended")}
                              className="rounded-lg p-1.5 text-orange-600 hover:bg-orange-50 cursor-pointer"
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              title="Reactivate Account"
                              onClick={() => setStatus(u.id, "active")}
                              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Permanently Terminate Account"
                            onClick={() => terminateUser(u)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-md rounded-3xl bg-white p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Edit User Details</h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="Phone"
                className="rounded-xl border border-blue-100 px-3 py-2 text-sm"
              />
              <select
                value={editBoard}
                onChange={(e) => setEditBoard(e.target.value)}
                className="rounded-xl border border-blue-100 px-3 py-2 text-sm"
              >
                <option value="CBSE">CBSE</option>
                <option value="ICSE">ICSE</option>
                <option value="State Board">State Board</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Test Series Access
                </label>
                <select
                  value={editTsStatus}
                  onChange={(e) => setEditTsStatus(e.target.value)}
                  className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm"
                >
                  <option value="not_applied">not_applied</option>
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Bonus Daily AI Credits
                </label>
                <input
                  type="number"
                  min={0}
                  value={editBonusCredits}
                  onChange={(e) => setEditBonusCredits(Number(e.target.value))}
                  className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Set Temporary Password (optional, min 6 chars)
              </label>
              <input
                type="text"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Leave blank to keep existing"
                className="w-full rounded-xl border border-blue-100 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => resetStudentProgress(editingUser)}
                className="rounded-2xl border border-amber-300 bg-amber-50 px-3 py-3 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                Reset Progress
              </button>
              <button
                type="submit"
                className="flex-1 lean-blue-gradient text-white font-bold py-3 rounded-2xl shadow-md cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
