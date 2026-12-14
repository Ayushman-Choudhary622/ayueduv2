import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateId, updateDb } from "@/lib/db";
import type { DynamicFormField, Question } from "@/types";

export async function PATCH(request: Request) {
  const { user, blockedReason } = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: blockedReason || "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  try {
    const body = await request.json();

    // 1. Approve or Reject Test Series Payment Registration
    if (body.kind === "review_registration") {
      const registrationId = String(body.registrationId || "");
      const decision = body.decision === "approved" ? "approved" : "rejected";
      const rejectionReason = String(body.rejectionReason || "UTR could not be verified.").trim();

      const updated = await updateDb((draft) => {
        const reg = draft.testSeriesRegistrations.find((r) => r.id === registrationId);
        if (!reg) return null;
        const now = new Date().toISOString();
        reg.status = decision;
        reg.reviewedAt = now;
        reg.rejectionReason = decision === "rejected" ? rejectionReason : undefined;

        const targetUser = draft.users.find((u) => u.id === reg.userId);
        if (targetUser) {
          targetUser.testSeriesStatus = decision;
        }

        draft.notifications.unshift({
          id: generateId("notif"),
          userId: reg.userId,
          title:
            decision === "approved"
              ? "Test Series Unlocked!"
              : "Test Series Verification Rejected",
          message:
            decision === "approved"
              ? "Your payment is verified! Both Full-Length Board Probable Papers are now unlocked in the Test Series tab."
              : `Your Test Series payment (UTR: ${reg.utrNumber}) was rejected: ${rejectionReason}. You may re-submit with valid details.`,
          type: "test_series",
          readBy: [],
          createdAt: now,
        });

        return reg;
      });

      if (!updated) return NextResponse.json({ error: "Registration not found" }, { status: 404 });
      return NextResponse.json({ registration: updated });
    }

    // 2. Save Dynamic Form Builder fields
    if (body.kind === "form_fields" && Array.isArray(body.fields)) {
      const fields = (body.fields as DynamicFormField[]).map((f, idx) => ({
        ...f,
        id: f.id || generateId("ff"),
        orderIndex: idx + 1,
      }));
      await updateDb((draft) => {
        draft.testSeriesFormFields = fields;
      });
      return NextResponse.json({ formFields: fields });
    }

    // 3. Save / Update Test Series Paper 1 or 2
    if (body.kind === "save_paper" && body.paper) {
      const p = body.paper as {
        id: string;
        paperNumber: 1 | 2;
        title: string;
        subtitle: string;
        durationMinutes: number;
        instructions: string;
        questions: Question[];
      };

      const saved = await updateDb((draft) => {
        const idx = draft.testSeriesPapers.findIndex(
          (item) => item.id === p.id || item.paperNumber === p.paperNumber
        );
        const totalMarks = (p.questions || []).reduce((sum, q) => sum + Number(q.marks || 1), 0);
        const normalized = {
          id: p.id || `paper-${p.paperNumber}`,
          paperNumber: p.paperNumber,
          title: p.title,
          subtitle: p.subtitle,
          durationMinutes: Number(p.durationMinutes || 60),
          totalMarks,
          instructions: p.instructions || "",
          questions: p.questions || [],
          updatedAt: new Date().toISOString(),
        };
        if (idx >= 0) {
          draft.testSeriesPapers[idx] = normalized;
        } else {
          draft.testSeriesPapers.push(normalized);
        }
        return normalized;
      });

      return NextResponse.json({ paper: saved });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update Test Series." }, { status: 500 });
  }
}
