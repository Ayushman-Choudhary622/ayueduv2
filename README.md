# AyuEdu — Class 10 Board Exam Preparation PWA

An all-in-one, mobile-first **Progressive Web App (PWA)** for Class 10 Board Exam preparation with a full **Student App** and **Super Admin Panel**, architected strictly for **100% free-tier hosting (no credit card required)**.

## Key Features

### Student App (`/`)
- **Animated Splash & Auth:** Liquid-blue glassmorphism UI, Login / Sign-Up (Name, Email, Phone, Password, Class 10 Board), automatic session persistence, and instant block for suspended/terminated accounts.
- **Global App Shell:** Slide-out Hamburger Drawer (**Edit Profile**, **Improvement Book**, **Routine Planner [Coming Soon]**, **Logout**, **Delete Account**), centered branding that turns into **Back Button + Screen Title** on inner screens, Notification Centre with unread badge, and 5-tab Bottom Navigation.
- **Tab 1 — PYQs (2019–Present):** 6 Class 10 subjects (**Mathematics, English, SST, Science, Sanskrit, AI**), chapter completion progress bars, persistent exact question index memory (DB + `localStorage`), interactive MCQs, Subjective "Reveal Answer" + "Got it Right / Wrong", Star bookmarking, and auto-sync to Improvement Book.
- **Tab 2 — Custom Practice:** Multi-chapter selection, Difficulty filter (Easy, Medium, Hard, Mixed), custom question count, interactive mechanics, and summary scorecard.
- **Tab 3 — vAyu AI Tutor:** ChatGPT-style Class 10 doubt solver with **Image Upload & Camera Capture** (auto-compressed `<200KB`), daily credit meter, and saved chat threads.
- **Tab 4 — Test Series (Manual UPI Workflow):** Dynamic offer card (`₹21` / ~~`₹100`~~), customizable registration form, Admin UPI QR + UTR & screenshot submission, Verification Pending screen, and **2 unlocked timed board-level probable papers** with viewable & downloadable Answer Keys upon Admin approval.
- **Tab 5 — Doubt Solving (Community Forum):** Subject filters, search, photo attachments, upvotes, replies, and **instant automatic pinned vAyu AI solution** on every new doubt.

### Super Admin Panel (`/admin`)
- **Overview Dashboard:** Total users, 24h active users, pending Test Series payments, total PYQs, community doubts, and vAyu AI daily/total usage.
- **Bulk CSV / Excel Uploader:** Download Sample `.csv` & `.xlsx` templates and bulk-import PYQs, Custom Practice questions, or Test Series papers (`SheetJS` + `PapaParse`), plus full manual Subject/Chapter/Question CRUD.
- **User Management:** Searchable student table with Edit Details, Set Temporary Password, Suspend/Activate, and Permanent Delete/Terminate.
- **Test Series & Payment Manager:** Review UTR & screenshots, one-click Approve/Reject with reason, Dynamic Registration Form Builder, and Probable Paper Editor.
- **Community Moderation:** Pin/unpin, edit, or delete any doubt post, image, user reply, or AI reply.
- **Dynamic App & CMS Settings:** Replace Logo, Splash Banner, Test Series Banner, UPI QR, Subject Icons, pricing, UPI ID, daily AI limit, Routine Planner text, and broadcast notifications.

## Quick Start (Works Immediately Out of the Box)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`:
- **Demo Student:** `student@ayuedu.com` / `Student@123` (or create a new account via Sign Up)
- **Super Admin (`/admin`):** `admin@ayuedu.com` / `Admin@123`

## Zero-Cost Production Deployment (Vercel/Netlify + Supabase + Gemini)
1. Create a free Supabase project (no credit card) and run `supabase/schema.sql` then `supabase/seed.sql` in the SQL Editor.
2. Create a free Gemini API key at Google AI Studio (`GEMINI_API_KEY`) or Groq Console (`GROQ_API_KEY`).
3. Copy `.env.example` to `.env.local` (or set Environment Variables in Vercel/Netlify) and deploy!
