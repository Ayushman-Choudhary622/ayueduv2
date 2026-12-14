"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCheck2,
  Lock,
  Play,
  QrCode,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  DynamicFormField,
  TestSeriesAttempt,
  TestSeriesPaper,
  TestSeriesRegistration,
} from "@/types";
import { compressImageToUnder200KB, formatBytesKB } from "@/lib/imageCompression";
import { InlineRichText, MarkdownLite } from "@/components/MarkdownLite";

interface TestSeriesPayload {
  status: "not_applied" | "pending" | "approved" | "rejected";
  isUnlocked: boolean;
  registration: TestSeriesRegistration | null;
  formFields: DynamicFormField[];
  papers: TestSeriesPaper[];
  attempts: TestSeriesAttempt[];
  settings: {
    title: string;
    description: string;
    bannerUrl: string;
    originalPrice: number;
    offerPrice: number;
    upiId: string;
    upiQrUrl: string;
  };
}

export function TestSeriesTab({
  activePaperId,
  onOpenPaper,
  onClosePaper,
  onStatusRefresh,
}: {
  activePaperId: string | null;
  onOpenPaper: (paperId: string, title: string) => void;
  onClosePaper: () => void;
  onStatusRefresh?: () => void;
}) {
  const [data, setData] = useState<TestSeriesPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Registration & payment form state
  const [step, setStep] = useState<"offer" | "form" | "payment">("offer");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState<string>("");
  const [screenshotNote, setScreenshotNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Timed test runner state
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(3600);
  const [submittedAttempt, setSubmittedAttempt] = useState<TestSeriesAttempt | null>(null);
  const [submittingPaper, setSubmittingPaper] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/test-series");
      if (res.ok) {
        const json = (await res.json()) as TestSeriesPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const activePaper =
    data?.papers.find((p) => p.id === activePaperId) || null;

  useEffect(() => {
    if (!activePaper || submittedAttempt) return;
    setSecondsLeft(activePaper.durationMinutes * 60);
  }, [activePaper?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activePaper || submittedAttempt) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activePaper, submittedAttempt]);

  async function handleScreenshotUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file);
    setScreenshotUrl(compressed.dataUrl);
    setScreenshotNote(
      `Compressed ${formatBytesKB(compressed.originalBytes)} → ${formatBytesKB(compressed.compressedBytes)}`
    );
    e.target.value = "";
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/test-series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formData: formValues,
          utrNumber,
          screenshotUrl: screenshotUrl || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit registration.");
        return;
      }
      await loadData();
      onStatusRefresh?.();
    } catch {
      setError("Network error while submitting payment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitTestPaper() {
    if (!activePaper) return;
    setSubmittingPaper(true);
    try {
      const res = await fetch("/api/test-series", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperId: activePaper.id,
          answers,
        }),
      });
      const json = await res.json();
      if (res.ok && json.attempt) {
        setSubmittedAttempt(json.attempt);
        await loadData();
      }
    } finally {
      setSubmittingPaper(false);
    }
  }

  function downloadAnswerKey(paper: TestSeriesPaper) {
    const lines = [
      `AYUEDU — OFFICIAL ANSWER KEY & MARKING SCHEME`,
      `Paper ${paper.paperNumber}: ${paper.title}`,
      `Duration: ${paper.durationMinutes} mins | Total Marks: ${paper.totalMarks}`,
      `====================================================================`,
      "",
      ...paper.questions.map((q, i) => [
        `Q${i + 1} [${q.type} | ${q.marks} Marks]: ${q.questionText}`,
        q.type === "MCQ"
          ? `Options: A) ${q.optionA || ""} | B) ${q.optionB || ""} | C) ${q.optionC || ""} | D) ${q.optionD || ""}`
          : "",
        `Correct / Model Answer: ${q.correctAnswer}`,
        `Explanation / Marking Scheme: ${q.explanation}`,
        `--------------------------------------------------------------------`,
      ].filter(Boolean).join("\n")),
    ].join("\n");

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AyuEdu-Paper-${paper.paperNumber}-AnswerKey.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !data) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
        Loading Test Series...
      </div>
    );
  }

  // Interactive Timed Paper View (Unlocked)
  if (activePaper) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const latestAttempt =
      submittedAttempt ||
      data.attempts.find((a) => a.paperId === activePaper.id) ||
      null;

    return (
      <div className="space-y-4 pb-8">
        {/* Sticky Timer Header */}
        <div className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-slate-900">
              Paper {activePaper.paperNumber} ({activePaper.totalMarks} Marks)
            </div>
            <div className="text-[11px] text-slate-500">
              {activePaper.questions.length} Board-Level Questions
            </div>
          </div>

          {!latestAttempt ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 border border-blue-200">
              <Clock className="h-3.5 w-3.5" />
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => downloadAnswerKey(activePaper)}
              className="inline-flex items-center gap-1.5 rounded-xl lean-blue-gradient px-3 py-1.5 text-xs font-bold text-white shadow-sm cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Answer Key
            </button>
          )}
        </div>

        {/* Scorecard if submitted */}
        {latestAttempt && (
          <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-4 text-white shadow-lg space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base">
                <FileCheck2 className="h-5 w-5" />
                Submitted! Score: {latestAttempt.score} / {latestAttempt.totalMarks}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmittedAttempt(null);
                  setAnswers({});
                  setSecondsLeft(activePaper.durationMinutes * 60);
                }}
                className="rounded-xl bg-white/20 px-2.5 py-1 text-[11px] font-bold hover:bg-white/30 cursor-pointer"
              >
                Re-attempt
              </button>
            </div>
            <p className="text-xs text-emerald-50">
              Official Answer Key & CBSE Marking Schemes are unlocked below for every question.
            </p>
          </div>
        )}

        {/* Questions */}
        <div className="space-y-3.5">
          {activePaper.questions.map((q, idx) => {
            const chosen = answers[q.id] || "";
            const mcqOpts = [
              { key: "A", text: q.optionA },
              { key: "B", text: q.optionB },
              { key: "C", text: q.optionC },
              { key: "D", text: q.optionD },
            ].filter((o) => Boolean(o.text));

            return (
              <div key={q.id} className="glass-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="rounded-full bg-blue-600 text-white px-2.5 py-0.5">
                    Q{idx + 1}
                  </span>
                  <span className="text-slate-500">
                    {q.type} • {q.marks} {q.marks === 1 ? "Mark" : "Marks"}
                  </span>
                </div>

                <MarkdownLite
                  text={q.questionText}
                  className="space-y-1.5 text-sm font-medium text-slate-900 leading-relaxed"
                />

                {q.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={q.imageUrl}
                    alt="Test question figure"
                    className="max-h-48 rounded-xl border border-blue-100 object-contain"
                  />
                )}

                {q.type === "MCQ" ? (
                  <div className="space-y-2">
                    {mcqOpts.map((opt) => {
                      const picked = chosen === opt.key;
                      const isCorrect = opt.key.toUpperCase() === q.correctAnswer.toUpperCase();
                      let cls = "bg-white border-blue-100 text-slate-800";
                      if (latestAttempt) {
                        if (isCorrect) cls = "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold";
                        else if (picked) cls = "bg-rose-50 border-rose-400 text-rose-900";
                      } else if (picked) {
                        cls = "bg-blue-50 border-blue-500 text-blue-900 font-semibold";
                      }

                      return (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={Boolean(latestAttempt)}
                          onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt.key }))}
                          className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer flex items-center gap-2 ${cls}`}
                        >
                          <span className="h-5 w-5 rounded-md bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                            {opt.key}
                          </span>
                          <span className="min-w-0 flex-1">
                            <InlineRichText text={opt.text || ""} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {!latestAttempt ? (
                      <textarea
                        rows={3}
                        value={chosen}
                        onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                        placeholder="Write your rough key points / final answer here..."
                        className="w-full rounded-2xl border border-blue-100 bg-white/90 p-3 text-xs outline-none focus:border-blue-400"
                      />
                    ) : (
                      <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                        <span className="font-bold">Your Notes: </span>
                        {chosen || "Not entered"}
                      </div>
                    )}
                  </div>
                )}

                {latestAttempt && (
                  <div className="rounded-2xl bg-sky-50/90 border border-sky-200 p-3 text-xs space-y-1.5">
                    <div className="font-bold text-blue-900">Answer Key</div>
                    <MarkdownLite
                      text={q.correctAnswer}
                      className="space-y-1 text-xs font-medium text-blue-950 leading-relaxed"
                    />
                    {q.explanation && <MarkdownLite text={q.explanation} />}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!latestAttempt ? (
          <button
            type="button"
            disabled={submittingPaper}
            onClick={handleSubmitTestPaper}
            className="w-full lean-blue-gradient text-white font-bold py-3.5 rounded-2xl shadow-lg cursor-pointer"
          >
            {submittingPaper ? "Evaluating..." : "Submit Paper & View Answer Key"}
          </button>
        ) : (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => downloadAnswerKey(activePaper)}
              className="flex-1 rounded-2xl lean-blue-gradient text-white font-bold py-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download Answer Key
            </button>
            <button
              type="button"
              onClick={onClosePaper}
              className="flex-1 rounded-2xl bg-white border border-blue-200 text-blue-700 font-bold py-3 text-xs cursor-pointer"
            >
              Back to Papers
            </button>
          </div>
        )}
      </div>
    );
  }

  // Unlocked Test Series Dashboard
  if (data.isUnlocked) {
    return (
      <div className="space-y-4 pb-6">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-sky-700 p-5 text-white shadow-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Premium Access Unlocked
          </div>
          <h2 className="text-lg font-extrabold">{data.settings.title}</h2>
          <p className="text-xs text-emerald-50 mt-1">
            Attempt both full-length probable board papers in timed mode and inspect official marking keys.
          </p>
        </div>

        <div className="space-y-3">
          {data.papers.map((paper) => {
            const past = data.attempts.find((a) => a.paperId === paper.id);
            return (
              <div key={paper.id} className="glass-card rounded-3xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
                      Paper {paper.paperNumber}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 mt-1.5">
                      {paper.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{paper.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    {paper.durationMinutes} mins
                  </span>
                  <span>•</span>
                  <span>{paper.totalMarks} Marks</span>
                  <span>•</span>
                  <span>{paper.questions.length} Questions</span>
                </div>

                {past && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 font-semibold flex items-center justify-between">
                    <span>Last Score: {past.score}/{past.totalMarks}</span>
                    <button
                      type="button"
                      onClick={() => downloadAnswerKey(paper)}
                      className="inline-flex items-center gap-1 text-emerald-700 underline cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Key
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSubmittedAttempt(null);
                    setAnswers({});
                    onOpenPaper(paper.id, `Paper ${paper.paperNumber}`);
                  }}
                  className="w-full lean-blue-gradient text-white font-bold py-3 rounded-2xl text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-white" />
                  {past ? "Open Paper / View Answer Key" : "Start Timed Test"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Pending Verification State
  if (data.status === "pending" && data.registration) {
    return (
      <div className="space-y-4 pb-6">
        <div className="glass-card rounded-3xl p-6 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-600">
            <Clock className="h-8 w-8" />
          </div>
          <div>
            <span className="rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-xs font-bold">
              Verification Pending
            </span>
            <h2 className="text-lg font-extrabold text-slate-900 mt-3">
              Payment Under Review
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              We received your UTR <strong className="text-slate-900">{data.registration.utrNumber}</strong>.
              Once the Admin verifies your ₹{data.settings.offerPrice} UPI payment, both Board Probable Papers will unlock automatically!
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="rounded-2xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
          >
            Refresh Verification Status
          </button>
        </div>
      </div>
    );
  }

  // Offer + Dynamic Registration + Manual UPI Flow
  return (
    <div className="space-y-4 pb-6">
      {/* Banner */}
      <div className="glass-card rounded-3xl overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={data.settings.bannerUrl || "/images/test-series-banner.svg"}
          alt={data.settings.title}
          className="w-full h-40 object-cover"
        />
        <div className="p-4 sm:p-5 space-y-3">
          {data.status === "rejected" && data.registration?.rejectionReason && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <strong>Previous submission rejected:</strong> {data.registration.rejectionReason}.
                Please re-submit with a valid UTR.
              </div>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
                <Sparkles className="h-3 w-3" />
                2 Probable Papers Included
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">
                {data.settings.title}
              </h2>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs text-slate-400 line-through font-semibold">
                ₹{data.settings.originalPrice}
              </div>
              <div className="text-2xl font-extrabold text-blue-700">
                ₹{data.settings.offerPrice}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {data.settings.description}
          </p>

          {/* Locked Papers Preview */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {data.papers.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5 text-xs flex items-center gap-2 text-slate-600"
              >
                <Lock className="h-4 w-4 text-blue-600 shrink-0" />
                <div className="truncate font-semibold">Paper {p.paperNumber}</div>
              </div>
            ))}
          </div>

          {step === "offer" && (
            <button
              type="button"
              onClick={() => setStep("form")}
              className="w-full lean-blue-gradient text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-blue-600/25 cursor-pointer"
            >
              Unlock Now for ₹{data.settings.offerPrice}{" "}
              <span className="line-through opacity-75 ml-1">₹{data.settings.originalPrice}</span>
            </button>
          )}
        </div>
      </div>

      {/* Step 1: Dynamic Registration Form */}
      {step === "form" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep("payment");
          }}
          className="glass-card rounded-3xl p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Step 1: Student Registration Details
            </h3>
            <button
              type="button"
              onClick={() => setStep("offer")}
              className="text-xs font-semibold text-blue-600 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {data.formFields.map((field) => (
            <div key={field.id}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {field.label} {field.required && <span className="text-rose-500">*</span>}
              </label>
              {field.type === "select" ? (
                <select
                  required={field.required}
                  value={formValues[field.name] || ""}
                  onChange={(e) =>
                    setFormValues((p) => ({ ...p, [field.name]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                >
                  <option value="">Select an option</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === "textarea" ? (
                <textarea
                  required={field.required}
                  rows={2}
                  placeholder={field.placeholder}
                  value={formValues[field.name] || ""}
                  onChange={(e) =>
                    setFormValues((p) => ({ ...p, [field.name]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              ) : (
                <input
                  type={field.type}
                  required={field.required}
                  placeholder={field.placeholder}
                  value={formValues[field.name] || ""}
                  onChange={(e) =>
                    setFormValues((p) => ({ ...p, [field.name]: e.target.value }))
                  }
                  className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              )}
            </div>
          ))}

          <button
            type="submit"
            className="w-full lean-blue-gradient text-white font-bold py-3 rounded-2xl shadow-md cursor-pointer"
          >
            Proceed to UPI Payment (₹{data.settings.offerPrice})
          </button>
        </form>
      )}

      {/* Step 2: UPI QR + UTR Submission */}
      {step === "payment" && (
        <form onSubmit={handleSubmitPayment} className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <QrCode className="h-4 w-4 text-blue-600" />
              Step 2: Scan & Pay ₹{data.settings.offerPrice}
            </h3>
            <button
              type="button"
              onClick={() => setStep("form")}
              className="text-xs font-semibold text-blue-600 cursor-pointer"
            >
              Edit Form
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-blue-100 p-4 flex flex-col items-center text-center space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.settings.upiQrUrl || "/images/upi-qr-demo.svg"}
              alt="UPI QR Code"
              className="h-44 w-44 rounded-2xl object-contain border border-slate-100"
            />
            <div className="flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-1.5 border border-blue-200">
              <span className="font-mono text-xs font-bold text-blue-900">
                {data.settings.upiId}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(data.settings.upiId);
                  setCopiedUpi(true);
                  setTimeout(() => setCopiedUpi(false), 1800);
                }}
                className="text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                {copiedUpi ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Pay via GPay, PhonePe, Paytm or BHIM and enter your 12-digit UTR below.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              UPI Transaction ID / UTR Number *
            </label>
            <input
              type="text"
              required
              minLength={6}
              value={utrNumber}
              onChange={(e) => setUtrNumber(e.target.value)}
              placeholder="e.g., 432198765432"
              className="w-full rounded-xl border border-blue-100 bg-white px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Payment Screenshot (Optional, auto-compressed &lt;200KB)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-blue-300 bg-sky-50/60 py-3 px-4 text-xs font-semibold text-blue-700 cursor-pointer hover:bg-sky-50">
              <Upload className="h-4 w-4" />
              {screenshotUrl ? "Change Payment Screenshot" : "Upload Payment Screenshot"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleScreenshotUpload}
              />
            </label>
            {screenshotNote && (
              <p className="mt-1 text-[11px] text-emerald-700 font-medium">{screenshotNote}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full lean-blue-gradient text-white font-bold py-3.5 rounded-2xl shadow-lg cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Submitting Payment..." : "Submit for Verification"}
          </button>
        </form>
      )}
    </div>
  );
}
