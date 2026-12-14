"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { AppSettings } from "@/types";

export function SplashIntro({
  settings,
  onDone,
}: {
  settings: AppSettings;
  onDone: () => void;
}) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1350);
    const doneTimer = setTimeout(() => onDone(), 1750);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      onClick={() => onDone()}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-sky-950 text-white transition-opacity duration-400 cursor-pointer ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Multi-layered liquid flow orbs */}
      <div className="pointer-events-none absolute -top-28 -left-28 h-96 w-96 rounded-full bg-sky-400/25 blur-3xl animate-liquid-1" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 h-[26rem] w-[26rem] rounded-full bg-blue-500/25 blur-3xl animate-liquid-2" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-72 w-72 rounded-full border border-sky-400/15" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full border border-blue-400/10" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-white/15 to-white/5 p-3 backdrop-blur-xl border border-white/25 animate-splash-pulse">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={settings.logoUrl || "/images/ayuedu-logo.svg"}
            alt={settings.appName}
            className="h-full w-full rounded-2xl object-cover"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 px-3.5 py-1 text-xs font-semibold text-sky-200 border border-sky-300/25 mb-3 shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-sky-300" />
          Class 10 Board Prep
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-sky-100 to-blue-200 bg-clip-text text-transparent">
          {settings.appName || "AyuEdu"}
        </h1>
        <p className="mt-2 text-sm text-sky-100/80 max-w-xs">
          {settings.tagline || "PYQs, AI Vision Tutor & Board Test Series"}
        </p>

        <div className="mt-7 flex items-center gap-2 text-[11px] font-semibold text-sky-200/80">
          {["PYQs", "vAyu AI", "Test Series", "Doubts"].map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/10 px-2.5 py-1 border border-white/10"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-6 h-1 w-32 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-full origin-left animate-pulse rounded-full bg-gradient-to-r from-sky-400 to-blue-400" />
        </div>
      </div>
    </div>
  );
}
