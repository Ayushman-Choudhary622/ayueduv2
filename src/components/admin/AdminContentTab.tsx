"use client";

import { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import Papa from "papaparse";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  ImagePlus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { Chapter, DifficultyLevel, Question, QuestionType, Subject } from "@/types";
import { compressImageToUnder200KB } from "@/lib/imageCompression";
import { InlineRichText } from "@/components/MarkdownLite";

const SAMPLE_ROWS = [
  {
    subject: "Mathematics",
    chapter: "Real Numbers & Polynomials",
    year: 2024,
    type: "MCQ",
    difficulty: "Medium",
    marks: 1,
    question_text: "If two positive integers a and b are written as a = x^3 y^2 and b = x y^3 (x, y prime), then HCF(a, b) is:",
    image_url: "",
    option_a: "xy",
    option_b: "xy^2",
    option_c: "x^3 y^3",
    option_d: "x^2 y^2",
    correct_answer: "B",
    explanation: "HCF is the product of smallest powers of each common prime factor: x^1 * y^2 = xy^2.",
  },
  {
    subject: "Science",
    chapter: "Chemical Reactions & Equations",
    year: 2023,
    type: "Subjective",
    difficulty: "Easy",
    marks: 2,
    question_text: "Why should a magnesium ribbon be cleaned before burning in air?",
    image_url: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_answer: "To remove the protective layer of basic magnesium carbonate / magnesium oxide formed on its surface.",
    explanation: "Magnesium reacts slowly with moist air forming an oxide/carbonate coating that prevents smooth burning.",
  },
];

export function AdminContentTab({
  subjects,
  chapters,
  questions,
  questionCountsBySubject,
  questionCountsByChapter,
  onRefresh,
}: {
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  questionCountsBySubject?: Record<string, number>;
  questionCountsByChapter?: Record<string, number>;
  onRefresh: () => Promise<void>;
}) {
  // Bulk Import State
  const [targetSource, setTargetSource] = useState<"pyq" | "custom" | "test_series">("pyq");
  const [paperNumber, setPaperNumber] = useState<1 | 2>(1);
  const [parsedRows, setParsedRows] = useState<Array<Record<string, unknown>>>([]);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // Quick Subject / Chapter Add
  const [newSubName, setNewSubName] = useState("");
  const [newChName, setNewChName] = useState("");
  const [newChSubId, setNewChSubId] = useState(subjects[0]?.id || "");

  // Manual Question Add/Edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [qSubId, setQSubId] = useState(subjects[0]?.id || "");
  const [qChId, setQChId] = useState(chapters[0]?.id || "");
  const [qYear, setQYear] = useState(2026);
  const [qMarks, setQMarks] = useState(1);
  const [qType, setQType] = useState<QuestionType>("MCQ");
  const [qDiff, setQDiff] = useState<DifficultyLevel>("Medium");
  const [qSource, setQSource] = useState<"pyq" | "custom">("pyq");
  const [qText, setQText] = useState("");
  const [qImg, setQImg] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [qAnswer, setQAnswer] = useState("A");
  const [qExplain, setQExplain] = useState("");
  const [savingQ, setSavingQ] = useState(false);
  const [filterSub, setFilterSub] = useState("ALL");
  const [filterCh, setFilterCh] = useState("ALL");
  const [filterType, setFilterType] = useState<"ALL" | "MCQ" | "Subjective">("ALL");
  const [qSearch, setQSearch] = useState("");
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [selectedChIds, setSelectedChIds] = useState<string[]>([]);
  const [chManagerSubFilter, setChManagerSubFilter] = useState("ALL");

  // Server-paginated question bank state
  const [pagedQuestions, setPagedQuestions] = useState<Question[]>(questions);
  const [totalFiltered, setTotalFiltered] = useState<number>(questions.length);
  const [allFilteredIds, setAllFilteredIds] = useState<string[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [syncingBuiltin, setSyncingBuiltin] = useState<boolean>(false);

  const fetchPagedQuestions = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({
        subjectId: filterSub,
        chapterId: filterCh,
        type: filterType,
        search: qSearch.trim(),
        page: String(page),
        limit: "50",
      });
      const res = await fetch(`/api/admin/questions?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPagedQuestions(json.questions || []);
        setTotalFiltered(Number(json.total || 0));
        setTotalPages(Number(json.totalPages || 1));
        setAllFilteredIds(Array.isArray(json.filteredIds) ? json.filteredIds : []);
      }
    } finally {
      setLoadingList(false);
    }
  }, [filterSub, filterCh, filterType, qSearch, page]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchPagedQuestions();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchPagedQuestions, questions]);

  function downloadSampleCsv() {
    const csv = Papa.unparse(SAMPLE_ROWS);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ayuedu_sample_questions.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadSampleExcel() {
    const ws = XLSX.utils.json_to_sheet(SAMPLE_ROWS);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Questions");
    XLSX.writeFile(wb, "ayuedu_sample_questions.xlsx");
  }

  async function handleFileParse(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    const ext = file.name.split(".").pop()?.toLowerCase();

    if (ext === "csv") {
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => {
          setParsedRows(res.data || []);
          setImportStatus(`Parsed ${res.data?.length || 0} rows from CSV.`);
        },
      });
    } else {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      setParsedRows(rows);
      setImportStatus(`Parsed ${rows.length} rows from Excel (${wb.SheetNames[0]}).`);
    }
    e.target.value = "";
  }

  async function handleBulkImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);
    try {
      let totalImported = 0;
      const chunkSize = 500;
      for (let i = 0; i < parsedRows.length; i += chunkSize) {
        const chunk = parsedRows.slice(i, i + chunkSize);
        setImportStatus(`Importing batch ${Math.floor(i / chunkSize) + 1} (${Math.min(i + chunkSize, parsedRows.length)}/${parsedRows.length})...`);
        const res = await fetch("/api/admin/questions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "bulk_import",
            targetSource,
            paperNumber,
            rows: chunk,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setImportStatus(json.error || "Import failed.");
          return;
        }
        totalImported += Number(json.importedCount || 0);
      }
      setImportStatus(`Successfully imported ${totalImported} questions!`);
      setParsedRows([]);
      await onRefresh();
    } finally {
      setImporting(false);
    }
  }

  async function handleReplaceBuiltinPyqs() {
    if (
      !window.confirm(
        "Replace ALL existing PYQ subjects, chapters, and PYQ questions with the built-in 8,538-question bank? (Test Series papers, student accounts, and doubts are preserved.)"
      )
    ) {
      return;
    }
    setSyncingBuiltin(true);
    try {
      const res = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "replace_all_pyqs_from_seed" }),
      });
      const json = await res.json();
      if (res.ok) {
        setImportStatus(
          `Replaced PYQ bank cleanly: ${json.subjects} subjects, ${json.chapters} chapters, ${json.pyqs} PYQs.`
        );
        setFilterSub("ALL");
        setFilterCh("ALL");
        setPage(1);
        await onRefresh();
      } else {
        setImportStatus(json.error || "Sync failed.");
      }
    } finally {
      setSyncingBuiltin(false);
    }
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubName.trim()) return;
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "subject", name: newSubName.trim() }),
    });
    setNewSubName("");
    await onRefresh();
  }

  async function handleAddChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!newChName.trim() || !newChSubId) return;
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "chapter", subjectId: newChSubId, name: newChName.trim() }),
    });
    setNewChName("");
    await onRefresh();
  }

  async function handleSubjectIconUpload(subId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file, 256);
    await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "subject", id: subId, iconUrl: compressed.dataUrl }),
    });
    await onRefresh();
    e.target.value = "";
  }

  async function handleQuestionImgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToUnder200KB(file);
    setQImg(compressed.dataUrl);
    e.target.value = "";
  }

  function startEditQuestion(q: Question) {
    setEditingId(q.id);
    setQSubId(q.subjectId);
    setQChId(q.chapterId);
    setQYear(q.year);
    setQMarks(q.marks);
    setQType(q.type);
    setQDiff(q.difficulty);
    setQSource(q.source === "custom" ? "custom" : "pyq");
    setQText(q.questionText);
    setQImg(q.imageUrl || "");
    setOptA(q.optionA || "");
    setOptB(q.optionB || "");
    setOptC(q.optionC || "");
    setOptD(q.optionD || "");
    setQAnswer(q.correctAnswer);
    setQExplain(q.explanation);
  }

  function resetQuestionForm() {
    setEditingId(null);
    setQText("");
    setQImg("");
    setOptA("");
    setOptB("");
    setOptC("");
    setOptD("");
    setQAnswer("A");
    setQExplain("");
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSavingQ(true);
    try {
      const payload = {
        id: editingId || undefined,
        subjectId: qSubId,
        chapterId: qChId,
        year: qYear,
        marks: qMarks,
        type: qType,
        difficulty: qDiff,
        source: qSource,
        questionText: qText,
        imageUrl: qImg,
        optionA: qType === "MCQ" ? optA : undefined,
        optionB: qType === "MCQ" ? optB : undefined,
        optionC: qType === "MCQ" ? optC : undefined,
        optionD: qType === "MCQ" ? optD : undefined,
        correctAnswer: qAnswer,
        explanation: qExplain,
      };
      const res = await fetch("/api/admin/questions", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        resetQuestionForm();
        await onRefresh();
      }
    } finally {
      setSavingQ(false);
    }
  }

  async function handleDelete(kind: "question" | "subject" | "chapter", id: string) {
    await fetch(`/api/admin/questions?kind=${kind}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await onRefresh();
  }

  const subChapters = chapters.filter((c) => c.subjectId === qSubId);
  const filterChapters = chapters.filter((c) =>
    filterSub === "ALL" ? true : c.subjectId === filterSub
  );
  const visibleChaptersInManager = chapters.filter((c) =>
    chManagerSubFilter === "ALL" ? true : c.subjectId === chManagerSubFilter
  );

  const visibleQuestions = pagedQuestions;

  async function handleBulkDeleteQuestions() {
    if (selectedQIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedQIds.length} selected questions?`)) return;
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bulk_delete", ids: selectedQIds }),
    });
    setSelectedQIds([]);
    await onRefresh();
  }

  async function handleDeleteFilteredQuestions(scopeLabel: string, subjectId?: string, chapterId?: string) {
    if (!window.confirm(`Permanently delete ALL PYQs in "${scopeLabel}"? This cannot be undone.`)) {
      return;
    }
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "delete_filtered_questions",
        subjectId: subjectId ?? filterSub,
        chapterId: chapterId ?? filterCh,
        type: filterType,
      }),
    });
    setSelectedQIds([]);
    await onRefresh();
  }

  async function handleBulkDeleteSubjects() {
    if (selectedSubIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedSubIds.length} selected subject(s) AND all their chapters & questions?`)) {
      return;
    }
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bulk_delete_subjects", ids: selectedSubIds }),
    });
    setSelectedSubIds([]);
    await onRefresh();
  }

  async function handleBulkDeleteChapters() {
    if (selectedChIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedChIds.length} selected chapter(s) AND all their questions?`)) {
      return;
    }
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "bulk_delete_chapters", ids: selectedChIds }),
    });
    setSelectedChIds([]);
    await onRefresh();
  }

  async function handleRenameSubject(sub: Subject) {
    const next = window.prompt("Rename subject:", sub.name);
    if (!next || !next.trim()) return;
    await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "subject", id: sub.id, name: next.trim() }),
    });
    await onRefresh();
  }

  async function handleDuplicateQuestion(id: string) {
    await fetch("/api/admin/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "duplicate_question", id }),
    });
    await onRefresh();
  }

  async function handleRenameChapter(ch: Chapter) {
    const next = window.prompt("Rename chapter:", ch.name);
    if (!next || !next.trim()) return;
    await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "chapter", id: ch.id, name: next.trim() }),
    });
    await onRefresh();
  }

  async function exportVisibleQuestionsExcel() {
    const allToExport: Question[] = [];
    let p = 1;
    let maxP = 1;
    do {
      const params = new URLSearchParams({
        subjectId: filterSub,
        chapterId: filterCh,
        type: filterType,
        search: qSearch.trim(),
        page: String(p),
        limit: "2000",
      });
      const res = await fetch(`/api/admin/questions?${params.toString()}`);
      if (!res.ok) break;
      const json = await res.json();
      allToExport.push(...(json.questions || []));
      maxP = Number(json.totalPages || 1);
      p += 1;
    } while (p <= maxP);

    const rows = allToExport.map((q) => ({
      subject: subjects.find((s) => s.id === q.subjectId)?.name || "",
      chapter: chapters.find((c) => c.id === q.chapterId)?.name || "",
      year: q.yearLabel || q.year,
      type: q.type,
      difficulty: q.difficulty,
      marks: q.marks,
      question_text: q.questionText,
      image_url: q.imageUrl || "",
      option_a: q.optionA || "",
      option_b: q.optionB || "",
      option_c: q.optionC || "",
      option_d: q.optionD || "",
      correct_answer: q.correctAnswer,
      explanation: q.explanation,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "AyuEdu_Questions");
    XLSX.writeFile(wb, "ayuedu_questions_export.xlsx");
  }

  return (
    <div className="space-y-6">
      {/* 1. Bulk CSV / Excel Uploader */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-blue-600" />
              Bulk Question Uploader (CSV / Excel)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Import PYQs, Custom Practice questions, or Test Series Papers in one click.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={syncingBuiltin}
              onClick={handleReplaceBuiltinPyqs}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingBuiltin ? "animate-spin" : ""}`} />
              {syncingBuiltin ? "Syncing..." : "Sync Built-in 8,538 PYQs"}
            </button>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
            <button
              type="button"
              onClick={downloadSampleExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Sample Excel (.xlsx)
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Import Target</label>
            <select
              value={targetSource}
              onChange={(e) =>
                setTargetSource(e.target.value as "pyq" | "custom" | "test_series")
              }
              className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm outline-none"
            >
              <option value="pyq">PYQs Bank</option>
              <option value="custom">Custom Practice Bank</option>
              <option value="test_series">Test Series Paper</option>
            </select>
          </div>

          {targetSource === "test_series" && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Paper</label>
              <select
                value={paperNumber}
                onChange={(e) => setPaperNumber(Number(e.target.value) as 1 | 2)}
                className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm outline-none"
              >
                <option value={1}>Probable Paper 1</option>
                <option value={2}>Probable Paper 2</option>
              </select>
            </div>
          )}

          <div className={targetSource === "test_series" ? "" : "sm:col-span-2"}>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Choose .csv or .xlsx File
            </label>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-blue-300 bg-sky-50/70 py-2 px-4 text-xs font-bold text-blue-700 cursor-pointer hover:bg-sky-50">
              <Upload className="h-4 w-4" />
              Select CSV / Excel Spreadsheet
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={handleFileParse}
              />
            </label>
          </div>
        </div>

        {importStatus && (
          <div className="rounded-2xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs font-semibold text-blue-900 flex flex-wrap items-center justify-between gap-2">
            <span>{importStatus}</span>
            {parsedRows.length > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={handleBulkImport}
                className="rounded-xl lean-blue-gradient text-white px-4 py-1.5 font-bold shadow-sm cursor-pointer"
              >
                {importing ? "Importing..." : `Import ${parsedRows.length} Questions Now`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. Subjects & Chapters Manager */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <FolderPlus className="h-4 w-4 text-blue-600" />
              Subjects ({subjects.length})
            </h3>
            {selectedSubIds.length > 0 && (
              <button
                type="button"
                onClick={handleBulkDeleteSubjects}
                className="rounded-xl bg-rose-600 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
              >
                Delete Selected ({selectedSubIds.length})
              </button>
            )}
          </div>
          <form onSubmit={handleAddSubject} className="flex gap-2">
            <input
              type="text"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="New Subject Name"
              className="flex-1 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="rounded-xl lean-blue-gradient px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Add
            </button>
          </form>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {subjects.map((sub) => {
              const subQCount =
                questionCountsBySubject?.[sub.id] ??
                questions.filter((q) => q.subjectId === sub.id && q.source !== "test_series").length;
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-xl bg-white border border-slate-100 px-3 py-2 text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedSubIds.includes(sub.id)}
                      onChange={() =>
                        setSelectedSubIds((p) =>
                          p.includes(sub.id) ? p.filter((x) => x !== sub.id) : [...p, sub.id]
                        )
                      }
                    />
                    {sub.iconUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sub.iconUrl} alt={sub.name} className="h-6 w-6 rounded-md object-cover" />
                    )}
                    <span className="font-bold text-slate-800 truncate">{sub.name}</span>
                    <span className="text-[10px] text-slate-400">({subQCount} Qs)</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {subQCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFilteredQuestions(sub.name, sub.id, "ALL")}
                        className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                        title="Delete all questions in this subject"
                      >
                        Clear Qs
                      </button>
                    )}
                    <label className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer">
                      Icon
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSubjectIconUpload(sub.id, e)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRenameSubject(sub)}
                      className="text-slate-400 hover:text-blue-600 cursor-pointer"
                      title="Rename Subject"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete subject "${sub.name}" and all its chapters & questions?`)) {
                          handleDelete("subject", sub.id);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete Subject"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Chapters ({visibleChaptersInManager.length})
            </h3>
            <div className="flex items-center gap-2">
              <select
                value={chManagerSubFilter}
                onChange={(e) => setChManagerSubFilter(e.target.value)}
                className="rounded-xl border border-blue-100 bg-white px-2.5 py-1 text-[11px] font-semibold"
              >
                <option value="ALL">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {selectedChIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkDeleteChapters}
                  className="rounded-xl bg-rose-600 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                >
                  Delete ({selectedChIds.length})
                </button>
              )}
            </div>
          </div>
          <form onSubmit={handleAddChapter} className="flex flex-col sm:flex-row gap-2">
            <select
              value={newChSubId}
              onChange={(e) => setNewChSubId(e.target.value)}
              className="rounded-xl border border-blue-100 bg-white px-2.5 py-2 text-xs outline-none"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newChName}
              onChange={(e) => setNewChName(e.target.value)}
              placeholder="New Chapter Name"
              className="flex-1 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="rounded-xl lean-blue-gradient px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Add
            </button>
          </form>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {visibleChaptersInManager.map((ch) => {
              const sName = subjects.find((s) => s.id === ch.subjectId)?.name || "";
              const chQCount =
                questionCountsByChapter?.[ch.id] ??
                questions.filter((q) => q.chapterId === ch.id && q.source !== "test_series").length;
              return (
                <div
                  key={ch.id}
                  className="flex items-center justify-between rounded-xl bg-white border border-slate-100 px-3 py-2 text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedChIds.includes(ch.id)}
                      onChange={() =>
                        setSelectedChIds((p) =>
                          p.includes(ch.id) ? p.filter((x) => x !== ch.id) : [...p, ch.id]
                        )
                      }
                    />
                    <div className="truncate">
                      <span className="font-bold text-blue-700 mr-1.5">[{sName}]</span>
                      <span className="text-slate-800">{ch.name}</span>
                      <span className="ml-1 text-[10px] text-slate-400">({chQCount} Qs)</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {chQCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFilteredQuestions(`${sName} • ${ch.name}`, ch.subjectId, ch.id)}
                        className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                        title="Delete all questions in this chapter"
                      >
                        Clear Qs
                      </button>
                    )}
                    <button
                      type="button"
                      title="Rename chapter"
                      onClick={() => handleRenameChapter(ch)}
                      className="text-slate-400 hover:text-blue-600 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete chapter "${ch.name}" and all its questions?`)) {
                          handleDelete("chapter", ch.id);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete Chapter"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Manual Add / Edit Question Form */}
      <form onSubmit={handleSaveQuestion} className="glass-card rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-blue-600" />
            {editingId ? "Edit Question" : "Add Individual Question"}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetQuestionForm}
              className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <select
            value={qSubId}
            onChange={(e) => {
              setQSubId(e.target.value);
              const firstCh = chapters.find((c) => c.subjectId === e.target.value);
              if (firstCh) setQChId(firstCh.id);
            }}
            className="rounded-xl border border-blue-100 bg-white px-2.5 py-2 text-xs"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={qChId}
            onChange={(e) => setQChId(e.target.value)}
            className="rounded-xl border border-blue-100 bg-white px-2.5 py-2 text-xs"
          >
            {subChapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={qType}
            onChange={(e) => setQType(e.target.value as QuestionType)}
            className="rounded-xl border border-blue-100 bg-white px-2.5 py-2 text-xs"
          >
            <option value="MCQ">MCQ</option>
            <option value="Subjective">Subjective</option>
          </select>

          <select
            value={qDiff}
            onChange={(e) => setQDiff(e.target.value as DifficultyLevel)}
            className="rounded-xl border border-blue-100 bg-white px-2.5 py-2 text-xs"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <div className="flex gap-1.5">
            <input
              type="number"
              value={qYear}
              onChange={(e) => setQYear(Number(e.target.value))}
              className="w-1/2 rounded-xl border border-blue-100 bg-white px-2 py-2 text-xs"
              placeholder="Year"
            />
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={qMarks}
              onChange={(e) => setQMarks(Number(e.target.value))}
              className="w-1/2 rounded-xl border border-blue-100 bg-white px-2 py-2 text-xs"
              placeholder="Marks"
            />
          </div>
        </div>

        <textarea
          required
          rows={2}
          value={qText}
          onChange={(e) => setQText(e.target.value)}
          placeholder="Enter full question text..."
          className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm outline-none"
        />

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700 cursor-pointer">
            <ImagePlus className="h-4 w-4" />
            {qImg ? "Change Question Image" : "Upload Question Diagram (<200KB)"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleQuestionImgUpload}
            />
          </label>
          {qImg && (
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qImg} alt="Question preview" className="h-10 w-10 rounded-lg object-cover border" />
              <button
                type="button"
                onClick={() => setQImg("")}
                className="text-xs font-bold text-rose-600 cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {qType === "MCQ" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={optA}
              onChange={(e) => setOptA(e.target.value)}
              placeholder="Option A"
              className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={optB}
              onChange={(e) => setOptB(e.target.value)}
              placeholder="Option B"
              className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={optC}
              onChange={(e) => setOptC(e.target.value)}
              placeholder="Option C"
              className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={optD}
              onChange={(e) => setOptD(e.target.value)}
              placeholder="Option D"
              className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
            />
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            required
            value={qAnswer}
            onChange={(e) => setQAnswer(e.target.value)}
            placeholder={qType === "MCQ" ? "Correct Option (A / B / C / D)" : "Model Answer"}
            className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={qExplain}
            onChange={(e) => setQExplain(e.target.value)}
            placeholder="Explanation / CBSE Marking Scheme"
            className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={savingQ}
          className="lean-blue-gradient text-white font-bold px-5 py-2.5 rounded-2xl text-xs shadow-md cursor-pointer"
        >
          {savingQ ? "Saving..." : editingId ? "Update Question" : "Add Question"}
        </button>
      </form>

      {/* 4. Question Bank Table */}
      <div className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={
                visibleQuestions.length > 0 &&
                visibleQuestions.every((q) => selectedQIds.includes(q.id))
              }
              onChange={(e) =>
                setSelectedQIds(
                  e.target.checked
                    ? allFilteredIds.length > 0
                      ? allFilteredIds
                      : visibleQuestions.map((q) => q.id)
                    : []
                )
              }
              title="Select all matching questions"
            />
            <h3 className="text-sm font-extrabold text-slate-900">
              All Questions ({totalFiltered})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={qSearch}
                onChange={(e) => {
                  setQSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search question or year..."
                className="rounded-xl border border-blue-100 bg-white pl-8 pr-2.5 py-1.5 text-xs outline-none"
              />
            </div>
            <select
              value={filterSub}
              onChange={(e) => {
                setFilterSub(e.target.value);
                setFilterCh("ALL");
                setPage(1);
                setSelectedQIds([]);
              }}
              className="rounded-xl border border-blue-100 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={filterCh}
              onChange={(e) => {
                setFilterCh(e.target.value);
                setPage(1);
                setSelectedQIds([]);
              }}
              className="rounded-xl border border-blue-100 bg-white px-2.5 py-1.5 text-xs font-semibold max-w-[160px]"
            >
              <option value="ALL">All Chapters</option>
              {filterChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value as "ALL" | "MCQ" | "Subjective");
                setPage(1);
              }}
              className="rounded-xl border border-blue-100 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">All Types</option>
              <option value="MCQ">MCQ</option>
              <option value="Subjective">Subjective</option>
            </select>
            <button
              type="button"
              onClick={exportVisibleQuestionsExcel}
              className="inline-flex items-center gap-1 rounded-xl bg-white border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export .xlsx
            </button>
            {selectedQIds.length > 0 && (
              <button
                type="button"
                onClick={handleBulkDeleteQuestions}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Selected ({selectedQIds.length})
              </button>
            )}
            {totalFiltered > 0 && (
              <button
                type="button"
                onClick={() => {
                  const subName = subjects.find((s) => s.id === filterSub)?.name || "All Subjects";
                  const chName = chapters.find((c) => c.id === filterCh)?.name;
                  handleDeleteFilteredQuestions(chName ? `${subName} • ${chName}` : subName);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete All Shown ({totalFiltered})
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {visibleQuestions.map((q) => {
            const subName = subjects.find((s) => s.id === q.subjectId)?.name || "";
            const chName = chapters.find((c) => c.id === q.chapterId)?.name || "";
            const checked = selectedQIds.includes(q.id);
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-white border border-slate-100 p-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedQIds((prev) =>
                        prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                      )
                    }
                    className="mt-1 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-blue-100 text-blue-800 px-2 py-0.5">{subName}</span>
                      <span className="rounded bg-slate-100 text-slate-700 px-2 py-0.5">{chName}</span>
                      <span className="rounded bg-sky-100 text-sky-800 px-2 py-0.5">
                        {q.yearLabel || q.year}
                      </span>
                      <span className="rounded bg-indigo-50 text-indigo-700 px-2 py-0.5">
                        {q.type} • {q.difficulty} • {q.marks}m
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                      <InlineRichText text={q.questionText} />
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Duplicate Question"
                    onClick={() => handleDuplicateQuestion(q.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Edit Question"
                    onClick={() => startEditQuestion(q)}
                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Delete Question"
                    onClick={() => handleDelete("question", q.id)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium">
            {loadingList
              ? "Loading questions..."
              : `Page ${page} of ${totalPages} (${totalFiltered} matching)`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loadingList}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loadingList}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
