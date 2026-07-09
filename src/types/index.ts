export type ChapterStatus = "not_started" | "in_progress" | "completed";
export type IndexStatus = "pending" | "indexed" | "failed";
export type QuizDifficulty = "easy" | "medium" | "hard";
export type QuizQuestionType = "single_choice" | "true_false";

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  password?: string;
  faceTemplate?: number[];
}

export interface KnowledgeDocument {
  id: string;
  fileName: string;
  fileType: string;
  uploadedAt?: string;
  uploaded_at?: string;
  chunkCount: number;
  indexStatus: IndexStatus;
  summary: string;
  content?: string;
}

export interface OutlineNode {
  id: string;
  title: string;
  level: "chapter" | "section";
  parentId?: string;
  parent_id?: string;
  summary: string;
  description?: string;
}

export interface ChapterContent {
  chapterId: string;
  title: string;
  summary: string;
  highlights: string[];
  pages: Array<{
    heading: string;
    content: string;
  }>;
  source?: "deepseek" | "fallback";
}

export interface ProgressRecord {
  chapterId: string;
  title: string;
  status: ChapterStatus;
  updatedAt: string;
  lastOpenedAt?: string;
}

export interface QuizQuestion {
  id: string;
  chapterId: string;
  chapter_id?: string;
  difficulty: QuizDifficulty;
  type: QuizQuestionType;
  stem: string;
  options: string[];
  answer: string;
  explanation: string;
}

export interface QuizSubmitResult {
  score: number;
  total: number;
  correctCount: number;
  wrongQuestions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  chapterId: string;
  title: string;
  score: number;
  total: number;
  elapsedSeconds: number;
  createdAt: string;
  wrongQuestionIds: string[];
}

export interface MistakeItem {
  questionId: string;
  chapterId: string;
  chapterTitle: string;
  difficulty: QuizDifficulty;
  questionSnapshot?: QuizQuestion;
  wrongCount: number;
  correctCount: number;
  latestAccuracy: number;
}

export interface TestReport {
  id: string;
  title: string;
  type: "unit" | "system" | "summary";
  passRate: string;
  updatedAt: string;
  description: string;
}

export interface VoiceCommandResult {
  transcript: string;
  reply: string;
  targetRoute?: string;
}
