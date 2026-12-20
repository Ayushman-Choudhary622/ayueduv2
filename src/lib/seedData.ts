import bcrypt from "bcryptjs";
import type { DatabaseSchema, Question, Subject, Chapter } from "@/types";
import pyqsSeed from "@/data/pyqs-seed.json";

export function getBuiltinPyqBank(): {
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
} {
  return {
    subjects: (pyqsSeed.subjects as Subject[]).map((s) => ({ ...s })),
    chapters: (pyqsSeed.chapters as Chapter[]).map((c) => ({ ...c })),
    questions: (pyqsSeed.questions as Question[]).map((q) => ({
      ...q,
      source: q.source === "custom" ? "custom" : "pyq",
    })),
  };
}

export function createInitialSeedData(): DatabaseSchema {
  const adminEmail = process.env.ADMIN_EMAIL || "admin";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin";
  const now = new Date().toISOString();

  const adminHash = bcrypt.hashSync(adminPassword, 8);
  const studentHash = bcrypt.hashSync("Student@123", 8);

  const bank = getBuiltinPyqBank();

  return {
    users: [
      {
        id: "user-admin-1",
        fullName: "AyuEdu Super Admin",
        email: adminEmail,
        phone: "9999999999",
        passwordHash: adminHash,
        board: "CBSE",
        role: "admin",
        accountStatus: "active",
        targetPercentage: "100%",
        createdAt: now,
        lastActiveAt: now,
      },
      {
        id: "user-student-1",
        fullName: "Aarav Sharma",
        email: "student@ayuedu.com",
        phone: "9876543210",
        passwordHash: studentHash,
        board: "CBSE",
        role: "student",
        accountStatus: "active",
        targetPercentage: "95%+",
        createdAt: now,
        lastActiveAt: now,
      },
    ],
    settings: {
      appName: "AyuEdu",
      tagline: "Class 10 Board Mastery",
      logoUrl: "/images/ayuedu-logo.svg",
      splashBannerUrl: "",
      dailyAiLimit: 25,
      dailyGoalTarget: 10,
      boardExamDate: "2027-02-15",
      notesAccessConfig: {},
      routinePlannerTitle: "Smart Routine Planner",
      routinePlannerText:
        "Personalized daily study blocks based on your Improvement Book weak chapters and Class 10 board exam countdown are launching soon!",
      announcementBanner:
        "Welcome to AyuEdu! Practice 8,538 Board PYQs, browse Short Notes & ask vAyu AI.",
      aiEnabled: true,
      aiProviderMode: "auto",
      aiCustomInstruction: "",
      registrationOpen: true,
      maintenanceMode: false,
      maintenanceMessage:
        "AyuEdu is undergoing quick scheduled maintenance. We will be back shortly!",
      updatedAt: now,
    },
    subjects: bank.subjects,
    chapters: bank.chapters,
    questions: bank.questions,
    chapterProgress: [],
    improvementBook: [],
    doubts: [
      {
        id: "doubt-1",
        authorId: "user-student-1",
        authorName: "Aarav Sharma",
        subject: "Mathematics Standard",
        title: "How to remember sin/cos values and prove (sec A + tan A)(1 - sin A) = cos A?",
        description:
          "I always get confused in Class 10 Trigonometry identities when sec and tan appear together. Can someone show the cleanest board-exam steps?",
        isPinned: true,
        upvotes: ["user-student-1"],
        replies: [
          {
            id: "reply-ai-1",
            doubtId: "doubt-1",
            authorId: "vayu-ai",
            authorName: "vAyu AI (Verified Tutor)",
            isAi: true,
            isPinned: true,
            content:
              "**Golden Rule for Board Trigonometry Proofs:** Convert everything into `sin A` and `cos A`!\n\n**Step-by-Step Solution:**\n1. Start with LHS: $(\\sec A + \\tan A)(1 - \\sin A)$\n2. Rewrite $\\sec A = \\frac{1}{\\cos A}$ and $\\tan A = \\frac{\\sin A}{\\cos A}$\n3. Combine over $\\cos A$: $\\frac{1 + \\sin A}{\\cos A}(1 - \\sin A)$\n4. Use $(a+b)(a-b) = a^2 - b^2$: $\\frac{1 - \\sin^2 A}{\\cos A} = \\frac{\\cos^2 A}{\\cos A} = \\cos A = \\text{RHS}$\n\n*Tip:* Always write the identity $\\sin^2 A + \\cos^2 A = 1$ in brackets on the right for full marks!",
            upvotes: ["user-student-1"],
            createdAt: now,
          },
        ],
        createdAt: now,
      },
      {
        id: "doubt-2",
        authorId: "user-student-1",
        authorName: "Aarav Sharma",
        subject: "Science",
        title: "Difference between Convex Mirror and Concave Mirror sign convention?",
        description:
          "In numericals from Light chapter, I keep mixing up the sign of focal length f and image distance v. Any easy trick?",
        isPinned: false,
        upvotes: [],
        replies: [
          {
            id: "reply-ai-2",
            doubtId: "doubt-2",
            authorId: "vayu-ai",
            authorName: "vAyu AI (Verified Tutor)",
            isAi: true,
            isPinned: true,
            content:
              "**Quick New Cartesian Sign Trick for Class 10:**\n\n- **Object distance ($u$):** ALWAYS **negative ($-$)** for both mirrors and lenses.\n- **Concave Mirror ($f$):** Focus is in front (left), so $f$ is **negative ($-$)**.\n- **Convex Mirror ($f$):** Focus is behind (right), so $f$ is **positive ($+$)**.\n- **Image distance ($v$):** Real & Inverted → $v < 0$; Virtual & Erect → $v > 0$.\n\n*Memory hook:* **ConCAVE** = **Negative** (like going into a cave!).",
            upvotes: [],
            createdAt: now,
          },
        ],
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: "notif-1",
        userId: "all",
        title: "Welcome to AyuEdu Class 10!",
        message:
          "8,538 Board PYQs (2022–2026) across all 7 subjects, Short Notes folders, and vAyu AI Tutor are live!",
        type: "announcement",
        readBy: [],
        createdAt: now,
      },
    ],
    aiThreads: [],
    aiUsage: [],
  };
}
