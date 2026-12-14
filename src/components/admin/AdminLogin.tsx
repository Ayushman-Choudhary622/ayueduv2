"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lock, Mail, ShieldCheck, AlertTriangle } from "lucide-react";
import type { SafeUser } from "@/types";

export function AdminLogin({ onSuccess }: { onSuccess: (user: SafeUser) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal: "admin" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid admin credentials.");
        return;
      }
      onSuccess(json.user);
    } catch {
      setError("Network error while logging in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="pointer-events-none fixed -top-24 -left-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl animate-liquid-1" />
      <div className="pointer-events-none fixed -bottom-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl animate-liquid-2" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-xl p-7 shadow-2xl border border-white/40 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Student App
          </Link>
          <span className="rounded-full bg-blue-100 text-blue-800 px-3 py-1 text-[11px] font-bold">
            Restricted Portal
          </span>
        </div>

        <div className="text-center space-y-1.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl lean-blue-gradient text-white shadow-lg">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">AyuEdu Super Admin</h1>
          <p className="text-xs text-slate-500">
            Full control over PYQs, Test Series payments, Users, Community & App CMS
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Admin Email</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ayuedu.com"
                className="w-full rounded-xl border border-blue-100 bg-white pl-10 pr-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-blue-100 bg-white pl-10 pr-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full lean-blue-gradient text-white font-bold py-3 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? "Verifying..." : "Sign In to Super Admin"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600">
            <span className="font-bold text-blue-800 block">Seeded Admin Credentials</span>
            admin@ayuedu.com / Admin@123
          </div>
          <button
            type="button"
            onClick={() => {
              setEmail("admin@ayuedu.com");
              setPassword("Admin@123");
            }}
            className="rounded-xl bg-white border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
          >
            Auto-fill
          </button>
        </div>
      </div>
    </div>
  );
}
