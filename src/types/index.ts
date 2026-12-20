export type UserRole = "student" | "admin";
export type AccountStatus = "active" | "suspended" | "terminated";
export type QuestionType = "MCQ" | "Subjective";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type QuestionSource = "pyq" | "custom";

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  board: string;
  role: UserRole;
  avatarUrl?: string;
  accountStatus: AccountStatus;
  targetPercentage?: string;
  bonusAiCredits?: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface SafeUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  board: string;
  role: UserRole;
  avatarUrl?: string;
  accountStatus: AccountStatus;
  targetPercentage?: string;
  bonusAiCredits?: number;
  createdAt: string;
  lastActiveAt: string;
}

export interface Subject {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconName: string;
  iconUrl?: string;
  accentColor: string;
  orderIndex: number;
}

export interface Chapter {
  id: string;
  subjectId: string;
  name: string;
  chapterNumber: number;
  description?: string;
}

export interface Question {
  id: string;
  subjectId: string;
  chapterId: string;
  subjectName?: string;
  chapterName?: string;
  year: number;
  yearLabel?: string;
  marks: number;
  type: QuestionType;
  difficulty: DifficultyLevel;
  source: QuestionSource;
  questionText: string;
  imageUrl?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer: string; // For MCQ: 'A' | 'B' | 'C' | 'D'; For Subjective: model answer
  explanation: string; // Detailed explanation / CBSE marking scheme
  createdAt: string;
}

export interface ChapterProgress {
  userId: string;
  chapterId: string;
  currentIndex: number;
  solvedIds: string[];
  correctIds: string[];
  wrongIds: string[];
  updatedAt: string;
}

export interface ImprovementItem {
  id: string;
  userId: string;
  questionId: string;
  reason: "wrong" | "starred" | "both";
  mastered: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface DoubtReply {
  id: string;
  doubtId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  isAi: boolean;
  isPinned: boolean;
  content: string;
  imageUrl?: string;
  upvotes: string[];
  createdAt: string;
}

export interface DoubtPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  subject: string;
  title: string;
  description: string;
  imageUrl?: string;
  isPinned: boolean;
  upvotes: string[];
  replies: DoubtReply[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string | "all";
  title: string;
  message: string;
  type: "announcement" | "doubt_reply" | "system";
  readBy: string[];
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  createdAt: string;
}

export interface AiChatThread {
  id: string;
  userId: string;
  title: string;
  messages: AiChatMessage[];
  updatedAt: string;
}

export interface AiDailyUsage {
  userId: string;
  date: string; // YYYY-MM-DD
  count: number;
}

export interface NoteAccessRule {
  isPublic: boolean;
  allowedUserIds: string[];
  hidden?: boolean;
}

export type NotesAccessConfig = Record<string, NoteAccessRule>;

export interface AppSettings {
  appName: string;
  tagline: string;
  logoUrl: string;
  splashBannerUrl: string;
  dailyAiLimit: number;
  dailyGoalTarget?: number;
  boardExamDate?: string; // ISO YYYY-MM-DD for countdown card
  notesAccessConfig?: NotesAccessConfig;
  routinePlannerTitle: string;
  routinePlannerText: string;
  announcementBanner?: string;
  aiEnabled?: boolean;
  aiProviderMode?: "auto" | "groq" | "gemini";
  aiCustomInstruction?: string;
  registrationOpen?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  updatedAt: string;
}

export interface ChapterQuestionCounts {
  total: number;
  mcq: number;
  subjective: number;
  easy: number;
  medium: number;
  hard: number;
  latestYear?: number;
}

export interface NotesFileItem {
  kind: "file";
  name: string;
  displayName: string;
  path: string;
  url: string;
  ext: string;
  fileType: "pdf" | "image" | "text" | "file";
  sizeBytes: number;
  updatedAt: string;
}

export interface NotesFolderItem {
  kind: "folder";
  name: string;
  path: string;
  totalFiles: number;
  pdfCount: number;
  imageCount: number;
  children: NotesItem[];
}

export type NotesItem = NotesFolderItem | NotesFileItem;

export interface NotesManifest {
  generatedAt: string;
  totalSubjects: number;
  totalFiles: number;
  items: NotesItem[];
}

export interface DatabaseSchema {
  users: UserProfile[];
  settings: AppSettings;
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  chapterProgress: ChapterProgress[];
  improvementBook: ImprovementItem[];
  doubts: DoubtPost[];
  notifications: AppNotification[];
  aiThreads: AiChatThread[];
  aiUsage: AiDailyUsage[];
}
