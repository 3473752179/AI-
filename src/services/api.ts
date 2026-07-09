import type { ChapterContent, KnowledgeDocument, OutlineNode, QuizDifficulty, QuizQuestion, QuizSubmitResult, UserProfile, VoiceCommandResult } from "@/types";

const API_BASE = "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
    ...init,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `请求失败: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  async register(username: string, displayName: string, password: string) {
    return request<{ success: boolean; user: UserProfile }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, display_name: displayName, password }),
    });
  },
  async login(username: string, password: string) {
    return request<{ success: boolean; user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  async registerFace(userId: string, imageBase64: string, previousImageBase64?: string) {
    return request<{ success: boolean; message: string; vectorSize: number }>("/api/auth/face/register", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, image_base64: imageBase64, previous_image_base64: previousImageBase64 ?? null }),
    });
  },
  async loginFace(imageBase64: string, previousImageBase64?: string) {
    return request<{ success: boolean; message: string; user: UserProfile }>("/api/auth/face/login", {
      method: "POST",
      body: JSON.stringify({ image_base64: imageBase64, previous_image_base64: previousImageBase64 ?? null }),
    });
  },
  async listDocuments() {
    return request<KnowledgeDocument[]>("/api/knowledge/documents");
  },
  async uploadDocument(file: File) {
    const form = new FormData();
    form.append("file", file);
    return request<{ success: boolean; documentId: string; chunkCount: number; message: string }>("/api/knowledge/upload", {
      method: "POST",
      body: form,
    });
  },
  async deleteDocument(documentId: string) {
    return request<{ success: boolean }>(`/api/knowledge/documents/${documentId}`, { method: "DELETE" });
  },
  async refreshIndex() {
    return request<{ success: boolean; message: string; chunkCount: number }>("/api/knowledge/reindex", { method: "POST" });
  },
  async generateOutline() {
    const result = await request<Array<{ id: string; title: string; level: "chapter" | "section"; parent_id?: string; summary: string }>>(
      "/api/outline/generate",
      { method: "POST" },
    );
    return result.map<OutlineNode>((item) => ({
      id: item.id,
      title: item.title,
      level: item.level,
      parentId: item.parent_id,
      parent_id: item.parent_id,
      summary: item.summary,
      description: item.summary,
    }));
  },
  async getChapterContent(chapterId: string) {
    const result = await request<{
      chapter_id: string;
      title: string;
      summary: string;
      highlights: string[];
      pages: Array<{ heading: string; content: string }>;
      source: "deepseek" | "fallback";
    }>(`/api/study/chapters/${chapterId}`);
    return {
      chapterId: result.chapter_id,
      title: result.title,
      summary: result.summary,
      highlights: result.highlights,
      pages: result.pages,
      source: result.source,
    } satisfies ChapterContent;
  },
  async generateQuiz(chapterId: string, difficulty: QuizDifficulty, questionCount: number, timeLimitSeconds: number) {
    const result = await request<Array<{
      id: string;
      chapter_id: string;
      difficulty: QuizDifficulty;
      type: "single_choice" | "true_false";
      stem: string;
      options: string[];
      answer: string;
      explanation: string;
    }>>("/api/quiz/generate", {
      method: "POST",
      body: JSON.stringify({
        chapter_id: chapterId,
        difficulty,
        question_count: questionCount,
        time_limit_seconds: timeLimitSeconds,
      }),
    });
    return result.map<QuizQuestion>((item) => ({
      id: item.id,
      chapterId: item.chapter_id,
      chapter_id: item.chapter_id,
      difficulty: item.difficulty,
      type: item.type,
      stem: item.stem,
      options: item.options,
      answer: item.answer,
      explanation: item.explanation,
    }));
  },
  async submitQuiz(answers: Array<{ questionId: string; userAnswer: string }>) {
    const result = await request<{
      score: number;
      total: number;
      correct_count: number;
      wrong_questions: Array<{
        id: string;
        chapter_id: string;
        difficulty: QuizDifficulty;
        type: "single_choice" | "true_false";
        stem: string;
        options: string[];
        answer: string;
        explanation: string;
      }>;
    }>("/api/quiz/submit", {
      method: "POST",
      body: JSON.stringify({
        answers: answers.map((item) => ({ question_id: item.questionId, user_answer: item.userAnswer })),
      }),
    });
    return {
      score: result.score,
      total: result.total,
      correctCount: result.correct_count,
      wrongQuestions: result.wrong_questions.map((item) => ({
        id: item.id,
        chapterId: item.chapter_id,
        chapter_id: item.chapter_id,
        difficulty: item.difficulty,
        type: item.type,
        stem: item.stem,
        options: item.options,
        answer: item.answer,
        explanation: item.explanation,
      })),
    } satisfies QuizSubmitResult;
  },
  async voiceCommand(transcript: string) {
    const result = await request<{ transcript: string; reply: string; target_route?: string }>("/api/voice/command", {
      method: "POST",
      body: JSON.stringify({ transcript }),
    });
    return {
      transcript: result.transcript,
      reply: result.reply,
      targetRoute: result.target_route || "",
    } satisfies VoiceCommandResult;
  },
};
