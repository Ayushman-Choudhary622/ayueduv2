import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, readDb, updateDb } from "@/lib/db";
import { uploadToSupabaseStorage } from "@/lib/supabase";
import type { TestSeriesAttempt, TestSeriesRegistration } from "@/types";

export async function GET() {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const registration = db.testSeriesRegistrations
    .filter((r) => r.userId === user.id)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0] || null;

  const isUnlocked = user.testSeriesStatus === "approved" || user.role === "admin";
  const formFields = [...db.testSeriesFormFields].sort((a, b) => a.orderIndex - b.orderIndex);
  const attempts = db.testSeriesAttempts.filter((a) => a.userId === user.id);

  // Only reveal full questions/answer keys when approved by Admin
  const papers = isUnlocked
    ? db.testSeriesPapers
    : db.testSeriesPapers.map((p) => ({
        id: p.id,
        paperNumber: p.paperNumber,
        title: p.title,
        subtitle: p.subtitle,
        durationMinutes: p.durationMinutes,
        totalMarks: p.totalMarks,
        instructions: p.instructions,
        questionsCount: p.questions.length,
        questions: [],
        updatedAt: p.updatedAt,
      }));

  return NextResponse.json({
    status: user.testSeriesStatus,
    isUnlocked,
    registration,
    formFields,
    papers,
    attempts,
    settings: {
      title: db.settings.testSeriesTitle,
      description: db.settings.testSeriesDescription,
      bannerUrl: db.settings.testSeriesBannerUrl,
      originalPrice: db.settings.testSeriesOriginalPrice,
      offerPrice: db.settings.testSeriesOfferPrice,
      upiId: db.settings.upiId,
      upiQrUrl: db.settings.upiQrUrl,
    },
  });
}

export async function POST(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const formData = (body.formData || {}) as Record<string, string>;
    const utrNumber = String(body.utrNumber || "").trim();
    let screenshotUrl = body.screenshotUrl ? String(body.screenshotUrl) : undefined;

    if (!utrNumber || utrNumber.length < 6) {
      return NextResponse.json(
        { error: "Please enter a valid UPI Transaction ID / UTR Number (at least 6 characters)." },
        { status: 400 }
      );
    }

    if (screenshotUrl && screenshotUrl.startsWith("data:image/")) {
      const uploaded = await uploadToSupabaseStorage(screenshotUrl, "payment-proofs");
      if (uploaded) screenshotUrl = uploaded;
    }

    const now = new Date().toISOString();
    const reg: TestSeriesRegistration = {
      id: generateId("reg"),
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      userPhone: user.phone,
      formData,
      utrNumber,
      screenshotUrl,
      status: "pending",
      submittedAt: now,
    };

    await updateDb((draft) => {
      draft.testSeriesRegistrations.unshift(reg);
      const targetUser = draft.users.find((u) => u.id === user.id);
      if (targetUser) {
        targetUser.testSeriesStatus = "pending";
      }
      draft.notifications.unshift({
        id: generateId("notif"),
        userId: user.id,
        title: "Test Series Payment Submitted",
        message: `UTR ${utrNumber} received! Verification is pending. You will be notified as soon as Admin approves your enrollment.`,
        type: "test_series",
        readBy: [],
        createdAt: now,
      });
    });

    return NextResponse.json({ registration: reg, status: "pending" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit Test Series payment." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  }

  if (user.testSeriesStatus !== "approved" && user.role !== "admin") {
    return NextResponse.json(
      { error: "Test Series access is not unlocked yet." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const paperId = String(body.paperId || "");
    const answers = (body.answers || {}) as Record<string, string>;

    const db = await readDb();
    const paper = db.testSeriesPapers.find((p) => p.id === paperId);
    if (!paper) {
      return NextResponse.json({ error: "Test paper not found." }, { status: 404 });
    }

    let score = 0;
    let totalMarks = 0;
    for (const q of paper.questions) {
      totalMarks += q.marks;
      if (q.type === "MCQ") {
        if (answers[q.id]?.toUpperCase() === q.correctAnswer.toUpperCase()) {
          score += q.marks;
        }
      } else {
        // Self-reported or attempted subjective
        if (answers[q.id] === "__SELF_RIGHT__") {
          score += q.marks;
        }
      }
    }

    const attempt: TestSeriesAttempt = {
      id: generateId("att"),
      userId: user.id,
      paperId: paper.id,
      paperNumber: paper.paperNumber,
      answers,
      score,
      totalMarks,
      submittedAt: new Date().toISOString(),
    };

    await updateDb((draft) => {
      draft.testSeriesAttempts.unshift(attempt);
    });

    return NextResponse.json({ attempt });
  } catch {
    return NextResponse.json({ error: "Failed to submit test attempt." }, { status: 500 });
  }
}
