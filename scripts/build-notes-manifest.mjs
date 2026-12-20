import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const SEED_PATH = path.join(ROOT, "src/data/pyqs-seed.json");
const NOTES_DIR = path.join(ROOT, "public/notes");
const MANIFEST_PATH = path.join(ROOT, "src/data/notes-manifest.json");

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif"]);
const PDF_EXTS = new Set([".pdf"]);

function getFileType(ext) {
  const lower = ext.toLowerCase();
  if (PDF_EXTS.has(lower)) return "pdf";
  if (IMAGE_EXTS.has(lower)) return "image";
  if (lower === ".md" || lower === ".txt") return "text";
  return "file";
}

function sanitizeFolderName(name) {
  return String(name)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ensureScaffoldIfRequested() {
  const shouldScaffold = process.argv.includes("--scaffold");
  if (!shouldScaffold) return;
  if (!fs.existsSync(SEED_PATH)) {
    console.warn("pyqs-seed.json not found, skipping scaffold.");
    return;
  }

  const seed = JSON.parse(fs.readFileSync(SEED_PATH, "utf-8"));
  fs.mkdirSync(NOTES_DIR, { recursive: true });

  const readmePath = path.join(NOTES_DIR, "README.md");
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      [
        "# AyuEdu Short Notes Folder",
        "",
        "Drop your **PDFs** (`.pdf`) and **Images** (`.png`, `.jpg`, `.jpeg`, `.webp`) directly into any subject/chapter subfolder below!",
        "",
        "The AyuEdu app automatically scans `public/notes/` at build time (and live in local dev), detects folder hierarchy, and shows:",
        "- **Folder icons** for subjects & chapters",
        "- **PDF icon + built-in viewer/download** for `.pdf` files",
        "- **Image icon + thumbnail/zoom lightbox/download** for image files",
        "",
        "After adding files on GitHub and pushing to `main`, Vercel automatically rebuilds and updates the **Notes** tab in your app!",
        "",
      ].join("\n"),
      "utf-8"
    );
  }

  let createdDirs = 0;
  for (const subject of seed.subjects || []) {
    const subDirName = sanitizeFolderName(subject.name);
    const subDirPath = path.join(NOTES_DIR, subDirName);
    fs.mkdirSync(subDirPath, { recursive: true });

    const chapters = (seed.chapters || []).filter((c) => c.subjectId === subject.id);
    for (const ch of chapters) {
      const numPrefix = String(ch.chapterNumber).padStart(2, "0");
      const chDirName = sanitizeFolderName(`${numPrefix} - ${ch.name}`);
      const chDirPath = path.join(subDirPath, chDirName);
      if (!fs.existsSync(chDirPath)) {
        fs.mkdirSync(chDirPath, { recursive: true });
        createdDirs++;
      }
      const gitkeepPath = path.join(chDirPath, ".gitkeep");
      if (!fs.existsSync(gitkeepPath)) {
        fs.writeFileSync(gitkeepPath, "", "utf-8");
      }
    }
  }
  console.log(`Scaffolded notes folders cleanly (${createdDirs} new chapter folders created).`);
}

function scanDirRecursive(dirPath, relBase = "") {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name.toLowerCase() === "readme.md") continue;
    const fullPath = path.join(dirPath, entry.name);
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      const children = scanDirRecursive(fullPath, relPath);
      const totalFiles = children.reduce(
        (sum, c) => sum + (c.kind === "file" ? 1 : c.totalFiles || 0),
        0
      );
      const pdfCount = children.reduce(
        (sum, c) => sum + (c.kind === "file" ? (c.fileType === "pdf" ? 1 : 0) : c.pdfCount || 0),
        0
      );
      const imageCount = children.reduce(
        (sum, c) =>
          sum + (c.kind === "file" ? (c.fileType === "image" ? 1 : 0) : c.imageCount || 0),
        0
      );
      results.push({
        kind: "folder",
        name: entry.name,
        path: relPath,
        totalFiles,
        pdfCount,
        imageCount,
        children,
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      const ext = path.extname(entry.name);
      const urlPath =
        "/notes/" +
        relPath
          .split("/")
          .map((seg) => encodeURIComponent(seg))
          .join("/");
      results.push({
        kind: "file",
        name: entry.name,
        displayName: entry.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
        path: relPath,
        url: urlPath,
        ext: ext.toLowerCase(),
        fileType: getFileType(ext),
        sizeBytes: stat.size,
        updatedAt: stat.mtime.toISOString(),
      });
    }
  }

  return results.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  });
}

function buildManifest() {
  ensureScaffoldIfRequested();
  const subjects = scanDirRecursive(NOTES_DIR);
  const totalFiles = subjects.reduce(
    (sum, item) => sum + (item.kind === "file" ? 1 : item.totalFiles || 0),
    0
  );
  const totalFolders = subjects.filter((s) => s.kind === "folder").length;
  const manifest = {
    generatedAt: new Date().toISOString(),
    totalSubjects: totalFolders,
    totalFiles,
    items: subjects,
  };
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest), "utf-8");
  console.log(
    `Generated notes manifest: ${totalFolders} subject folders, ${totalFiles} files -> src/data/notes-manifest.json`
  );
}

buildManifest();
