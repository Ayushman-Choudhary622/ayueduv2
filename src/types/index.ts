export type UserRole = "student" | "admin";
export type AccountStatus = "active" | "suspended" | "terminated";
export type TestSeriesAccessStatus = "not_applied" | "pending" | "approved" | "rejected";
export type QuestionType = "MCQ" | "Subjective";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type QuestionSource = "pyq" | "custom" | "test_series";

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
  testSeriesStatus: TestSeriesAccessStatus;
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
  testSeriesStatus: TestSeriesAccessStatus;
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
  paperNumber?: number;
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

export interface DynamicFormField {
  id: string;
  label: string;
  name: string;
  type: "text" | "email" | "tel" | "number" | "select" | "textarea";
  placeholder?: string;
  required: boolean;
  options?: string[];
  orderIndex: number;
}

export interface TestSeriesRegistration {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  formData: Record<string, string>;
  utrNumber: string;
  screenshotUrl?: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface TestSeriesPaper {
  id: string;
  paperNumber: 1 | 2;
  title: string;
  subtitle: string;
  durationMinutes: number;
  totalMarks: number;
  instructions: string;
  questions: Question[];
  updatedAt: string;
}

export interface TestSeriesAttempt {
  id: string;
  userId: string;
  paperId: string;
  paperNumber: number;
  answers: Record<string, string>;
  score: number;
  totalMarks: number;
  submittedAt: string;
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
  upvotes: string[]; // array of userIds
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
  upvotes: string[]; // array of userIds
  replies: DoubtReply[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string | "all";
  title: string;
  message: string;
  type: "announcement" | "test_series" | "doubt_reply" | "system";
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

export interface AppSettings {
  appName: string;
  tagline: string;
  logoUrl: string;
  splashBannerUrl: string;
  testSeriesBannerUrl: string;
  testSeriesTitle: string;
  testSeriesDescription: string;
  testSeriesOriginalPrice: number;
  testSeriesOfferPrice: number;
  upiId: string;
  upiQrUrl: string;
  dailyAiLimit: number;
  routinePlannerTitle: string;
  routinePlannerText: string;
  announcementBanner?: string;
  aiEnabled?: boolean;
  aiProviderMode?: "auto" | "groq" | "gemini";
  aiCustomInstruction?: string;
  registrationOpen?: boolean;
  testSeriesOpen?: boolean;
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
}

export interface DatabaseSchema {
  users: UserProfile[];
  settings: AppSettings;
  subjects: Subject[];
  chapters: Chapter[];
  questions: Question[];
  chapterProgress: ChapterProgress[];
  improvementBook: ImprovementItem[];
  testSeriesFormFields: DynamicFormField[];
  testSeriesRegistrations: TestSeriesRegistration[];
  testSeriesPapers: TestSeriesPaper[];
  testSeriesAttempts: TestSeriesAttempt[];
  doubts: DoubtPost[];
  notifications: AppNotification[];
  aiThreads: AiChatThread[];
  aiUsage: AiDailyUsage[];
}
