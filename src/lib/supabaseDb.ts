import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AppNotification,
  AppSettings,
  AiChatThread,
  AiDailyUsage,
  Chapter,
  ChapterProgress,
  DatabaseSchema,
  DoubtPost,
  DoubtReply,
  DynamicFormField,
  ImprovementItem,
  Question,
  Subject,
  TestSeriesAttempt,
  TestSeriesPaper,
  TestSeriesRegistration,
  UserProfile,
} from "@/types";
import { createInitialSeedData } from "./seedData";

function mapProfileFromRow(r: Record<string, unknown>): UserProfile {
  return {
    id: String(r.id),
    fullName: String(r.full_name || "Student"),
    email: String(r.email || ""),
    phone: String(r.phone || ""),
    passwordHash: String(r.password_hash || ""),
    board: String(r.board || "CBSE"),
    role: r.role === "admin" ? "admin" : "student",
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    accountStatus: (r.account_status as UserProfile["accountStatus"]) || "active",
    testSeriesStatus: (r.test_series_status as UserProfile["testSeriesStatus"]) || "not_applied",
    bonusAiCredits: Number(r.bonus_ai_credits || 0),
    createdAt: String(r.created_at || new Date().toISOString()),
    lastActiveAt: String(r.last_active_at || new Date().toISOString()),
  };
}

function mapProfileToRow(u: UserProfile) {
  return {
    id: u.id,
    full_name: u.fullName,
    email: u.email,
    phone: u.phone,
    password_hash: u.passwordHash,
    board: u.board,
    role: u.role,
    avatar_url: u.avatarUrl ?? null,
    account_status: u.accountStatus,
    test_series_status: u.testSeriesStatus,
    bonus_ai_credits: u.bonusAiCredits ?? 0,
    created_at: u.createdAt,
    last_active_at: u.lastActiveAt,
  };
}

function mapSettingsFromRow(r: Record<string, unknown>, fallback: AppSettings): AppSettings {
  return {
    appName: String(r.app_name ?? fallback.appName),
    tagline: String(r.tagline ?? fallback.tagline),
    logoUrl: String(r.logo_url ?? fallback.logoUrl),
    splashBannerUrl: String(r.splash_banner_url ?? fallback.splashBannerUrl),
    testSeriesBannerUrl: String(r.test_series_banner_url ?? fallback.testSeriesBannerUrl),
    testSeriesTitle: String(r.test_series_title ?? fallback.testSeriesTitle),
    testSeriesDescription: String(r.test_series_description ?? fallback.testSeriesDescription),
    testSeriesOriginalPrice: Number(r.test_series_original_price ?? fallback.testSeriesOriginalPrice),
    testSeriesOfferPrice: Number(r.test_series_offer_price ?? fallback.testSeriesOfferPrice),
    upiId: String(r.upi_id ?? fallback.upiId),
    upiQrUrl: String(r.upi_qr_url ?? fallback.upiQrUrl),
    dailyAiLimit: Number(r.daily_ai_limit ?? fallback.dailyAiLimit),
    routinePlannerTitle: String(r.routine_planner_title ?? fallback.routinePlannerTitle),
    routinePlannerText: String(r.routine_planner_text ?? fallback.routinePlannerText),
    announcementBanner: r.announcement_banner !== undefined && r.announcement_banner !== null
      ? String(r.announcement_banner)
      : fallback.announcementBanner,
    aiEnabled: r.ai_enabled !== undefined ? Boolean(r.ai_enabled) : true,
    aiProviderMode: (r.ai_provider_mode as AppSettings["aiProviderMode"]) || "auto",
    aiCustomInstruction: r.ai_custom_instruction ? String(r.ai_custom_instruction) : "",
    registrationOpen: r.registration_open !== undefined ? Boolean(r.registration_open) : true,
    testSeriesOpen: r.test_series_open !== undefined ? Boolean(r.test_series_open) : true,
    maintenanceMode: r.maintenance_mode !== undefined ? Boolean(r.maintenance_mode) : false,
    maintenanceMessage: r.maintenance_message
      ? String(r.maintenance_message)
      : fallback.maintenanceMessage,
    updatedAt: String(r.updated_at ?? fallback.updatedAt),
  };
}

function mapSettingsToRow(s: AppSettings) {
  return {
    id: "default",
    app_name: s.appName,
    tagline: s.tagline,
    logo_url: s.logoUrl,
    splash_banner_url: s.splashBannerUrl,
    test_series_banner_url: s.testSeriesBannerUrl,
    test_series_title: s.testSeriesTitle,
    test_series_description: s.testSeriesDescription,
    test_series_original_price: s.testSeriesOriginalPrice,
    test_series_offer_price: s.testSeriesOfferPrice,
    upi_id: s.upiId,
    upi_qr_url: s.upiQrUrl,
    daily_ai_limit: s.dailyAiLimit,
    routine_planner_title: s.routinePlannerTitle,
    routine_planner_text: s.routinePlannerText,
    announcement_banner: s.announcementBanner ?? null,
    ai_enabled: s.aiEnabled ?? true,
    ai_provider_mode: s.aiProviderMode ?? "auto",
    ai_custom_instruction: s.aiCustomInstruction ?? "",
    registration_open: s.registrationOpen ?? true,
    test_series_open: s.testSeriesOpen ?? true,
    maintenance_mode: s.maintenanceMode ?? false,
    maintenance_message: s.maintenanceMessage ?? "",
    updated_at: s.updatedAt,
  };
}

function mapSubjectToRow(s: Subject) {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    description: s.description,
    icon_name: s.iconName,
    icon_url: s.iconUrl ?? null,
    accent_color: s.accentColor,
    order_index: s.orderIndex,
  };
}

function mapChapterToRow(c: Chapter) {
  return {
    id: c.id,
    subject_id: c.subjectId,
    name: c.name,
    chapter_number: c.chapterNumber,
    description: c.description ?? null,
  };
}

function mapQuestionFromRow(r: Record<string, unknown>): Question {
  return {
    id: String(r.id),
    subjectId: String(r.subject_id),
    chapterId: String(r.chapter_id),
    year: Number(r.year || 2026),
    yearLabel: r.year_label ? String(r.year_label) : undefined,
    marks: Number(r.marks || 1),
    type: r.type === "Subjective" ? "Subjective" : "MCQ",
    difficulty: (r.difficulty as Question["difficulty"]) || "Medium",
    source: (r.source as Question["source"]) || "pyq",
    paperNumber: r.paper_number ? Number(r.paper_number) : undefined,
    questionText: String(r.question_text || ""),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    optionA: r.option_a ? String(r.option_a) : undefined,
    optionB: r.option_b ? String(r.option_b) : undefined,
    optionC: r.option_c ? String(r.option_c) : undefined,
    optionD: r.option_d ? String(r.option_d) : undefined,
    correctAnswer: String(r.correct_answer || ""),
    explanation: String(r.explanation || ""),
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

function mapQuestionToRow(q: Question) {
  return {
    id: q.id,
    subject_id: q.subjectId,
    chapter_id: q.chapterId,
    year: q.year,
    year_label: q.yearLabel ?? null,
    marks: q.marks,
    type: q.type,
    difficulty: q.difficulty,
    source: q.source,
    paper_number: q.paperNumber ?? null,
    question_text: q.questionText,
    image_url: q.imageUrl ?? null,
    option_a: q.optionA ?? null,
    option_b: q.optionB ?? null,
    option_c: q.optionC ?? null,
    option_d: q.optionD ?? null,
    correct_answer: q.correctAnswer,
    explanation: q.explanation,
    created_at: q.createdAt,
  };
}

function sanitizeLegacyQuestionRow(row: Record<string, unknown>) {
  const copy = { ...row };
  delete copy.year_label;
  if (typeof copy.marks === "number" && !Number.isInteger(copy.marks)) {
    copy.marks = Math.max(1, Math.round(copy.marks));
  }
  return copy;
}

async function fetchAllQuestionsFromSupabase(supabase: SupabaseClient) {
  const allRows: Record<string, unknown>[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      return { data: null, error };
    }
    const batch = (data || []) as Record<string, unknown>[];
    allRows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return { data: allRows, error: null };
}

export async function loadFullDbFromSupabase(
  supabase: SupabaseClient
): Promise<{ db: DatabaseSchema | null; error?: string }> {
  try {
    const [
      profilesRes,
      settingsRes,
      subjectsRes,
      chaptersRes,
      questionsRes,
      progressRes,
      impRes,
      ffRes,
      regRes,
      papersRes,
      attRes,
      doubtsRes,
      repliesRes,
      notifRes,
      threadsRes,
      usageRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*"),
      supabase.from("app_settings").select("*").eq("id", "default").maybeSingle(),
      supabase.from("subjects").select("*"),
      supabase.from("chapters").select("*"),
      fetchAllQuestionsFromSupabase(supabase),
      supabase.from("chapter_progress").select("*"),
      supabase.from("improvement_book").select("*"),
      supabase.from("test_series_form_fields").select("*"),
      supabase.from("test_series_registrations").select("*"),
      supabase.from("test_series_papers").select("*"),
      supabase.from("test_series_attempts").select("*"),
      supabase.from("doubts").select("*"),
      supabase.from("doubt_replies").select("*"),
      supabase.from("notifications").select("*"),
      supabase.from("ai_threads").select("*"),
      supabase.from("ai_usage").select("*"),
    ]);

    const firstErr =
      profilesRes.error ||
      settingsRes.error ||
      subjectsRes.error ||
      chaptersRes.error ||
      questionsRes.error;
    if (firstErr) {
      return { db: null, error: firstErr.message };
    }

    // Auto-seed Supabase on first launch if empty
    if ((profilesRes.data?.length || 0) === 0 && (subjectsRes.data?.length || 0) === 0) {
      const seeded = createInitialSeedData();
      await seedSupabaseDb(supabase, seeded);
      return { db: seeded };
    }

    const seedDefaults = createInitialSeedData();
    const users = (profilesRes.data || []).map((r) => mapProfileFromRow(r as Record<string, unknown>));
    const settings = settingsRes.data
      ? mapSettingsFromRow(settingsRes.data as Record<string, unknown>, seedDefaults.settings)
      : seedDefaults.settings;

    const subjects: Subject[] = (subjectsRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      description: String(r.description || ""),
      iconName: String(r.icon_name || "BookOpen"),
      iconUrl: r.icon_url ? String(r.icon_url) : undefined,
      accentColor: String(r.accent_color || "#2563eb"),
      orderIndex: Number(r.order_index || 0),
    }));

    const chapters: Chapter[] = (chaptersRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      subjectId: String(r.subject_id),
      name: String(r.name),
      chapterNumber: Number(r.chapter_number || 1),
      description: r.description ? String(r.description) : undefined,
    }));

    const questions: Question[] = (questionsRes.data || []).map((r) =>
      mapQuestionFromRow(r as Record<string, unknown>)
    );

    const chapterProgress: ChapterProgress[] = (progressRes.data || []).map(
      (r: Record<string, unknown>) => ({
        userId: String(r.user_id),
        chapterId: String(r.chapter_id),
        currentIndex: Number(r.current_index || 0),
        solvedIds: Array.isArray(r.solved_ids) ? (r.solved_ids as string[]) : [],
        correctIds: Array.isArray(r.correct_ids) ? (r.correct_ids as string[]) : [],
        wrongIds: Array.isArray(r.wrong_ids) ? (r.wrong_ids as string[]) : [],
        updatedAt: String(r.updated_at || new Date().toISOString()),
      })
    );

    const improvementBook: ImprovementItem[] = (impRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        questionId: String(r.question_id),
        reason: (r.reason as ImprovementItem["reason"]) || "wrong",
        mastered: Boolean(r.mastered),
        addedAt: String(r.added_at || new Date().toISOString()),
        updatedAt: String(r.updated_at || new Date().toISOString()),
      })
    );

    const testSeriesFormFields: DynamicFormField[] = (ffRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        label: String(r.label),
        name: String(r.name),
        type: (r.type as DynamicFormField["type"]) || "text",
        placeholder: r.placeholder ? String(r.placeholder) : undefined,
        required: Boolean(r.required),
        options: Array.isArray(r.options) ? (r.options as string[]) : undefined,
        orderIndex: Number(r.order_index || 0),
      })
    );

    const testSeriesRegistrations: TestSeriesRegistration[] = (regRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        userName: String(r.user_name),
        userEmail: String(r.user_email),
        userPhone: String(r.user_phone),
        formData: (r.form_data as Record<string, string>) || {},
        utrNumber: String(r.utr_number),
        screenshotUrl: r.screenshot_url ? String(r.screenshot_url) : undefined,
        status: (r.status as TestSeriesRegistration["status"]) || "pending",
        rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
        submittedAt: String(r.submitted_at || new Date().toISOString()),
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
      })
    );

    const testSeriesPapers: TestSeriesPaper[] = (papersRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        paperNumber: Number(r.paper_number) === 2 ? 2 : 1,
        title: String(r.title),
        subtitle: String(r.subtitle || ""),
        durationMinutes: Number(r.duration_minutes || 60),
        totalMarks: Number(r.total_marks || 10),
        instructions: String(r.instructions || ""),
        questions: Array.isArray(r.questions) ? (r.questions as Question[]) : [],
        updatedAt: String(r.updated_at || new Date().toISOString()),
      })
    );

    const testSeriesAttempts: TestSeriesAttempt[] = (attRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        paperId: String(r.paper_id),
        paperNumber: Number(r.paper_number || 1),
        answers: (r.answers as Record<string, string>) || {},
        score: Number(r.score || 0),
        totalMarks: Number(r.total_marks || 0),
        submittedAt: String(r.submitted_at || new Date().toISOString()),
      })
    );

    const allReplies: DoubtReply[] = (repliesRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        doubtId: String(r.doubt_id),
        authorId: String(r.author_id),
        authorName: String(r.author_name),
        authorAvatar: r.author_avatar ? String(r.author_avatar) : undefined,
        isAi: Boolean(r.is_ai),
        isPinned: Boolean(r.is_pinned),
        content: String(r.content),
        imageUrl: r.image_url ? String(r.image_url) : undefined,
        upvotes: Array.isArray(r.upvotes) ? (r.upvotes as string[]) : [],
        createdAt: String(r.created_at || new Date().toISOString()),
      })
    );

    const doubts: DoubtPost[] = (doubtsRes.data || []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      authorId: String(r.author_id),
      authorName: String(r.author_name),
      authorAvatar: r.author_avatar ? String(r.author_avatar) : undefined,
      subject: String(r.subject),
      title: String(r.title),
      description: String(r.description),
      imageUrl: r.image_url ? String(r.image_url) : undefined,
      isPinned: Boolean(r.is_pinned),
      upvotes: Array.isArray(r.upvotes) ? (r.upvotes as string[]) : [],
      replies: allReplies.filter((rep) => rep.doubtId === String(r.id)),
      createdAt: String(r.created_at || new Date().toISOString()),
    }));

    const notifications: AppNotification[] = (notifRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        title: String(r.title),
        message: String(r.message),
        type: (r.type as AppNotification["type"]) || "announcement",
        readBy: Array.isArray(r.read_by) ? (r.read_by as string[]) : [],
        createdAt: String(r.created_at || new Date().toISOString()),
      })
    );

    const aiThreads: AiChatThread[] = (threadsRes.data || []).map(
      (r: Record<string, unknown>) => ({
        id: String(r.id),
        userId: String(r.user_id),
        title: String(r.title),
        messages: Array.isArray(r.messages) ? (r.messages as AiChatThread["messages"]) : [],
        updatedAt: String(r.updated_at || new Date().toISOString()),
      })
    );

    const aiUsage: AiDailyUsage[] = (usageRes.data || []).map(
      (r: Record<string, unknown>) => ({
        userId: String(r.user_id),
        date: String(r.usage_date),
        count: Number(r.query_count || 0),
      })
    );

    return {
      db: {
        users,
        settings,
        subjects,
        chapters,
        questions,
        chapterProgress,
        improvementBook,
        testSeriesFormFields,
        testSeriesRegistrations,
        testSeriesPapers,
        testSeriesAttempts,
        doubts,
        notifications,
        aiThreads,
        aiUsage,
      },
    };
  } catch (err) {
    return { db: null, error: err instanceof Error ? err.message : "Supabase query failed" };
  }
}

async function syncTableByIds<T extends { id: string }>(
  supabase: SupabaseClient,
  table: string,
  prevItems: T[],
  nextItems: T[],
  mapper: (item: T) => Record<string, unknown>
) {
  const prevJson = new Map(prevItems.map((i) => [i.id, JSON.stringify(i)]));
  const nextIds = new Set(nextItems.map((i) => i.id));

  const deletedIds = prevItems.filter((i) => !nextIds.has(i.id)).map((i) => i.id);
  const changed = nextItems.filter((i) => prevJson.get(i.id) !== JSON.stringify(i));

  if (deletedIds.length > 0) {
    for (let i = 0; i < deletedIds.length; i += 100) {
      const batch = deletedIds.slice(i, i + 100);
      const { error } = await supabase.from(table).delete().in("id", batch);
      if (error) throw new Error(`Delete failed on ${table}: ${error.message}`);
    }
  }
  if (changed.length > 0) {
    const batchSize = table === "questions" ? 250 : 100;
    for (let i = 0; i < changed.length; i += batchSize) {
      const batch = changed.slice(i, i + batchSize).map(mapper);
      const { error } = await supabase.from(table).upsert(batch);
      if (error) {
        if (
          table === "questions" &&
          (error.message.includes("year_label") || error.message.includes("invalid input syntax for type integer"))
        ) {
          const fallbackBatch = batch.map(sanitizeLegacyQuestionRow);
          const { error: retryErr } = await supabase.from(table).upsert(fallbackBatch);
          if (retryErr) throw new Error(`Upsert failed on ${table}: ${retryErr.message}`);
        } else {
          throw new Error(`Upsert failed on ${table}: ${error.message}`);
        }
      }
    }
  }
}

async function upsertInBatches(
  supabase: SupabaseClient,
  table: string,
  rows: Record<string, unknown>[],
  batchSize = 250
) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(batch);
    if (error) {
      if (
        table === "questions" &&
        (error.message.includes("year_label") || error.message.includes("invalid input syntax for type integer"))
      ) {
        const fallbackBatch = batch.map(sanitizeLegacyQuestionRow);
        const { error: retryErr } = await supabase.from(table).upsert(fallbackBatch);
        if (retryErr) throw new Error(`Seed upsert failed on ${table}: ${retryErr.message}`);
      } else {
        throw new Error(`Seed upsert failed on ${table}: ${error.message}`);
      }
    }
  }
}

export async function seedSupabaseDb(supabase: SupabaseClient, db: DatabaseSchema) {
  await supabase.from("app_settings").upsert(mapSettingsToRow(db.settings));
  if (db.users.length) await upsertInBatches(supabase, "profiles", db.users.map(mapProfileToRow));
  if (db.subjects.length) await upsertInBatches(supabase, "subjects", db.subjects.map(mapSubjectToRow));
  if (db.chapters.length) await upsertInBatches(supabase, "chapters", db.chapters.map(mapChapterToRow));
  if (db.questions.length) await upsertInBatches(supabase, "questions", db.questions.map(mapQuestionToRow));
  if (db.testSeriesFormFields.length) {
    await supabase.from("test_series_form_fields").upsert(
      db.testSeriesFormFields.map((f) => ({
        id: f.id,
        label: f.label,
        name: f.name,
        type: f.type,
        placeholder: f.placeholder ?? null,
        required: f.required,
        options: f.options ?? null,
        order_index: f.orderIndex,
      }))
    );
  }
  if (db.testSeriesPapers.length) {
    await supabase.from("test_series_papers").upsert(
      db.testSeriesPapers.map((p) => ({
        id: p.id,
        paper_number: p.paperNumber,
        title: p.title,
        subtitle: p.subtitle,
        duration_minutes: p.durationMinutes,
        total_marks: p.totalMarks,
        instructions: p.instructions,
        questions: p.questions,
        updated_at: p.updatedAt,
      }))
    );
  }
  if (db.doubts.length) {
    await supabase.from("doubts").upsert(
      db.doubts.map((d) => ({
        id: d.id,
        author_id: d.authorId,
        author_name: d.authorName,
        author_avatar: d.authorAvatar ?? null,
        subject: d.subject,
        title: d.title,
        description: d.description,
        image_url: d.imageUrl ?? null,
        is_pinned: d.isPinned,
        upvotes: d.upvotes,
        created_at: d.createdAt,
      }))
    );
    const replies = db.doubts.flatMap((d) => d.replies);
    if (replies.length) {
      await supabase.from("doubt_replies").upsert(
        replies.map((r) => ({
          id: r.id,
          doubt_id: r.doubtId,
          author_id: r.authorId,
          author_name: r.authorName,
          author_avatar: r.authorAvatar ?? null,
          is_ai: r.isAi,
          is_pinned: r.isPinned,
          content: r.content,
          image_url: r.imageUrl ?? null,
          upvotes: r.upvotes,
          created_at: r.createdAt,
        }))
      );
    }
  }
  if (db.notifications.length) {
    await supabase.from("notifications").upsert(
      db.notifications.map((n) => ({
        id: n.id,
        user_id: n.userId,
        title: n.title,
        message: n.message,
        type: n.type,
        read_by: n.readBy,
        created_at: n.createdAt,
      }))
    );
  }
}

export async function syncDiffToSupabase(
  supabase: SupabaseClient,
  prev: DatabaseSchema,
  next: DatabaseSchema
) {
  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    await supabase.from("app_settings").upsert(mapSettingsToRow(next.settings));
  }

  await syncTableByIds(supabase, "profiles", prev.users, next.users, mapProfileToRow);
  await syncTableByIds(supabase, "subjects", prev.subjects, next.subjects, mapSubjectToRow);
  await syncTableByIds(supabase, "chapters", prev.chapters, next.chapters, mapChapterToRow);
  await syncTableByIds(supabase, "questions", prev.questions, next.questions, mapQuestionToRow);

  // Chapter Progress (composite key user_id + chapter_id)
  const prevProg = new Map(prev.chapterProgress.map((p) => [`${p.userId}:${p.chapterId}`, JSON.stringify(p)]));
  const changedProg = next.chapterProgress.filter(
    (p) => prevProg.get(`${p.userId}:${p.chapterId}`) !== JSON.stringify(p)
  );
  if (changedProg.length > 0) {
    await supabase.from("chapter_progress").upsert(
      changedProg.map((p) => ({
        user_id: p.userId,
        chapter_id: p.chapterId,
        current_index: p.currentIndex,
        solved_ids: p.solvedIds,
        correct_ids: p.correctIds,
        wrong_ids: p.wrongIds,
        updated_at: p.updatedAt,
      }))
    );
  }

  await syncTableByIds(supabase, "improvement_book", prev.improvementBook, next.improvementBook, (i) => ({
    id: i.id,
    user_id: i.userId,
    question_id: i.questionId,
    reason: i.reason,
    mastered: i.mastered,
    added_at: i.addedAt,
    updated_at: i.updatedAt,
  }));

  await syncTableByIds(
    supabase,
    "test_series_form_fields",
    prev.testSeriesFormFields,
    next.testSeriesFormFields,
    (f) => ({
      id: f.id,
      label: f.label,
      name: f.name,
      type: f.type,
      placeholder: f.placeholder ?? null,
      required: f.required,
      options: f.options ?? null,
      order_index: f.orderIndex,
    })
  );

  await syncTableByIds(
    supabase,
    "test_series_registrations",
    prev.testSeriesRegistrations,
    next.testSeriesRegistrations,
    (r) => ({
      id: r.id,
      user_id: r.userId,
      user_name: r.userName,
      user_email: r.userEmail,
      user_phone: r.userPhone,
      form_data: r.formData,
      utr_number: r.utrNumber,
      screenshot_url: r.screenshotUrl ?? null,
      status: r.status,
      rejection_reason: r.rejectionReason ?? null,
      submitted_at: r.submittedAt,
      reviewed_at: r.reviewedAt ?? null,
    })
  );

  await syncTableByIds(supabase, "test_series_papers", prev.testSeriesPapers, next.testSeriesPapers, (p) => ({
    id: p.id,
    paper_number: p.paperNumber,
    title: p.title,
    subtitle: p.subtitle,
    duration_minutes: p.durationMinutes,
    total_marks: p.totalMarks,
    instructions: p.instructions,
    questions: p.questions,
    updated_at: p.updatedAt,
  }));

  await syncTableByIds(
    supabase,
    "test_series_attempts",
    prev.testSeriesAttempts,
    next.testSeriesAttempts,
    (a) => ({
      id: a.id,
      user_id: a.userId,
      paper_id: a.paperId,
      paper_number: a.paperNumber,
      answers: a.answers,
      score: a.score,
      total_marks: a.totalMarks,
      submitted_at: a.submittedAt,
    })
  );

  await syncTableByIds(supabase, "doubts", prev.doubts, next.doubts, (d) => ({
    id: d.id,
    author_id: d.authorId,
    author_name: d.authorName,
    author_avatar: d.authorAvatar ?? null,
    subject: d.subject,
    title: d.title,
    description: d.description,
    image_url: d.imageUrl ?? null,
    is_pinned: d.isPinned,
    upvotes: d.upvotes,
    created_at: d.createdAt,
  }));

  const prevReplies = prev.doubts.flatMap((d) => d.replies);
  const nextReplies = next.doubts.flatMap((d) => d.replies);
  await syncTableByIds(supabase, "doubt_replies", prevReplies, nextReplies, (r) => ({
    id: r.id,
    doubt_id: r.doubtId,
    author_id: r.authorId,
    author_name: r.authorName,
    author_avatar: r.authorAvatar ?? null,
    is_ai: r.isAi,
    is_pinned: r.isPinned,
    content: r.content,
    image_url: r.imageUrl ?? null,
    upvotes: r.upvotes,
    created_at: r.createdAt,
  }));

  await syncTableByIds(supabase, "notifications", prev.notifications, next.notifications, (n) => ({
    id: n.id,
    user_id: n.userId,
    title: n.title,
    message: n.message,
    type: n.type,
    read_by: n.readBy,
    created_at: n.createdAt,
  }));

  await syncTableByIds(supabase, "ai_threads", prev.aiThreads, next.aiThreads, (t) => ({
    id: t.id,
    user_id: t.userId,
    title: t.title,
    messages: t.messages,
    updated_at: t.updatedAt,
  }));

  const prevUsage = new Map(prev.aiUsage.map((u) => [`${u.userId}:${u.date}`, u.count]));
  const changedUsage = next.aiUsage.filter((u) => prevUsage.get(`${u.userId}:${u.date}`) !== u.count);
  if (changedUsage.length > 0) {
    await supabase.from("ai_usage").upsert(
      changedUsage.map((u) => ({
        user_id: u.userId,
        usage_date: u.date,
        query_count: u.count,
      }))
    );
  }
}
