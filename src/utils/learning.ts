import type { ChapterStatus, ProgressRecord, QuizDifficulty, QuizQuestion } from "@/types";

export const statusLabelMap: Record<ChapterStatus, string> = {
  not_started: "未开始",
  in_progress: "学习中",
  completed: "已完成",
};

export const difficultyLabelMap: Record<QuizDifficulty, string> = {
  easy: "基础",
  medium: "进阶",
  hard: "挑战",
};

export const getProgressPercentage = (items: ProgressRecord[]) => {
  if (!items.length) {
    return 0;
  }
  const total = items.reduce((sum, item) => {
    const score = item.status === "completed" ? 1 : item.status === "in_progress" ? 0.5 : 0;
    return sum + score;
  }, 0);
  return Math.round((total / items.length) * 100);
};

export const getCompletedCount = (items: ProgressRecord[]) => {
  return items.filter((item) => item.status === "completed").length;
};

export const buildQuizSet = (
  questions: QuizQuestion[],
  chapterId: string,
  difficulty: QuizDifficulty,
  count: number,
) => {
  const matched = questions.filter((item) => item.chapterId === chapterId && item.difficulty === difficulty);
  const fallback = questions.filter((item) => item.chapterId === chapterId);
  return (matched.length ? matched : fallback).slice(0, count);
};

export const calculateScore = (questions: QuizQuestion[], answers: Record<string, string>) => {
  const wrongIds = questions.filter((item) => answers[item.id] !== item.answer).map((item) => item.id);
  const score = Math.round(((questions.length - wrongIds.length) / Math.max(questions.length, 1)) * 100);
  return { score, wrongIds };
};

export const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const remain = seconds % 60;
  return `${mins} 分 ${remain} 秒`;
};
