import fs from "fs";
import path from "path";
import XLSX from "xlsx";

const DEFAULT_XLSX =
  "C:/Users/Ayushman/.gemini/antigravity/brain/da2fe9b1-eef9-4f22-a7f4-5844af3fd42a/.user_uploaded/media_1797288635579_a44bbfd1.xlsx";

const inputPath = process.argv[2] || DEFAULT_XLSX;
const outPath = path.resolve(process.cwd(), "src/data/pyqs-seed.json");

const SUBJECT_META = {
  "Mathematics Standard": {
    id: "sub-math-standard",
    slug: "mathematics-standard",
    description: "Real Numbers, Polynomials, Quadratics, Trigonometry, Circles & Statistics",
    iconName: "Calculator",
    accentColor: "#2563eb",
    orderIndex: 1,
  },
  "Mathematics Basic": {
    id: "sub-math-basic",
    slug: "mathematics-basic",
    description: "Class 10 Basic Maths: Core Concepts, Algebra, Geometry & Mensuration",
    iconName: "Calculator",
    accentColor: "#1d4ed8",
    orderIndex: 2,
  },
  Science: {
    id: "sub-science",
    slug: "science",
    description: "Chemical Reactions, Acids & Bases, Life Processes, Electricity & Light",
    iconName: "Atom",
    accentColor: "#0284c7",
    orderIndex: 3,
  },
  "Social Science": {
    id: "sub-sst",
    slug: "social-science",
    description: "History, Geography, Political Science & Economics",
    iconName: "Globe2",
    accentColor: "#0ea5e9",
    orderIndex: 4,
  },
  English: {
    id: "sub-english",
    slug: "english",
    description: "First Flight, Footprints Without Feet, Grammar & Extracts",
    iconName: "BookOpenText",
    accentColor: "#4f46e5",
    orderIndex: 5,
  },
  Sanskrit: {
    id: "sub-sanskrit",
    slug: "sanskrit",
    description: "Shemushi Bhag-2, Vyakaranam, Apatitha & Rachanatmakam Karyam",
    iconName: "ScrollText",
    accentColor: "#0369a1",
    orderIndex: 6,
  },
  "Artificial Intelligence": {
    id: "sub-ai",
    slug: "artificial-intelligence",
    description: "CBSE 417: AI Project Cycle, NLP, Computer Vision & Model Evaluation",
    iconName: "Cpu",
    accentColor: "#3b82f6",
    orderIndex: 7,
  },
};

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeText(val) {
  return String(val ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
}

const wb = XLSX.readFile(inputPath);
const sheetName = wb.SheetNames.includes("Questions") ? "Questions" : wb.SheetNames[0];
const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "" });

const subjectsMap = new Map();
const chaptersMap = new Map(); // key: `${subjectId}::${chapterName}`
const chapterCountBySub = new Map();
const questions = [];

const baseTimeMs = new Date("2026-01-01T00:00:00.000Z").getTime();

for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  const subjectName = normalizeText(r.subject);
  const chapterName = normalizeText(r.chapter);
  const questionText = normalizeText(r.question_text);
  if (!subjectName || !chapterName || !questionText) continue;

  let subject = subjectsMap.get(subjectName);
  if (!subject) {
    const meta = SUBJECT_META[subjectName];
    subject = {
      id: meta?.id || `sub-${slugify(subjectName) || subjectsMap.size + 1}`,
      name: subjectName,
      slug: meta?.slug || slugify(subjectName),
      description: meta?.description || `Class 10 ${subjectName} Board PYQs`,
      iconName: meta?.iconName || "BookOpen",
      accentColor: meta?.accentColor || "#2563eb",
      orderIndex: meta?.orderIndex || subjectsMap.size + 1,
    };
    subjectsMap.set(subjectName, subject);
  }

  const chKey = `${subject.id}::${chapterName}`;
  let chapter = chaptersMap.get(chKey);
  if (!chapter) {
    const nextNum = (chapterCountBySub.get(subject.id) || 0) + 1;
    chapterCountBySub.set(subject.id, nextNum);
    const chSlug = slugify(chapterName);
    chapter = {
      id: `ch-${subject.id.replace(/^sub-/, "")}-${nextNum}${chSlug ? "-" + chSlug.slice(0, 24) : ""}`,
      subjectId: subject.id,
      name: chapterName,
      chapterNumber: nextNum,
    };
    chaptersMap.set(chKey, chapter);
  }

  const yearRaw = normalizeText(r.year);
  const yearMatch = yearRaw.match(/\b(20\d{2}|19\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 2026;

  const rawType = normalizeText(r.type).toLowerCase();
  const type = rawType.includes("sub") ? "Subjective" : "MCQ";

  const rawDiff = normalizeText(r.difficulty).toLowerCase();
  const difficulty = rawDiff.includes("easy")
    ? "Easy"
    : rawDiff.includes("hard")
    ? "Hard"
    : "Medium";

  const marksNum = Number(r.marks);
  const marks = Number.isFinite(marksNum) && marksNum > 0 ? marksNum : type === "MCQ" ? 1 : 3;

  const imageUrl = normalizeText(r.image_url) || undefined;
  const optionA = normalizeText(r.option_a) || undefined;
  const optionB = normalizeText(r.option_b) || undefined;
  const optionC = normalizeText(r.option_c) || undefined;
  const optionD = normalizeText(r.option_d) || undefined;
  const correctAnswer = normalizeText(r.correct_answer);
  const explanation = normalizeText(r.explanation);

  const q = {
    id: `pyq-${String(questions.length + 1).padStart(4, "0")}`,
    subjectId: subject.id,
    chapterId: chapter.id,
    year,
    ...(yearRaw && yearRaw !== String(year) ? { yearLabel: yearRaw } : {}),
    marks,
    type,
    difficulty,
    source: "pyq",
    questionText,
    ...(imageUrl ? { imageUrl } : {}),
    ...(optionA ? { optionA } : {}),
    ...(optionB ? { optionB } : {}),
    ...(optionC ? { optionC } : {}),
    ...(optionD ? { optionD } : {}),
    correctAnswer,
    explanation,
    createdAt: new Date(baseTimeMs + questions.length * 1000).toISOString(),
  };

  questions.push(q);
}

const subjects = [...subjectsMap.values()].sort((a, b) => a.orderIndex - b.orderIndex);
const chapters = [...chaptersMap.values()];

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ subjects, chapters, questions }), "utf-8");

console.log(
  `Wrote ${outPath}: ${subjects.length} subjects, ${chapters.length} chapters, ${questions.length} questions (${(
    fs.statSync(outPath).size /
    1024 /
    1024
  ).toFixed(2)} MB)`
);
