-- ==============================================================================
-- AyuEdu — Initial Seed SQL for Supabase Free Tier
-- Run after supabase/schema.sql
-- Note: On first launch, the Next.js server auto-seeds all 7 subjects,
-- 121 chapters, and 8,538 Board PYQs from src/data/pyqs-seed.json.
-- ==============================================================================

insert into public.app_settings (
  id, app_name, tagline, logo_url, splash_banner_url, test_series_banner_url,
  test_series_title, test_series_description, test_series_original_price, test_series_offer_price,
  upi_id, upi_qr_url, daily_ai_limit, routine_planner_title, routine_planner_text, announcement_banner
) values (
  'default',
  'AyuEdu',
  'Class 10 Board Mastery',
  '/images/ayuedu-logo.svg',
  '/images/test-series-banner.svg',
  '/images/test-series-banner.svg',
  'Class 10 Board-Level Probable Test Series',
  'Unlock 2 Full-Length Board-Level Probable Question Papers crafted from 2022-2026 CBSE trends, complete with timed exam mode & step-by-step Answer Keys.',
  100,
  21,
  'ayuedu@upi',
  '/images/upi-qr-demo.svg',
  25,
  'Smart Routine Planner',
  'Personalized daily study blocks based on your Improvement Book weak chapters and Class 10 board exam countdown are launching soon!',
  'Welcome to AyuEdu! Solve 8,538 Board PYQs & try vAyu AI for instant step-by-step doubts.'
) on conflict (id) do nothing;

insert into public.subjects (id, name, slug, description, icon_name, accent_color, order_index) values
  ('sub-math-standard', 'Mathematics Standard', 'mathematics-standard', 'Real Numbers, Polynomials, Quadratics, Trigonometry, Circles & Statistics', 'Calculator', '#2563eb', 1),
  ('sub-math-basic', 'Mathematics Basic', 'mathematics-basic', 'Class 10 Basic Maths: Core Concepts, Algebra, Geometry & Mensuration', 'Calculator', '#1d4ed8', 2),
  ('sub-science', 'Science', 'science', 'Chemical Reactions, Acids & Bases, Life Processes, Electricity & Light', 'Atom', '#0284c7', 3),
  ('sub-sst', 'Social Science', 'social-science', 'History, Geography, Political Science & Economics', 'Globe2', '#0ea5e9', 4),
  ('sub-english', 'English', 'english', 'First Flight, Footprints Without Feet, Grammar & Extracts', 'BookOpenText', '#4f46e5', 5),
  ('sub-sanskrit', 'Sanskrit', 'sanskrit', 'Shemushi Bhag-2, Vyakaranam, Apatitha & Rachanatmakam Karyam', 'ScrollText', '#0369a1', 6),
  ('sub-ai', 'Artificial Intelligence', 'artificial-intelligence', 'CBSE 417: AI Project Cycle, NLP, Computer Vision & Model Evaluation', 'Cpu', '#3b82f6', 7)
on conflict (id) do nothing;

insert into public.test_series_form_fields (id, label, name, type, placeholder, required, options, order_index) values
  ('ff-1', 'Full Name (for Admit Card / Result)', 'student_name', 'text', 'Enter your full name', true, null, 1),
  ('ff-2', 'School Name', 'school_name', 'text', 'e.g., Delhi Public School', true, null, 2),
  ('ff-3', 'WhatsApp Number', 'whatsapp_number', 'tel', '10-digit mobile number', true, null, 3),
  ('ff-4', 'Target Board Percentage', 'target_score', 'select', null, true, '["95%+ Topper", "90%+ Distinction", "80%+ Merit", "Pass & Improve"]'::jsonb, 4)
on conflict (id) do nothing;
