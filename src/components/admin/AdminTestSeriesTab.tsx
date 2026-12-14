"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  FileText,
  Plus,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  DynamicFormField,
  Question,
  TestSeriesPaper,
  TestSeriesRegistration,
} from "@/types";

export function AdminTestSeriesTab({
  registrations,
  formFields,
  papers,
  onRefresh,
}: {
  registrations: TestSeriesRegistration[];
  formFields: DynamicFormField[];
  papers: TestSeriesPaper[];
  onRefresh: () => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<"queue" | "form" | "papers">("queue");
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  // Dynamic Form Builder State
  const [fields, setFields] = useState<DynamicFormField[]>(formFields);
  const [savingFields, setSavingFields] = useState(false);

  // Paper Editor State
  const [selectedPaperNum, setSelectedPaperNum] = useState<1 | 2>(1);
  const activePaper = papers.find((p) => p.paperNumber === selectedPaperNum) || papers[0];
  const [paperTitle, setPaperTitle] = useState(activePaper?.title || "");
  const [paperSubtitle, setPaperSubtitle] = useState(activePaper?.subtitle || "");
  const [paperDuration, setPaperDuration] = useState(activePaper?.durationMinutes || 60);
  const [paperInstructions, setPaperInstructions] = useState(activePaper?.instructions || "");
  const [paperQuestions, setPaperQuestions] = useState<Question[]>(activePaper?.questions || []);
  const [newQText, setNewQText] = useState("");
  const [newQType, setNewQType] = useState<"MCQ" | "Subjective">("MCQ");
  const [newQMarks, setNewQMarks] = useState(1);
  const [newQOptA, setNewQOptA] = useState("");
  const [newQOptB, setNewQOptB] = useState("");
  const [newQOptC, setNewQOptC] = useState("");
  const [newQOptD, setNewQOptD] = useState("");
  const [newQAns, setNewQAns] = useState("A");
  const [newQExplain, setNewQExplain] = useState("");

  function selectPaper(num: 1 | 2) {
    setSelectedPaperNum(num);
    const p = papers.find((item) => item.paperNumber === num);
    if (p) {
      setPaperTitle(p.title);
      setPaperSubtitle(p.subtitle);
      setPaperDuration(p.durationMinutes);
      setPaperInstructions(p.instructions);
      setPaperQuestions(p.questions);
    }
  }

  async function reviewRegistration(id: string, decision: "approved" | "rejected") {
    let rejectionReason = "";
    if (decision === "rejected") {
      const reason = window.prompt("Enter rejection reason for student:", "Invalid UTR / Payment not received");
      if (reason === null) return;
      rejectionReason = reason;
    }
    await fetch("/api/admin/test-series", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "review_registration",
        registrationId: id,
        decision,
        rejectionReason,
      }),
    });
    await onRefresh();
  }

  function addFormField() {
    const idx = fields.length + 1;
    setFields((prev) => [
      ...prev,
      {
        id: `ff-${Date.now()}`,
        label: `Custom Field ${idx}`,
        name: `custom_field_${idx}`,
        type: "text",
        placeholder: "Enter value",
        required: true,
        orderIndex: idx,
      },
    ]);
  }

  function moveField(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= fields.length) return;
    const copy = [...fields];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setFields(copy);
  }

  async function saveFormFields() {
    setSavingFields(true);
    try {
      await fetch("/api/admin/test-series", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "form_fields", fields }),
      });
      await onRefresh();
    } finally {
      setSavingFields(false);
    }
  }

  function addPaperQuestion() {
    if (!newQText.trim()) return;
    const q: Question = {
      id: `ts${selectedPaperNum}-${Date.now().toString(36)}`,
      subjectId: "sub-math",
      chapterId: "ch-math-1",
      year: 2025,
      marks: newQMarks,
      type: newQType,
      difficulty: "Medium",
      source: "test_series",
      paperNumber: selectedPaperNum,
      questionText: newQText.trim(),
      optionA: newQType === "MCQ" ? newQOptA : undefined,
      optionB: newQType === "MCQ" ? newQOptB : undefined,
      optionC: newQType === "MCQ" ? newQOptC : undefined,
      optionD: newQType === "MCQ" ? newQOptD : undefined,
      correctAnswer: newQAns,
      explanation: newQExplain,
      createdAt: new Date().toISOString(),
    };
    setPaperQuestions((prev) => [...prev, q]);
    setNewQText("");
    setNewQOptA("");
    setNewQOptB("");
    setNewQOptC("");
    setNewQOptD("");
    setNewQExplain("");
  }

  async function savePaperChanges() {
    if (!activePaper) return;
    await fetch("/api/admin/test-series", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "save_paper",
        paper: {
          id: activePaper.id,
          paperNumber: selectedPaperNum,
          title: paperTitle,
          subtitle: paperSubtitle,
          durationMinutes: paperDuration,
          instructions: paperInstructions,
          questions: paperQuestions,
        },
      }),
    });
    await onRefresh();
    alert(`Paper ${selectedPaperNum} saved!`);
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "queue", label: `Payment Approval Queue (${registrations.length})` },
            { id: "form", label: "Dynamic Form Builder" },
            { id: "papers", label: "Probable Papers (2)" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-2xl px-4 py-2 text-xs font-bold cursor-pointer ${
              subTab === t.id
                ? "lean-blue-gradient text-white shadow-md"
                : "bg-white border border-blue-100 text-slate-700 hover:bg-blue-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Payment Approval Queue */}
      {subTab === "queue" && (
        <div className="space-y-3">
          {registrations.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
              No Test Series registrations submitted yet.
            </div>
          ) : (
            registrations.map((reg) => (
              <div key={reg.id} className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {reg.userName} ({reg.userEmail})
                    </div>
                    <div className="text-xs text-slate-500">
                      Phone: {reg.userPhone} • Submitted:{" "}
                      {new Date(reg.submittedAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      reg.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : reg.status === "rejected"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {reg.status.toUpperCase()}
                  </span>
                </div>

                <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 text-xs space-y-1">
                  <div>
                    <strong className="text-blue-900">UTR / Transaction ID:</strong>{" "}
                    <span className="font-mono font-bold">{reg.utrNumber}</span>
                  </div>
                  {Object.entries(reg.formData || {}).map(([k, v]) => (
                    <div key={k}>
                      <strong className="capitalize">{k.replace(/_/g, " ")}:</strong> {v}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {reg.screenshotUrl ? (
                    <button
                      type="button"
                      onClick={() => setPreviewImg(reg.screenshotUrl || null)}
                      className="text-xs font-bold text-blue-700 underline cursor-pointer"
                    >
                      View Payment Screenshot
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">No screenshot attached</span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => reviewRegistration(reg.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve & Unlock
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewRegistration(reg.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Dynamic Form Builder */}
      {subTab === "form" && (
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <ClipboardList className="h-4 w-4 text-blue-600" />
                Registration Form Builder
              </h3>
              <p className="text-xs text-slate-500">
                Customize the fields shown to students before UPI payment.
              </p>
            </div>
            <button
              type="button"
              onClick={addFormField}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Field
            </button>
          </div>

          <div className="space-y-2.5">
            {fields.map((f, idx) => (
              <div
                key={f.id}
                className="rounded-2xl bg-white border border-slate-200 p-3 grid sm:grid-cols-12 gap-2 items-center text-xs"
              >
                <input
                  type="text"
                  value={f.label}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              label: e.target.value,
                              name: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
                            }
                          : item
                      )
                    )
                  }
                  placeholder="Field Label"
                  className="sm:col-span-4 rounded-lg border border-blue-100 px-2.5 py-1.5"
                />
                <select
                  value={f.type}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, type: e.target.value as DynamicFormField["type"] }
                          : item
                      )
                    )
                  }
                  className="sm:col-span-2 rounded-lg border border-blue-100 px-2 py-1.5"
                >
                  <option value="text">Text</option>
                  <option value="tel">Phone</option>
                  <option value="email">Email</option>
                  <option value="number">Number</option>
                  <option value="select">Dropdown</option>
                  <option value="textarea">Textarea</option>
                </select>
                <input
                  type="text"
                  value={f.type === "select" ? (f.options || []).join(", ") : f.placeholder || ""}
                  onChange={(e) =>
                    setFields((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? f.type === "select"
                            ? {
                                ...item,
                                options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                              }
                            : { ...item, placeholder: e.target.value }
                          : item
                      )
                    )
                  }
                  placeholder={f.type === "select" ? "Comma-separated options" : "Placeholder"}
                  className="sm:col-span-3 rounded-lg border border-blue-100 px-2.5 py-1.5"
                />
                <label className="sm:col-span-1 flex items-center gap-1 font-semibold">
                  <input
                    type="checkbox"
                    checked={f.required}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, required: e.target.checked } : item
                        )
                      )
                    }
                  />
                  Req
                </label>
                <div className="sm:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => moveField(idx, -1)}
                    className="p-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(idx, 1)}
                    className="p-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={savingFields}
            onClick={saveFormFields}
            className="lean-blue-gradient text-white font-bold px-5 py-2.5 rounded-2xl text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {savingFields ? "Saving..." : "Save Registration Form"}
          </button>
        </div>
      )}

      {/* 3. Probable Papers Manager */}
      {subTab === "papers" && (
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex gap-2">
              {([1, 2] as const).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => selectPaper(num)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    selectedPaperNum === num
                      ? "bg-blue-600 text-white"
                      : "bg-white border border-blue-100 text-slate-700"
                  }`}
                >
                  Paper {num}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={savePaperChanges}
              className="lean-blue-gradient text-white font-bold px-4 py-2 rounded-xl text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Save Paper {selectedPaperNum}
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
            <input
              type="text"
              value={paperTitle}
              onChange={(e) => setPaperTitle(e.target.value)}
              placeholder="Paper Title"
              className="sm:col-span-2 rounded-xl border border-blue-100 bg-white px-3 py-2 font-semibold"
            />
            <input
              type="number"
              value={paperDuration}
              onChange={(e) => setPaperDuration(Number(e.target.value))}
              placeholder="Duration (mins)"
              className="rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
          </div>
          <input
            type="text"
            value={paperSubtitle}
            onChange={(e) => setPaperSubtitle(e.target.value)}
            placeholder="Subtitle"
            className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={paperInstructions}
            onChange={(e) => setPaperInstructions(e.target.value)}
            placeholder="Instructions for students..."
            className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
          />

          {/* Add Question to Paper */}
          <div className="rounded-2xl bg-sky-50/80 border border-sky-200 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-blue-900 flex items-center gap-1.5">
              <FileText className="h-4 w-4" />
              Add Question to Paper {selectedPaperNum} (or use Bulk CSV/Excel Uploader)
            </div>
            <div className="flex gap-2">
              <select
                value={newQType}
                onChange={(e) => setNewQType(e.target.value as "MCQ" | "Subjective")}
                className="rounded-xl border border-blue-100 bg-white px-2.5 py-1.5"
              >
                <option value="MCQ">MCQ</option>
                <option value="Subjective">Subjective</option>
              </select>
              <input
                type="number"
                value={newQMarks}
                onChange={(e) => setNewQMarks(Number(e.target.value))}
                placeholder="Marks"
                className="w-24 rounded-xl border border-blue-100 bg-white px-2.5 py-1.5"
              />
            </div>
            <input
              type="text"
              value={newQText}
              onChange={(e) => setNewQText(e.target.value)}
              placeholder="Question text..."
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2"
            />
            {newQType === "MCQ" && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  value={newQOptA}
                  onChange={(e) => setNewQOptA(e.target.value)}
                  placeholder="Option A"
                  className="rounded-lg border border-blue-100 bg-white px-2 py-1.5"
                />
                <input
                  value={newQOptB}
                  onChange={(e) => setNewQOptB(e.target.value)}
                  placeholder="Option B"
                  className="rounded-lg border border-blue-100 bg-white px-2 py-1.5"
                />
                <input
                  value={newQOptC}
                  onChange={(e) => setNewQOptC(e.target.value)}
                  placeholder="Option C"
                  className="rounded-lg border border-blue-100 bg-white px-2 py-1.5"
                />
                <input
                  value={newQOptD}
                  onChange={(e) => setNewQOptD(e.target.value)}
                  placeholder="Option D"
                  className="rounded-lg border border-blue-100 bg-white px-2 py-1.5"
                />
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                value={newQAns}
                onChange={(e) => setNewQAns(e.target.value)}
                placeholder="Correct / Model Answer"
                className="rounded-lg border border-blue-100 bg-white px-2.5 py-1.5"
              />
              <input
                value={newQExplain}
                onChange={(e) => setNewQExplain(e.target.value)}
                placeholder="Answer Key Explanation"
                className="rounded-lg border border-blue-100 bg-white px-2.5 py-1.5"
              />
            </div>
            <button
              type="button"
              onClick={addPaperQuestion}
              className="rounded-xl bg-blue-600 text-white font-bold px-4 py-2 cursor-pointer"
            >
              + Add to Paper {selectedPaperNum} (then click Save Paper)
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {paperQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl bg-white border border-slate-200 p-3 flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-blue-700 mr-1.5">
                    Q{idx + 1} ({q.type}, {q.marks}m):
                  </span>
                  <span className="text-slate-800">{q.questionText}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPaperQuestions((prev) => prev.filter((item) => item.id !== q.id))
                  }
                  className="text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImg}
            alt="Payment proof"
            className="max-h-[85vh] max-w-full rounded-2xl bg-white p-2"
          />
        </div>
      )}
    </div>
  );
}
