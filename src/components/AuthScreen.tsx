"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import type { AppSettings, SafeUser } from "@/types";

export function AuthScreen({
  settings,
  blockedReason,
  onSuccess,
}: {
  settings: AppSettings;
  blockedReason?: string | null;
  onSuccess: (user: SafeUser) => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [board, setBoard] = useState("CBSE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(blockedReason || null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email, password, portal: "student" }
          : { fullName, email, phone, password, board };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onSuccess(data.user);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden mesh-bg flex items-center justify-center p-4">
      {/* Liquid flow background blobs */}
      <div className="pointer-events-none fixed -top-32 -left-24 h-96 w-96 rounded-full bg-sky-300/40 blur-3xl animate-liquid-1" />
      <div className="pointer-events-none fixed -bottom-32 -right-24 h-96 w-96 rounded-full bg-blue-500/25 blur-3xl animate-liquid-2" />

      <div className="relative z-10 w-full max-w-md space-y-4">
        <div className="glass-card rounded-3xl p-6 sm:p-8 shadow-2xl shadow-blue-900/12">
          {/* Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="h-16 w-16 rounded-2xl lean-blue-gradient p-2 shadow-xl shadow-blue-600/30 mb-3 animate-float-gentle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logoUrl || "/images/ayuedu-logo.svg"}
                alt={settings.appName}
                className="h-full w-full rounded-xl object-cover"
              />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {settings.appName || "AyuEdu"}
            </h1>
            <p className="text-xs font-semibold text-blue-700 mt-1 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              {settings.tagline || "All-in-One Class 10 Board Exam Companion"}
            </p>

            {/* Quick Feature Highlights */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200/80 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                <BookOpen className="h-3 w-3 text-blue-600" />
                2019–2026 PYQs
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200/80 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                <Sparkles className="h-3 w-3 text-sky-500" />
                vAyu AI Tutor
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200/80 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                <ClipboardCheck className="h-3 w-3 text-indigo-600" />
                Board Test Series
              </span>
            </div>
          </div>

          {/* Toggle Pills */}
          <div className="grid grid-cols-2 rounded-2xl bg-blue-100/75 p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                mode === "signup"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-blue-100 bg-white/90 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full rounded-xl border border-blue-100 bg-white/90 pl-9 pr-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Class 10 Board
                    </label>
                    <div className="relative">
                      <GraduationCap className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <select
                        value={board}
                        onChange={(e) => setBoard(e.target.value)}
                        className="w-full rounded-xl border border-blue-100 bg-white/90 pl-9 pr-2 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="CBSE">CBSE</option>
                        <option value="ICSE">ICSE</option>
                        <option value="State Board">State Board</option>
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-blue-100 bg-white/90 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 6 chars)"
                  className="w-full rounded-xl border border-blue-100 bg-white/90 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full lean-blue-gradient text-white font-semibold py-3 rounded-2xl shadow-lg shadow-blue-600/25 hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign In to Dashboard"
                : "Create Student Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 pt-4 border-t border-blue-100/80 text-center text-[11px] text-slate-500">
            Smart Class 10 Board Exam Preparation Platform
          </p>
        </div>
      </div>
    </div>
  );
}
