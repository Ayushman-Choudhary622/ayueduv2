-- ==============================================================================
-- AyuEdu — Initial Seed SQL for Supabase Free Tier
-- Run after supabase/schema.sql
-- Note: On first launch, the Next.js server auto-seeds all 7 subjects,
-- 121 chapters, and 8,538 Board PYQs from src/data/pyqs-seed.json.
-- ==============================================================================

insert into public.app_settings (
  id, app_name, tagline, logo_url, splash_banner_url,
  daily_ai_limit, daily_goal_target, board_exam_date,
  routine_planner_title, routine_planner_text, announcement_banner
) values (
  'default',
  'AyuEdu',
  'Class 10 Board Mastery',
  '/images/ayuedu-logo.svg',
  '',
  25,
  10,
  '2027-02-15',
  'Smart Routine Planner',
  'Personalized daily study blocks based on your Improvement Book weak chapters and Class 10 board exam countdown are launching soon!',
  'Welcome to AyuEdu! Solve 8,538 Board PYQs, browse Short Notes & try vAyu AI.'
) on conflict (id) do nothing;

insert into public.subjects (id, name, slug, description, icon_name, accent_color, order_index) values
  ('sub-math-standard', 'Mathematics Standard', 'mathematics-standard', 'Real Numbers, Polynomials, Quadratics, Trigonometry, Circles & Statistics', 'Calculator', '#2563eb', 1),
  ('sub-math-basic', 'Mathematics Basic', 'mathematics-basic', 'Class 10 Basic Maths: Core Concepts, Algebra, Geometry & Mensuration', 'Calculator', '#1d4ed8', 2),
  ('sub-science', 'Science', 'science', 'Chemical Reactions, Acids & Bases, Life Processes, Electricity & Light', 'Atom', '#10b981', 3),
  ('sub-sst', 'Social Science', 'social-science', 'History, Geography, Political Science & Economics', 'Globe2', '#f59e0b', 4),
  ('sub-english', 'English', 'english', 'First Flight, Footprints Without Feet, Grammar & Extracts', 'BookOpenText', '#8b5cf6', 5),
  ('sub-sanskrit', 'Sanskrit', 'sanskrit', 'Shemushi Bhag-2, Vyakaranam, Apatitha & Rachanatmakam Karyam', 'ScrollText', '#ec4899', 6),
  ('sub-ai', 'Artificial Intelligence', 'artificial-intelligence', 'CBSE 417: AI Project Cycle, NLP, Computer Vision & Model Evaluation', 'Cpu', '#0ea5e9', 7)
on conflict (id) do nothing;
