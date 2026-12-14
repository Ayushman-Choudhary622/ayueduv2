-- ==============================================================================
-- AyuEdu — Supabase PostgreSQL Schema & Row Level Security (Free Tier)
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard)
-- ==============================================================================

-- 1. Profiles
create table if not exists public.profiles (
  id text primary key,
  auth_uid text unique,
  full_name text not null,
  email text unique not null,
  phone text not null default '',
  password_hash text not null default '',
  board text not null default 'CBSE',
  role text not null default 'student' check (role in ('student', 'admin')),
  avatar_url text,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'terminated')),
  test_series_status text not null default 'not_applied' check (test_series_status in ('not_applied', 'pending', 'approved', 'rejected')),
  bonus_ai_credits integer not null default 0,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

-- 2. Dynamic App & CMS Settings (Single-row config id = 'default')
create table if not exists public.app_settings (
  id text primary key default 'default',
  app_name text not null default 'AyuEdu',
  tagline text not null default 'Class 10 Board Mastery',
  logo_url text not null default '/images/ayuedu-logo.svg',
  splash_banner_url text not null default '/images/test-series-banner.svg',
  test_series_banner_url text not null default '/images/test-series-banner.svg',
  test_series_title text not null default 'Class 10 Board-Level Probable Test Series',
  test_series_description text not null default '2 Full-Length Board-Level Probable Question Papers with step-by-step Answer Keys & Marking Schemes.',
  test_series_original_price integer not null default 100,
  test_series_offer_price integer not null default 21,
  upi_id text not null default 'ayuedu@upi',
  upi_qr_url text not null default '/images/upi-qr-demo.svg',
  daily_ai_limit integer not null default 25,
  routine_planner_title text not null default 'Smart Routine Planner',
  routine_planner_text text not null default 'AI-powered daily study schedule tailored to your Class 10 weak chapters & board exam dates is launching soon!',
  announcement_banner text,
  ai_enabled boolean not null default true,
  ai_provider_mode text not null default 'auto',
  ai_custom_instruction text not null default '',
  registration_open boolean not null default true,
  test_series_open boolean not null default true,
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'AyuEdu is undergoing quick scheduled maintenance. We will be back shortly!',
  updated_at timestamptz not null default now()
);

-- 3. Subjects & Chapters
create table if not exists public.subjects (
  id text primary key,
  name text not null,
  slug text unique not null,
  description text not null default '',
  icon_name text not null default 'BookOpen',
  icon_url text,
  accent_color text not null default '#2563eb',
  order_index integer not null default 0
);

create table if not exists public.chapters (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  name text not null,
  chapter_number integer not null default 1,
  description text
);

-- 4. Questions (PYQs & Custom Practice)
create table if not exists public.questions (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  chapter_id text not null references public.chapters(id) on delete cascade,
  year integer not null default 2026,
  year_label text,
  marks numeric(4,1) not null default 1,
  type text not null check (type in ('MCQ', 'Subjective')),
  difficulty text not null default 'Medium' check (difficulty in ('Easy', 'Medium', 'Hard')),
  source text not null default 'pyq' check (source in ('pyq', 'custom', 'test_series')),
  paper_number integer,
  question_text text not null,
  image_url text,
  option_a text,
  option_b text,
  option_c text,
  option_d text,
  correct_answer text not null,
  explanation text not null default '',
  created_at timestamptz not null default now()
);

-- 5. Persistent Progress Memory (per user per chapter)
create table if not exists public.chapter_progress (
  user_id text not null references public.profiles(id) on delete cascade,
  chapter_id text not null references public.chapters(id) on delete cascade,
  current_index integer not null default 0,
  solved_ids jsonb not null default '[]'::jsonb,
  correct_ids jsonb not null default '[]'::jsonb,
  wrong_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

-- 6. Improvement Book
create table if not exists public.improvement_book (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  question_id text not null,
  reason text not null check (reason in ('wrong', 'starred', 'both')),
  mastered boolean not null default false,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);

-- 7. Dynamic Test Series Registration Form Builder
create table if not exists public.test_series_form_fields (
  id text primary key,
  label text not null,
  name text not null,
  type text not null check (type in ('text', 'email', 'tel', 'number', 'select', 'textarea')),
  placeholder text,
  required boolean not null default true,
  options jsonb,
  order_index integer not null default 0
);

-- 8. Test Series Registrations & Payments
create table if not exists public.test_series_registrations (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  user_name text not null,
  user_email text not null,
  user_phone text not null,
  form_data jsonb not null default '{}'::jsonb,
  utr_number text not null,
  screenshot_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 9. Test Series Papers & Attempts
create table if not exists public.test_series_papers (
  id text primary key,
  paper_number integer unique not null check (paper_number in (1, 2)),
  title text not null,
  subtitle text not null default '',
  duration_minutes integer not null default 90,
  total_marks integer not null default 40,
  instructions text not null default '',
  questions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.test_series_attempts (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  paper_id text not null references public.test_series_papers(id) on delete cascade,
  paper_number integer not null,
  answers jsonb not null default '{}'::jsonb,
  score integer not null default 0,
  total_marks integer not null default 0,
  submitted_at timestamptz not null default now()
);

-- 10. Community Doubt Forum
create table if not exists public.doubts (
  id text primary key,
  author_id text not null,
  author_name text not null,
  author_avatar text,
  subject text not null,
  title text not null,
  description text not null,
  image_url text,
  is_pinned boolean not null default false,
  upvotes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.doubt_replies (
  id text primary key,
  doubt_id text not null references public.doubts(id) on delete cascade,
  author_id text not null,
  author_name text not null,
  author_avatar text,
  is_ai boolean not null default false,
  is_pinned boolean not null default false,
  content text not null,
  image_url text,
  upvotes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 11. Notifications
create table if not exists public.notifications (
  id text primary key,
  user_id text not null default 'all',
  title text not null,
  message text not null,
  type text not null check (type in ('announcement', 'test_series', 'doubt_reply', 'system')),
  read_by jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 12. vAyu AI Chat Threads & Daily Usage Quotas
create table if not exists public.ai_threads (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  title text not null,
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  user_id text not null references public.profiles(id) on delete cascade,
  usage_date text not null,
  query_count integer not null default 0,
  primary key (user_id, usage_date)
);

-- 13. Useful Indexes for Free-Tier Query Speed
create index if not exists idx_questions_subject_chapter on public.questions(subject_id, chapter_id);
create index if not exists idx_questions_source on public.questions(source);
create index if not exists idx_doubts_subject on public.doubts(subject);
create index if not exists idx_doubt_replies_doubt on public.doubt_replies(doubt_id);
create index if not exists idx_notifications_user on public.notifications(user_id);

-- 14. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.questions enable row level security;
alter table public.chapter_progress enable row level security;
alter table public.improvement_book enable row level security;
alter table public.test_series_form_fields enable row level security;
alter table public.test_series_registrations enable row level security;
alter table public.test_series_papers enable row level security;
alter table public.test_series_attempts enable row level security;
alter table public.doubts enable row level security;
alter table public.doubt_replies enable row level security;
alter table public.notifications enable row level security;
alter table public.ai_threads enable row level security;
alter table public.ai_usage enable row level security;

-- Public read policies for static/catalog tables
drop policy if exists "Public read settings" on public.app_settings;
create policy "Public read settings" on public.app_settings for select using (true);
drop policy if exists "Public read subjects" on public.subjects;
create policy "Public read subjects" on public.subjects for select using (true);
drop policy if exists "Public read chapters" on public.chapters;
create policy "Public read chapters" on public.chapters for select using (true);
drop policy if exists "Public read questions" on public.questions;
create policy "Public read questions" on public.questions for select using (true);
drop policy if exists "Public read form fields" on public.test_series_form_fields;
create policy "Public read form fields" on public.test_series_form_fields for select using (true);

-- Storage bucket for compressed <200KB WebP/JPEG uploads
insert into storage.buckets (id, name, public)
values ('ayuedu-media', 'ayuedu-media', true)
on conflict (id) do nothing;

drop policy if exists "Public read ayuedu media" on storage.objects;
create policy "Public read ayuedu media" on storage.objects
for select using (bucket_id = 'ayuedu-media');

-- Ensure service_role has full access to all tables
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Safe migration for existing databases
alter table if exists public.questions add column if not exists year_label text;
alter table if exists public.questions alter column marks type numeric(4,1);
