import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, readDb, updateDb } from "@/lib/db";
import { getBuiltinPyqBank } from "@/lib/seedData";
import { uploadToSupabaseStorage } from "@/lib/supabase";
import type { DifficultyLevel, Question, QuestionSource, QuestionType } from "@/types";

async function requireAdmin() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return { error: blockedReason || "Unauthorized", status: 401 };
  if (user.role !== "admin") return { error: "Admin access required", status: 403 };
  return { user };
}

function parseYearFields(raw: unknown): { year: number; yearLabel?: string } {
  const str = String(raw ?? "").trim();
  if (!str) return { year: 2026 };
  const match = str.match(/\b(20\d{2}|19\d{2})\b/);
  const year = match ? Number(match[1]) : Number(str) || 2026;
  return str !== String(year) ? { year, yearLabel: str } : { year };
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(request.url);
  const subjectId = searchParams.get("subjectId") || "ALL";
  const chapterId = searchParams.get("chapterId") || "ALL";
  const typeFilter = searchParams.get("type") || "ALL";
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(2500, Math.max(1, Number(searchParams.get("limit") || 50)));

  const db = await readDb();
  const filtered = db.questions
    .filter((q) => q.source !== "test_series")
    .filter((q) => (subjectId === "ALL" ? true : q.subjectId === subjectId))
    .filter((q) => (chapterId === "ALL" ? true : q.chapterId === chapterId))
    .filter((q) => (typeFilter === "ALL" ? true : q.type === typeFilter))
    .filter((q) =>
      search
        ? q.questionText.toLowerCase().includes(search) ||
          String(q.year).includes(search) ||
          (q.yearLabel ? q.yearLabel.toLowerCase().includes(search) : false)
        : true
    );

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return NextResponse.json({
    questions: items,
    total,
    page: safePage,
    limit,
    totalPages,
    filteredIds: filtered.map((q) => q.id),
  });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();

    // 0. Bulk Delete / Clear / Move / Duplicate Actions
    if (body.kind === "bulk_delete" && Array.isArray(body.ids)) {
      const idSet = new Set((body.ids as unknown[]).map((x) => String(x)));
      await updateDb((draft) => {
        draft.questions = draft.questions.filter((q) => !idSet.has(q.id));
      });
      return NextResponse.json({ ok: true, deleted: idSet.size });
    }

    if (body.kind === "delete_filtered_questions") {
      const subjectId = body.subjectId ? String(body.subjectId) : null;
      const chapterId = body.chapterId ? String(body.chapterId) : null;
      const typeFilter = body.type ? String(body.type) : null;
      const deleted = await updateDb((draft) => {
        const before = draft.questions.length;
        draft.questions = draft.questions.filter((q) => {
          if (q.source === "test_series") return true; // keep test series papers safe
          if (subjectId && subjectId !== "ALL" && q.subjectId !== subjectId) return true;
          if (chapterId && chapterId !== "ALL" && q.chapterId !== chapterId) return true;
          if (typeFilter && typeFilter !== "ALL" && q.type !== typeFilter) return true;
          return false; // matches filter -> delete
        });
        return before - draft.questions.length;
      });
      return NextResponse.json({ ok: true, deleted });
    }

    if (body.kind === "bulk_move_questions" && Array.isArray(body.ids) && body.subjectId && body.chapterId) {
      const idSet = new Set((body.ids as unknown[]).map((x) => String(x)));
      await updateDb((draft) => {
        for (const q of draft.questions) {
          if (idSet.has(q.id)) {
            q.subjectId = String(body.subjectId);
            q.chapterId = String(body.chapterId);
          }
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "bulk_delete_chapters" && Array.isArray(body.ids)) {
      const idSet = new Set((body.ids as unknown[]).map((x) => String(x)));
      await updateDb((draft) => {
        draft.chapters = draft.chapters.filter((c) => !idSet.has(c.id));
        draft.questions = draft.questions.filter((q) => !idSet.has(q.chapterId));
      });
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "bulk_delete_subjects" && Array.isArray(body.ids)) {
      const idSet = new Set((body.ids as unknown[]).map((x) => String(x)));
      await updateDb((draft) => {
        draft.subjects = draft.subjects.filter((s) => !idSet.has(s.id));
        draft.chapters = draft.chapters.filter((c) => !idSet.has(c.subjectId));
        draft.questions = draft.questions.filter((q) => !idSet.has(q.subjectId));
      });
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "replace_all_pyqs_from_seed") {
      const bank = getBuiltinPyqBank();
      const result = await updateDb((draft) => {
        const preservedNonPyqs = draft.questions.filter((q) => q.source !== "pyq");
        draft.subjects = bank.subjects;
        draft.chapters = bank.chapters;
        draft.questions = [...bank.questions, ...preservedNonPyqs];
        return {
          subjects: draft.subjects.length,
          chapters: draft.chapters.length,
          pyqs: bank.questions.length,
        };
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.kind === "duplicate_question" && body.id) {
      const dup = await updateDb((draft) => {
        const orig = draft.questions.find((q) => q.id === String(body.id));
        if (!orig) return null;
        const copy: Question = {
          ...orig,
          id: generateId("q"),
          questionText: `${orig.questionText} (Copy)`,
          createdAt: new Date().toISOString(),
        };
        draft.questions.unshift(copy);
        return copy;
      });
      if (!dup) return NextResponse.json({ error: "Question not found" }, { status: 404 });
      return NextResponse.json({ question: dup }, { status: 201 });
    }

    // 1. Add Subject
    if (body.kind === "subject") {
      const name = String(body.name || "").trim();
      if (!name) return NextResponse.json({ error: "Subject name required" }, { status: 400 });
      let iconUrl = body.iconUrl ? String(body.iconUrl) : undefined;
      if (iconUrl && iconUrl.startsWith("data:image/")) {
        const uploaded = await uploadToSupabaseStorage(iconUrl, "subject-icons");
        if (uploaded) iconUrl = uploaded;
      }

      const subject = await updateDb((draft) => {
        const created = {
          id: generateId("sub"),
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          description: String(body.description || "Class 10 Board Syllabus"),
          iconName: String(body.iconName || "BookOpen"),
          iconUrl,
          accentColor: String(body.accentColor || "#2563eb"),
          orderIndex: draft.subjects.length + 1,
        };
        draft.subjects.push(created);
        return created;
      });
      return NextResponse.json({ subject }, { status: 201 });
    }

    // 2. Add Chapter
    if (body.kind === "chapter") {
      const subjectId = String(body.subjectId || "");
      const name = String(body.name || "").trim();
      if (!subjectId || !name) {
        return NextResponse.json({ error: "subjectId and chapter name required" }, { status: 400 });
      }
      const chapter = await updateDb((draft) => {
        const count = draft.chapters.filter((c) => c.subjectId === subjectId).length;
        const created = {
          id: generateId("ch"),
          subjectId,
          name,
          chapterNumber: Number(body.chapterNumber || count + 1),
          description: body.description ? String(body.description) : undefined,
        };
        draft.chapters.push(created);
        return created;
      });
      return NextResponse.json({ chapter }, { status: 201 });
    }

    // 3. Bulk CSV/Excel Import (PYQs, Custom Practice, or Test Series Papers)
    if (body.kind === "bulk_import" && Array.isArray(body.rows)) {
      const targetSource: QuestionSource =
        body.targetSource === "custom"
          ? "custom"
          : body.targetSource === "test_series"
          ? "test_series"
          : "pyq";
      const paperNumber = body.paperNumber === 2 ? 2 : 1;

      const summary = await updateDb((draft) => {
        let importedCount = 0;
        const now = new Date().toISOString();

        for (const row of body.rows as Array<Record<string, unknown>>) {
          const questionText = String(row.question_text || row.questionText || "").trim();
          if (!questionText) continue;

          const rawSubject = String(row.subject || "Mathematics").trim();
          const rawChapter = String(row.chapter || "General Chapter").trim();

          // Match or auto-create subject
          let subject = draft.subjects.find(
            (s) => s.name.toLowerCase() === rawSubject.toLowerCase()
          );
          if (!subject) {
            subject = {
              id: generateId("sub"),
              name: rawSubject,
              slug: rawSubject.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
              description: "Class 10 Board Subject",
              iconName: "BookOpen",
              accentColor: "#2563eb",
              orderIndex: draft.subjects.length + 1,
            };
            draft.subjects.push(subject);
          }

          // Match or auto-create chapter
          let chapter = draft.chapters.find(
            (c) =>
              c.subjectId === subject!.id &&
              c.name.toLowerCase() === rawChapter.toLowerCase()
          );
          if (!chapter) {
            const chCount = draft.chapters.filter((c) => c.subjectId === subject!.id).length;
            chapter = {
              id: generateId("ch"),
              subjectId: subject.id,
              name: rawChapter,
              chapterNumber: chCount + 1,
            };
            draft.chapters.push(chapter);
          }

          const rawType = String(row.type || "MCQ").trim().toLowerCase();
          const type: QuestionType = rawType.includes("sub") ? "Subjective" : "MCQ";
          const rawDiff = String(row.difficulty || "Medium").trim().toLowerCase();
          const difficulty: DifficultyLevel = rawDiff.includes("easy")
            ? "Easy"
            : rawDiff.includes("hard")
            ? "Hard"
            : "Medium";

          const parsedYear = parseYearFields(row.year);
          const q: Question = {
            id: generateId("q"),
            subjectId: subject.id,
            chapterId: chapter.id,
            subjectName: subject.name,
            chapterName: chapter.name,
            year: parsedYear.year,
            ...(parsedYear.yearLabel ? { yearLabel: parsedYear.yearLabel } : {}),
            marks: Number(row.marks) || (type === "MCQ" ? 1 : 3),
            type,
            difficulty,
            source: targetSource,
            paperNumber: targetSource === "test_series" ? paperNumber : undefined,
            questionText,
            imageUrl: row.image_url ? String(row.image_url).trim() : undefined,
            optionA: row.option_a ? String(row.option_a).trim() : undefined,
            optionB: row.option_b ? String(row.option_b).trim() : undefined,
            optionC: row.option_c ? String(row.option_c).trim() : undefined,
            optionD: row.option_d ? String(row.option_d).trim() : undefined,
            correctAnswer: String(row.correct_answer || row.correctAnswer || "A").trim(),
            explanation: String(row.explanation || "").trim(),
            createdAt: now,
          };

          if (targetSource === "test_series") {
            const paper = draft.testSeriesPapers.find((p) => p.paperNumber === paperNumber);
            if (paper) {
              paper.questions.push(q);
              paper.totalMarks = paper.questions.reduce((s, item) => s + item.marks, 0);
              paper.updatedAt = now;
            }
          } else {
            draft.questions.unshift(q);
          }
          importedCount += 1;
        }
        return { importedCount };
      });

      return NextResponse.json(summary, { status: 201 });
    }

    // 4. Single Question Add
    let imageUrl = body.imageUrl ? String(body.imageUrl) : undefined;
    if (imageUrl && imageUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(imageUrl, "questions");
      if (uploaded) imageUrl = uploaded;
    }

    const questionText = String(body.questionText || "").trim();
    if (!questionText || !body.subjectId || !body.chapterId) {
      return NextResponse.json(
        { error: "Subject, chapter, and question text are required." },
        { status: 400 }
      );
    }

    const created = await updateDb((draft) => {
      const parsedYear = parseYearFields(body.yearLabel || body.year);
      const q: Question = {
        id: generateId("q"),
        subjectId: String(body.subjectId),
        chapterId: String(body.chapterId),
        year: parsedYear.year,
        ...(parsedYear.yearLabel ? { yearLabel: parsedYear.yearLabel } : {}),
        marks: Number(body.marks || 1),
        type: body.type === "Subjective" ? "Subjective" : "MCQ",
        difficulty:
          body.difficulty === "Easy" || body.difficulty === "Hard" ? body.difficulty : "Medium",
        source: body.source === "custom" ? "custom" : "pyq",
        questionText,
        imageUrl,
        optionA: body.optionA ? String(body.optionA) : undefined,
        optionB: body.optionB ? String(body.optionB) : undefined,
        optionC: body.optionC ? String(body.optionC) : undefined,
        optionD: body.optionD ? String(body.optionD) : undefined,
        correctAnswer: String(body.correctAnswer || "A"),
        explanation: String(body.explanation || ""),
        createdAt: new Date().toISOString(),
      };
      draft.questions.unshift(q);
      return q;
    });

    return NextResponse.json({ question: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create content." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await request.json();

    if (body.kind === "subject" && body.id) {
      let iconUrl = body.iconUrl !== undefined ? String(body.iconUrl) : undefined;
      if (iconUrl && iconUrl.startsWith("data:image/")) {
        const uploaded = await uploadToSupabaseStorage(iconUrl, "subject-icons");
        if (uploaded) iconUrl = uploaded;
      }

      const updated = await updateDb((draft) => {
        const sub = draft.subjects.find((s) => s.id === body.id);
        if (!sub) return null;
        if (body.name) sub.name = String(body.name);
        if (body.description !== undefined) sub.description = String(body.description);
        if (body.accentColor) sub.accentColor = String(body.accentColor);
        if (iconUrl !== undefined) sub.iconUrl = iconUrl;
        return sub;
      });
      return NextResponse.json({ subject: updated });
    }

    if (body.kind === "chapter" && body.id) {
      const updated = await updateDb((draft) => {
        const ch = draft.chapters.find((c) => c.id === body.id);
        if (!ch) return null;
        if (body.name) ch.name = String(body.name);
        if (body.chapterNumber) ch.chapterNumber = Number(body.chapterNumber);
        return ch;
      });
      return NextResponse.json({ chapter: updated });
    }

    // Edit Question
    let imageUrl = body.imageUrl !== undefined ? String(body.imageUrl) : undefined;
    if (imageUrl && imageUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(imageUrl, "questions");
      if (uploaded) imageUrl = uploaded;
    }

    const updated = await updateDb((draft) => {
      const q = draft.questions.find((item) => item.id === body.id);
      if (!q) return null;
      if (body.subjectId) q.subjectId = String(body.subjectId);
      if (body.chapterId) q.chapterId = String(body.chapterId);
      if (body.year !== undefined || body.yearLabel !== undefined) {
        const parsedYear = parseYearFields(body.yearLabel || body.year);
        q.year = parsedYear.year;
        q.yearLabel = parsedYear.yearLabel;
      }
      if (body.marks) q.marks = Number(body.marks);
      if (body.type) q.type = body.type === "Subjective" ? "Subjective" : "MCQ";
      if (body.difficulty) q.difficulty = body.difficulty;
      if (body.questionText) q.questionText = String(body.questionText);
      if (imageUrl !== undefined) q.imageUrl = imageUrl || undefined;
      if (body.optionA !== undefined) q.optionA = String(body.optionA);
      if (body.optionB !== undefined) q.optionB = String(body.optionB);
      if (body.optionC !== undefined) q.optionC = String(body.optionC);
      if (body.optionD !== undefined) q.optionD = String(body.optionD);
      if (body.correctAnswer !== undefined) q.correctAnswer = String(body.correctAnswer);
      if (body.explanation !== undefined) q.explanation = String(body.explanation);
      return q;
    });

    if (!updated) return NextResponse.json({ error: "Question not found" }, { status: 404 });
    return NextResponse.json({ question: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update item." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind") || "question";
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await updateDb((draft) => {
    if (kind === "subject") {
      draft.subjects = draft.subjects.filter((s) => s.id !== id);
      draft.chapters = draft.chapters.filter((c) => c.subjectId !== id);
      draft.questions = draft.questions.filter((q) => q.subjectId !== id);
    } else if (kind === "chapter") {
      draft.chapters = draft.chapters.filter((c) => c.id !== id);
      draft.questions = draft.questions.filter((q) => q.chapterId !== id);
    } else {
      draft.questions = draft.questions.filter((q) => q.id !== id);
    }
  });

  return NextResponse.json({ ok: true });
}
