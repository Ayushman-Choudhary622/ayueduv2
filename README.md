# AyuEdu — Class 10 Board Exam Companion (PWA)

A modern, mobile-first **Progressive Web App (PWA)** for Class 10 CBSE Board Exam preparation with a full **Student App** and **Super Admin Panel**, built for **100% free-tier hosting (Vercel + Supabase + Groq/Gemini)**.

## Key Features

### Student App (`/`)
- **Next-Gen Light Theme & Tactile UX:** Soft glassmorphism surfaces, pastel Bento subject cards, smooth spring micro-interactions, gentle haptics, shimmer skeletons, and floating toast notifications.
- **Tab 1 — PYQs Bento Hub (2022–2026):** Live CBSE Board countdown, circular syllabus progress ring, Resume card, Today's Goal & Streak tracker, **7 subjects / 121 chapters / 8,538 PYQs** (lazy-loaded & IndexedDB-cached), chapter drill-down with search & filters (`All`, `In Progress`, `Weak Chapters`), full **KaTeX LaTeX/table/diagram** rendering, interactive MCQs, step-card CBSE Marking Key for Subjective questions, and tactile self-check rating.
- **Tab 2 — Custom Practice Arena:** Multi-chapter selection with `Important` badges, difficulty segmented control (`Easy`, `Medium`, `Hard`, `Mixed`), question count + time estimates (`10`, `20`, `30 Qs`), live timer, and summary scorecard.
- **Tab 3 — vAyu AI Tutor:** Groq fast-first → Gemini fallback vision tutor with camera scan preview, voice input (`Mic`), read-aloud (`Listen`), copy button, `<200KB` client image compression, daily query meter, and saved chat threads.
- **Tab 4 — High-Yield Short Notes (`public/notes/`):** Auto-indexed folder browser with distinct **Folder**, **PDF** (built-in reader modal + download), and **Image** (thumbnail + full-screen zoom + download) icons!
- **Tab 5 — Doubt Community:** Subject filters across all 7 subjects, search, image uploads, upvotes, replies, and automatic pinned vAyu AI solutions (respecting CMS AI settings).

### Adding Short Notes (PDFs & Images)
Simply upload your PDFs (`.pdf`) or images (`.png`, `.jpg`, `.jpeg`, `.webp`) into any folder inside:

```
public/notes/<Subject>/<Chapter>/
```

All 7 subject folders and 121 chapter subfolders are already created in GitHub! Every push to `main` automatically runs `scripts/build-notes-manifest.mjs` (`prebuild`) and updates the **Notes** tab on Vercel.

### Super Admin Panel (`/admin`)
- **Overview Dashboard:** Students, 24h active users, total PYQs, Short Notes file count, doubts, vAyu AI usage, and summary JSON backup.
- **Questions & CSV:** Server-paginated CRUD, chunked CSV/Excel import (500 rows/batch), full `.xlsx` export, and one-click **Sync Built-in 8,538 PYQs**.
- **Users:** Search, edit target %, bonus AI credits, reset progress, temporary passwords, suspend/reactivate, and permanent delete.
- **Doubts Moderation:** Pin, edit, remove images, or delete doubts/replies.
- **CMS & Push Notifications:** Branding, Board Exam Countdown date, daily question goal, AI provider routing/custom instructions, maintenance mode, and broadcast notifications.

## Quick Start

```bash
npm install
npm run dev
```

- **Production build:** `npm run build` (runs `prebuild` to refresh `src/data/notes-manifest.json` automatically).
