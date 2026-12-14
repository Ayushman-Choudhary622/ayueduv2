-- ==============================================================================
-- AyuEdu — Initial Seed SQL for Supabase Free Tier
-- Run after supabase/schema.sql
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
  'Unlock 2 Full-Length Board-Level Probable Question Papers crafted from 2019-2025 CBSE trends, complete with timed exam mode & step-by-step Answer Keys.',
  100,
  21,
  'ayuedu@upi',
  '/images/upi-qr-demo.svg',
  25,
  'Smart Routine Planner',
  'Personalized daily study blocks based on your Improvement Book weak chapters and Class 10 board exam countdown are launching soon!',
  'Welcome to AyuEdu! Solve 2019-2024 Board PYQs & try vAyu AI for instant step-by-step doubts.'
) on conflict (id) do nothing;

insert into public.subjects (id, name, slug, description, icon_name, accent_color, order_index) values
  ('sub-math', 'Mathematics', 'mathematics', 'Real Numbers, Quadratics, Trigonometry, Triangles & Statistics', 'Calculator', '#2563eb', 1),
  ('sub-science', 'Science', 'science', 'Chemical Reactions, Life Processes, Electricity & Light', 'Atom', '#0284c7', 2),
  ('sub-sst', 'SST', 'sst', 'History, Geography, Political Science & Economics', 'Globe2', '#0ea5e9', 3),
  ('sub-english', 'English', 'english', 'First Flight, Footprints Without Feet, Grammar & Writing', 'BookOpenText', '#1d4ed8', 4),
  ('sub-sanskrit', 'Sanskrit', 'sanskrit', 'Shemushi Bhag-2, Vyakaranam & Patra Lekhanam', 'ScrollText', '#0369a1', 5),
  ('sub-ai', 'AI', 'ai', 'CBSE 417: AI Project Cycle, NLP, Computer Vision & Evaluation', 'Cpu', '#3b82f6', 6)
on conflict (id) do nothing;

insert into public.chapters (id, subject_id, name, chapter_number) values
  ('ch-math-1', 'sub-math', 'Real Numbers & Polynomials', 1),
  ('ch-math-2', 'sub-math', 'Quadratic Equations & AP', 2),
  ('ch-math-3', 'sub-math', 'Introduction to Trigonometry', 3),
  ('ch-math-4', 'sub-math', 'Triangles & Coordinate Geometry', 4),
  ('ch-sci-1', 'sub-science', 'Chemical Reactions & Equations', 1),
  ('ch-sci-2', 'sub-science', 'Life Processes & Control', 2),
  ('ch-sci-3', 'sub-science', 'Light — Reflection & Refraction', 3),
  ('ch-sci-4', 'sub-science', 'Electricity & Magnetic Effects', 4),
  ('ch-sst-1', 'sub-sst', 'Nationalism in Europe & India', 1),
  ('ch-sst-2', 'sub-sst', 'Resources, Agriculture & Power Sharing', 2),
  ('ch-sst-3', 'sub-sst', 'Sectors of Indian Economy & Money', 3),
  ('ch-eng-1', 'sub-english', 'First Flight — Prose & Poetry', 1),
  ('ch-eng-2', 'sub-english', 'Grammar & Analytical Paragraph', 2),
  ('ch-san-1', 'sub-sanskrit', 'Shemushi: Suchiparyavaranam & Buddhi', 1),
  ('ch-san-2', 'sub-sanskrit', 'Sanskrit Vyakaranam: Sandhi & Samasa', 2),
  ('ch-ai-1', 'sub-ai', 'AI Project Cycle & Ethics', 1),
  ('ch-ai-2', 'sub-ai', 'Natural Language Processing & Evaluation', 2)
on conflict (id) do nothing;

insert into public.test_series_form_fields (id, label, name, type, placeholder, required, options, order_index) values
  ('ff-1', 'Full Name (for Admit Card / Result)', 'student_name', 'text', 'Enter your full name', true, null, 1),
  ('ff-2', 'School Name', 'school_name', 'text', 'e.g., Delhi Public School', true, null, 2),
  ('ff-3', 'WhatsApp Number', 'whatsapp_number', 'tel', '10-digit mobile number', true, null, 3),
  ('ff-4', 'Target Board Percentage', 'target_score', 'select', null, true, '["95%+ Topper", "90%+ Distinction", "80%+ Merit", "Pass & Improve"]'::jsonb, 4)
on conflict (id) do nothing;
