import { create } from "zustand";

import {
  seedAttempts,
  seedChapterContent,
  seedDocuments,
  seedMistakes,
  seedOutline,
  seedProgress,
  seedQuestions,
  seedReports,
  seedUser,
} from "@/data/mock";
import type {
  ChapterStatus,
  ChapterContent,
  KnowledgeDocument,
  MistakeItem,
  OutlineNode,
  ProgressRecord,
  QuizDifficulty,
  QuizQuestion,
  QuizQuestionType,
  UserProfile,
  VoiceCommandResult,
} from "@/types";

interface AppState {
  activeUser: UserProfile | null;
  users: UserProfile[];
  voiceEnabled: boolean;
  faceHint: string;
  documents: KnowledgeDocument[];
  outline: OutlineNode[];
  chapterContentCache: Record<string, ChapterContent>;
  questionBankCache: QuizQuestion[];
  assetPreparationStatus: "idle" | "preparing" | "ready" | "failed";
  assetPreparationSource: string;
  progress: ProgressRecord[];
  lastVoiceCommand: VoiceCommandResult | null;
  currentQuizQuestionIds: string[];
  currentQuizChapterId: string;
  currentQuizDifficulty: QuizDifficulty;
  quizTimeLimitSeconds: number;
  selectedChapterId: string;
  usersCount: number;
  setActiveUser: (user: UserProfile | null) => void;
  setDocuments: (documents: KnowledgeDocument[]) => void;
  setOutlineCache: (outline: OutlineNode[]) => void;
  cacheChapterContent: (content: ChapterContent) => void;
  clearChapterContentCache: () => void;
  setQuestionBankCache: (questions: QuizQuestion[]) => void;
  mergeQuestionBankCache: (questions: QuizQuestion[]) => QuizQuestion[];
  clearQuestionBankCache: () => void;
  setAssetPreparationState: (status: "idle" | "preparing" | "ready" | "failed", source?: string) => void;
  setLastVoiceCommand: (result: VoiceCommandResult | null) => void;
  login: (username: string, password: string) => boolean;
  registerAccount: (username: string, displayName: string, password: string) => void;
  registerFaceTemplate: (template: number[]) => void;
  loginByFaceTemplate: (template: number[]) => boolean;
  setFaceHint: (hint: string) => void;
  toggleVoice: () => void;
  addKnowledgeFiles: (files: File[]) => void;
  deleteDocument: (id: string) => void;
  updateProgress: (chapterId: string, status: ChapterStatus, title?: string) => void;
  resetProgress: () => void;
  selectChapter: (chapterId: string) => void;
  markChapterOpened: (chapterId: string, title: string) => void;
  syncProgressWithOutline: (chapters: OutlineNode[]) => void;
  configureQuiz: (
    chapterId: string,
    difficulty: QuizDifficulty,
    count: number,
    timeLimitSeconds: number,
    type: QuizQuestionType | "mixed",
  ) => void;
  submitQuiz: (answers: Record<string, string>, elapsedSeconds: number) => { score: number; total: number; wrongIds: string[] };
  retryMistake: (questionId: string, correct: boolean) => MistakeItem[];
  deleteMistake: (questionId: string) => MistakeItem[];
  runVoiceCommand: (transcript: string) => VoiceCommandResult;
}

const getStored = <T,>(key: string, fallback: T) => {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
};

const setStored = (key: string, value: unknown) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const chunkCountFromName = (fileName: string) => Math.max(4, Math.min(18, Math.floor(fileName.length * 1.4)));
const MISTAKE_TREND_KEY = "ai-helper-mistake-trend";
const PROGRESS_KEY = "ai-helper-progress";
const OUTLINE_KEY = "ai-helper-outline";
const CHAPTER_CONTENT_CACHE_KEY = "ai-helper-chapter-content-cache";
const QUESTION_BANK_KEY = "ai-helper-question-bank";
const ASSET_PREPARATION_STATUS_KEY = "ai-helper-asset-preparation-status";
const ASSET_PREPARATION_SOURCE_KEY = "ai-helper-asset-preparation-source";
const buildDocumentsFingerprint = (documents: KnowledgeDocument[]) =>
  documents
    .map((item) => `${item.id}|${item.fileName}|${item.uploadedAt ?? item.uploaded_at ?? ""}`)
    .join("||");

const buildMistakeTrendPoint = (items: MistakeItem[]) => {
  const accuracy = items.length
    ? Math.round(items.reduce((sum, item) => sum + item.latestAccuracy, 0) / items.length)
    : 0;
  return {
    label: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }),
    accuracy,
  };
};

const appendMistakeTrend = (items: MistakeItem[]) => {
  const history = getStored<Array<{ label: string; accuracy: number }>>(MISTAKE_TREND_KEY, []);
  const nextHistory = [...history, buildMistakeTrendPoint(items)].slice(-8);
  setStored(MISTAKE_TREND_KEY, nextHistory);
};

export const useAppStore = create<AppState>((set, get) => ({
  activeUser: getStored<UserProfile | null>("ai-helper-user", null),
  users: getStored<UserProfile[]>("ai-helper-users", [seedUser]),
  voiceEnabled: getStored<boolean>("ai-helper-voice", true),
  faceHint: "请正视摄像头，完成眨眼动作后点击“保存人脸模板”。",
  documents: getStored("ai-helper-docs", seedDocuments),
  outline: getStored(OUTLINE_KEY, [] as OutlineNode[]),
  chapterContentCache: getStored(CHAPTER_CONTENT_CACHE_KEY, {} as Record<string, ChapterContent>),
  questionBankCache: getStored(QUESTION_BANK_KEY, [] as QuizQuestion[]),
  assetPreparationStatus: getStored<AppState["assetPreparationStatus"]>(ASSET_PREPARATION_STATUS_KEY, "idle"),
  assetPreparationSource: getStored<string>(ASSET_PREPARATION_SOURCE_KEY, ""),
  progress: getStored(PROGRESS_KEY, seedProgress),
  lastVoiceCommand: null,
  currentQuizQuestionIds: seedQuestions.slice(0, 5).map((item) => item.id),
  currentQuizChapterId: "chapter-1",
  currentQuizDifficulty: "medium",
  quizTimeLimitSeconds: 300,
  selectedChapterId: "",
  usersCount: getStored<UserProfile[]>("ai-helper-users", [seedUser]).length,
  setActiveUser: (user) => {
    setStored("ai-helper-user", user);
    set({ activeUser: user });
  },
  setDocuments: (documents) => {
    const currentFingerprint = buildDocumentsFingerprint(get().documents);
    const nextFingerprint = buildDocumentsFingerprint(documents);
    setStored("ai-helper-docs", documents);
    if (currentFingerprint !== nextFingerprint) {
      setStored(OUTLINE_KEY, []);
      setStored(CHAPTER_CONTENT_CACHE_KEY, {});
      setStored(QUESTION_BANK_KEY, []);
      setStored(ASSET_PREPARATION_STATUS_KEY, "idle");
      setStored(ASSET_PREPARATION_SOURCE_KEY, "");
      set({
        documents,
        outline: [],
        chapterContentCache: {},
        questionBankCache: [],
        assetPreparationStatus: "idle",
        assetPreparationSource: "",
        selectedChapterId: "",
      });
      return;
    }
    set({ documents });
  },
  setOutlineCache: (outline) => {
    setStored(OUTLINE_KEY, outline);
    set({ outline });
  },
  cacheChapterContent: (content) => {
    const nextCache = {
      ...get().chapterContentCache,
      [content.chapterId]: content,
    };
    setStored(CHAPTER_CONTENT_CACHE_KEY, nextCache);
    set({ chapterContentCache: nextCache });
  },
  clearChapterContentCache: () => {
    setStored(CHAPTER_CONTENT_CACHE_KEY, {});
    set({ chapterContentCache: {} });
  },
  setQuestionBankCache: (questions) => {
    setStored(QUESTION_BANK_KEY, questions);
    set({ questionBankCache: questions });
  },
  mergeQuestionBankCache: (questions) => {
    const merged = [...get().questionBankCache];
    questions.forEach((item) => {
      const foundIndex = merged.findIndex((existing) => existing.id === item.id);
      if (foundIndex >= 0) {
        merged[foundIndex] = item;
      } else {
        merged.push(item);
      }
    });
    setStored(QUESTION_BANK_KEY, merged);
    set({ questionBankCache: merged });
    return merged;
  },
  clearQuestionBankCache: () => {
    setStored(QUESTION_BANK_KEY, []);
    set({ questionBankCache: [] });
  },
  setAssetPreparationState: (status, source) => {
    const nextSource = source ?? get().assetPreparationSource;
    setStored(ASSET_PREPARATION_STATUS_KEY, status);
    setStored(ASSET_PREPARATION_SOURCE_KEY, nextSource);
    set({ assetPreparationStatus: status, assetPreparationSource: nextSource });
  },
  setLastVoiceCommand: (result) => set({ lastVoiceCommand: result }),
  login: (username, password) => {
    const matched = get().users.find((item) => item.username === username && item.password === password);
    if (!matched) {
      return false;
    }
    setStored("ai-helper-user", matched);
    set({ activeUser: matched });
    return true;
  },
  registerAccount: (username, displayName, password) => {
    const nextUser: UserProfile = {
      id: `user-${Date.now()}`,
      username,
      displayName,
      password,
    };
    const nextUsers = [...get().users, nextUser];
    setStored("ai-helper-users", nextUsers);
    setStored("ai-helper-user", nextUser);
    set({ users: nextUsers, activeUser: nextUser, usersCount: nextUsers.length });
  },
  registerFaceTemplate: (template) => {
    const activeUser = get().activeUser;
    if (!activeUser) {
      return;
    }
    const nextUser = { ...activeUser, faceTemplate: template };
    const nextUsers = get().users.map((item) => (item.id === activeUser.id ? nextUser : item));
    setStored("ai-helper-users", nextUsers);
    setStored("ai-helper-user", nextUser);
    set({
      users: nextUsers,
      activeUser: nextUser,
      faceHint: "人脸模板已保存，后续可使用“模拟人脸登录”快速进入系统。",
    });
  },
  loginByFaceTemplate: (template) => {
    const matched = get().users.find((user) => {
      if (!user.faceTemplate) {
        return false;
      }
      const distance = user.faceTemplate.reduce((total, current, index) => {
        return total + Math.abs(current - (template[index] ?? 0));
      }, 0);
      return distance < 28;
    });
    if (!matched) {
      set({ faceHint: "识别失败，请检查光线或改用账号密码登录。" });
      return false;
    }
    setStored("ai-helper-user", matched);
    set({ activeUser: matched, faceHint: "人脸识别通过，已进入系统。" });
    return true;
  },
  setFaceHint: (hint) => set({ faceHint: hint }),
  toggleVoice: () => {
    const next = !get().voiceEnabled;
    setStored("ai-helper-voice", next);
    set({ voiceEnabled: next });
  },
  addKnowledgeFiles: (files) => {
    const nextDocs = files.map<KnowledgeDocument>((file) => ({
      id: `doc-${Date.now()}-${file.name}`,
      fileName: file.name,
      fileType: file.name.split(".").pop()?.toUpperCase() ?? "FILE",
      uploadedAt: new Date().toLocaleString("zh-CN", { hour12: false }),
      chunkCount: chunkCountFromName(file.name),
      indexStatus: "indexed",
      summary: `已完成 ${file.name} 的文本抽取、分块与索引刷新，可立即用于大纲生成和测验出题。`,
    }));
    const docs = [...nextDocs, ...get().documents];
    setStored("ai-helper-docs", docs);
    set({ documents: docs });
  },
  deleteDocument: (id) => {
    const docs = get().documents.filter((item) => item.id !== id);
    setStored("ai-helper-docs", docs);
    set({ documents: docs });
  },
  updateProgress: (chapterId, status, title) => {
    const current = get().progress;
    const exists = current.some((item) => item.chapterId === chapterId);
    const next = exists
      ? current.map((item) =>
          item.chapterId === chapterId ? { ...item, status, updatedAt: new Date().toLocaleString("zh-CN", { hour12: false }) } : item,
        )
      : [
          ...current,
          {
            chapterId,
            title: title ?? chapterId,
            status,
            updatedAt: new Date().toLocaleString("zh-CN", { hour12: false }),
          },
        ];
    setStored(PROGRESS_KEY, next);
    set({ progress: next });
  },
  resetProgress: () => {
    const reset = get().progress.map((item) => ({ ...item, status: "not_started" as const, updatedAt: "" }));
    setStored(PROGRESS_KEY, reset);
    set({ progress: reset });
  },
  selectChapter: (chapterId) => set({ selectedChapterId: chapterId }),
  markChapterOpened: (chapterId, title) => {
    const openedAt = new Date().toISOString();
    const current = get().progress;
    const exists = current.some((item) => item.chapterId === chapterId);
    const next = exists
      ? current.map((item) =>
          item.chapterId === chapterId
            ? {
                ...item,
                title,
                lastOpenedAt: openedAt,
              }
            : item,
        )
      : [
          ...current,
          {
            chapterId,
            title,
            status: "not_started" as const,
            updatedAt: "",
            lastOpenedAt: openedAt,
          },
        ];
    setStored(PROGRESS_KEY, next);
    set({ progress: next });
  },
  syncProgressWithOutline: (chapters) => {
    const chapterEntries = chapters.filter((item) => item.level === "chapter");
    const chapterMap = new Map(chapterEntries.map((item) => [item.id, item.title]));
    const nextProgress = get()
      .progress.filter((item) => chapterMap.has(item.chapterId))
      .map((item) => ({
        ...item,
        title: chapterMap.get(item.chapterId) ?? item.title,
      }));
    const nextSelectedChapterId =
      get().selectedChapterId && chapterMap.has(get().selectedChapterId) ? get().selectedChapterId : (chapterEntries[0]?.id ?? "");

    setStored(PROGRESS_KEY, nextProgress);
    setStored(OUTLINE_KEY, chapters);
    set({
      outline: chapters,
      progress: nextProgress,
      selectedChapterId: nextSelectedChapterId,
    });
  },
  configureQuiz: (chapterId, difficulty, count, timeLimitSeconds, type) => {
    const filtered = seedQuestions.filter(
      (item) =>
        item.chapterId === chapterId &&
        item.difficulty === difficulty &&
        (type === "mixed" || item.type === type),
    );
    const fallback = seedQuestions.filter((item) => item.chapterId === chapterId);
    const picked = (filtered.length ? filtered : fallback).slice(0, count);
    set({
      currentQuizQuestionIds: picked.map((item) => item.id),
      currentQuizChapterId: chapterId,
      currentQuizDifficulty: difficulty,
      quizTimeLimitSeconds: timeLimitSeconds,
    });
  },
  submitQuiz: (answers, elapsedSeconds) => {
    const activeQuestionIds = get().currentQuizQuestionIds;
    const questions = seedQuestions.filter((item) => activeQuestionIds.includes(item.id));
    const wrongIds = questions.filter((item) => answers[item.id] !== item.answer).map((item) => item.id);
    const score = Math.round(((questions.length - wrongIds.length) / Math.max(questions.length, 1)) * 100);
    const chapterTitle = seedChapterContent.find((item) => item.chapterId === get().currentQuizChapterId)?.title ?? "章节测验";
    const nextAttempt = {
      id: `attempt-${Date.now()}`,
      chapterId: get().currentQuizChapterId,
      title: chapterTitle,
      score,
      total: 100,
      elapsedSeconds,
      createdAt: new Date().toLocaleString("zh-CN", { hour12: false }),
      wrongQuestionIds: wrongIds,
    };
    const storedAttempts = getStored("ai-helper-attempts", seedAttempts);
    setStored("ai-helper-attempts", [nextAttempt, ...storedAttempts]);

    const currentMistakes = getStored<MistakeItem[]>("ai-helper-mistakes", seedMistakes);
    const nextMistakes = [...currentMistakes];
    wrongIds.forEach((id) => {
      const question = seedQuestions.find((item) => item.id === id);
      if (!question) {
        return;
      }
      const found = nextMistakes.find((item) => item.questionId === id);
      if (found) {
        found.wrongCount += 1;
      } else {
        nextMistakes.push({
          questionId: question.id,
          chapterId: question.chapterId,
          chapterTitle: seedChapterContent.find((item) => item.chapterId === question.chapterId)?.title ?? "未命名章节",
          difficulty: question.difficulty,
          wrongCount: 1,
          correctCount: 0,
          latestAccuracy: 0,
        });
      }
    });
    setStored("ai-helper-mistakes", nextMistakes);

    return { score, total: 100, wrongIds };
  },
  retryMistake: (questionId, correct) => {
    const nextMistakes = getStored<MistakeItem[]>("ai-helper-mistakes", seedMistakes).map((item) => {
      if (item.questionId !== questionId) {
        return item;
      }
      const total = item.wrongCount + item.correctCount + 1;
      const correctCount = item.correctCount + (correct ? 1 : 0);
      return {
        ...item,
        wrongCount: item.wrongCount + (correct ? 0 : 1),
        correctCount,
        latestAccuracy: Math.round((correctCount / total) * 100),
      };
    });
    setStored("ai-helper-mistakes", nextMistakes);
    appendMistakeTrend(nextMistakes);
    return nextMistakes;
  },
  deleteMistake: (questionId) => {
    const nextMistakes = getStored<MistakeItem[]>("ai-helper-mistakes", seedMistakes).filter((item) => item.questionId !== questionId);
    setStored("ai-helper-mistakes", nextMistakes);
    appendMistakeTrend(nextMistakes);
    return nextMistakes;
  },
  runVoiceCommand: (transcript) => {
    const normalized = transcript.trim();
    const map: Array<{ keywords: string[]; targetRoute: string; reply: string }> = [
      { keywords: ["打开学习", "继续学习", "学习章节"], targetRoute: "/outline", reply: "已为你打开章节学习页面。" },
      { keywords: ["开始测验", "进入测验", "我要刷题"], targetRoute: "/quiz", reply: "已切换到在线测验页面，请选择章节和难度。" },
      { keywords: ["查看进度", "学习进度", "进度"], targetRoute: "/dashboard", reply: "正在展示当前课程进度和完成率。" },
      { keywords: ["错题本", "查看错题"], targetRoute: "/mistakes", reply: "已打开错题复盘页面。" },
    ];
    const matched = map.find((item) => item.keywords.some((keyword) => normalized.includes(keyword)));
    const result: VoiceCommandResult = matched
      ? { transcript: normalized, targetRoute: matched.targetRoute, reply: matched.reply }
      : { transcript: normalized, reply: "暂未识别该语音指令，请尝试“打开学习”或“开始测验”。" };
    set({ lastVoiceCommand: result });
    return result;
  },
}));

export const courseOutline = seedOutline;
export const chapterContent = seedChapterContent;
export const questionBank = () => getStored<QuizQuestion[]>("ai-helper-question-bank", seedQuestions);
export const quizAttempts = () => getStored("ai-helper-attempts", seedAttempts);
export const mistakeItems = () => getStored("ai-helper-mistakes", seedMistakes);
export const mistakeTrendHistory = () => getStored<Array<{ label: string; accuracy: number }>>(MISTAKE_TREND_KEY, []);
export const testReports = () => seedReports;
