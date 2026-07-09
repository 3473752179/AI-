import { AlarmClock, CheckSquare, FileQuestion, ListFilter, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { api } from "@/services/api";
import { difficultyLabelMap, formatDuration } from "@/utils/learning";
import type { OutlineNode, QuizDifficulty, QuizQuestion, QuizSubmitResult } from "@/types";

const QUESTION_BANK_KEY = "ai-helper-question-bank";
const ATTEMPTS_KEY = "ai-helper-attempts";
const MISTAKES_KEY = "ai-helper-mistakes";

const readLocal = <T,>(key: string, fallback: T): T => {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : fallback;
};

const writeLocal = (key: string, value: unknown) => {
  localStorage.setItem(key, JSON.stringify(value));
};

export function QuizWorkspace() {
  const [chapters, setChapters] = useState<OutlineNode[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("medium");
  const [count, setCount] = useState(5);
  const [countInput, setCountInput] = useState("5");
  const [timeLimit, setTimeLimit] = useState(5);
  const [timeLimitInput, setTimeLimitInput] = useState("5");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ score: number; total: number; wrongIds: string[] } | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const autoSubmitRef = useRef(false);

  useEffect(() => {
    const loadChapters = async () => {
      try {
        setLoadingMeta(true);
        const outline = await api.generateOutline();
        const chapterList = outline.filter((item) => item.level === "chapter");
        setChapters(chapterList);
        setSelectedChapterId((current) => current || chapterList[0]?.id || "");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "章节信息加载失败");
      } finally {
        setLoadingMeta(false);
      }
    };
    void loadChapters();
  }, []);

  const activeChapter = useMemo(
    () => chapters.find((item) => item.id === selectedChapterId) ?? chapters[0],
    [chapters, selectedChapterId],
  );

  const visibleQuestions = useMemo(() => questions, [questions]);
  const totalTimeSeconds = Math.max(60, timeLimit * 60);

  const normalizeNumericInput = (value: string, min: number, max: number) => {
    const digitsOnly = value.replace(/\D/g, "");
    if (!digitsOnly) {
      return String(min);
    }
    const normalized = String(Math.min(max, Math.max(min, Number(digitsOnly))));
    return normalized;
  };

  const handleCountBlur = () => {
    const normalized = normalizeNumericInput(countInput, 5, 10);
    setCountInput(normalized);
    setCount(Number(normalized));
  };

  const handleTimeLimitBlur = () => {
    const normalized = normalizeNumericInput(timeLimitInput, 1, 30);
    setTimeLimitInput(normalized);
    setTimeLimit(Number(normalized));
  };

  const syncQuestionBank = (items: QuizQuestion[]) => {
    const current = readLocal<QuizQuestion[]>(QUESTION_BANK_KEY, []);
    const merged = [...current];
    items.forEach((item) => {
      const foundIndex = merged.findIndex((existing) => existing.id === item.id);
      if (foundIndex >= 0) {
        merged[foundIndex] = item;
      } else {
        merged.push(item);
      }
    });
    writeLocal(QUESTION_BANK_KEY, merged);
  };

  const syncQuizHistory = (submitResult: QuizSubmitResult, elapsedSeconds: number) => {
    if (!activeChapter) {
      return;
    }
    const wrongIds = submitResult.wrongQuestions.map((item) => item.id);
    const attempts = readLocal<
      Array<{ id: string; chapterId: string; title: string; score: number; total: number; elapsedSeconds: number; createdAt: string; wrongQuestionIds: string[] }>
    >(ATTEMPTS_KEY, []);
    attempts.unshift({
      id: `attempt-${Date.now()}`,
      chapterId: activeChapter.id,
      title: activeChapter.title,
      score: submitResult.score,
      total: submitResult.total,
      elapsedSeconds,
      createdAt: new Date().toLocaleString("zh-CN", { hour12: false }),
      wrongQuestionIds: wrongIds,
    });
    writeLocal(ATTEMPTS_KEY, attempts);

    const mistakes = readLocal<
      Array<{ questionId: string; chapterId: string; chapterTitle: string; difficulty: QuizDifficulty; wrongCount: number; correctCount: number; latestAccuracy: number }>
    >(MISTAKES_KEY, []);
    wrongIds.forEach((questionId) => {
      const question = visibleQuestions.find((item) => item.id === questionId);
      if (!question) {
        return;
      }
      const found = mistakes.find((item) => item.questionId === questionId);
      if (found) {
        found.wrongCount += 1;
      } else {
        mistakes.push({
          questionId,
          chapterId: activeChapter.id,
          chapterTitle: activeChapter.title,
          difficulty: question.difficulty,
          wrongCount: 1,
          correctCount: 0,
          latestAccuracy: 0,
        });
      }
    });
    writeLocal(MISTAKES_KEY, mistakes);
  };

  const handleSubmit = useCallback(
    async (autoSubmit = false) => {
      if (!visibleQuestions.length) {
        setMessage("请先生成题目后再提交。");
        return;
      }
      if (submitting) {
        return;
      }
      try {
        setSubmitting(true);
        setMessage(autoSubmit ? "倒计时结束，系统已自动交卷。" : "");
        const submitResult = await api.submitQuiz(
          visibleQuestions.map((question) => ({
            questionId: question.id,
            userAnswer: answers[question.id] ?? "",
          })),
        );
        const wrongIds = submitResult.wrongQuestions.map((item) => item.id);
        const elapsedSeconds = Math.max(0, totalTimeSeconds - remainingSeconds);
        syncQuestionBank(visibleQuestions);
        syncQuestionBank(submitResult.wrongQuestions);
        syncQuizHistory(submitResult, elapsedSeconds);
        setResult({ score: submitResult.score, total: submitResult.total, wrongIds });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "提交批改失败");
      } finally {
        setSubmitting(false);
      }
    },
    [answers, remainingSeconds, submitting, totalTimeSeconds, visibleQuestions],
  );

  useEffect(() => {
    if (!visibleQuestions.length || result || loadingQuestions || submitting || remainingSeconds <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loadingQuestions, remainingSeconds, result, submitting, visibleQuestions.length]);

  useEffect(() => {
    if (!visibleQuestions.length || result || loadingQuestions || submitting) {
      return;
    }
    if (remainingSeconds === 0 && !autoSubmitRef.current) {
      autoSubmitRef.current = true;
      void handleSubmit(true);
    }
  }, [handleSubmit, loadingQuestions, remainingSeconds, result, submitting, visibleQuestions.length]);

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <SectionCard title="测验配置" description="支持按章节、难度、题量和时间限制组卷，满足课程作业对随机抽题和限时答题的要求。">
        <div className="space-y-4">
          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">选择章节</span>
            <select
              value={selectedChapterId}
              onChange={(event) => setSelectedChapterId(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            >
              {chapters.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">难度</span>
            <select
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            >
              {Object.entries(difficultyLabelMap).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">题量</span>
            <input
              value={countInput}
              type="text"
              inputMode="numeric"
              onChange={(event) => setCountInput(event.target.value.replace(/\D/g, ""))}
              onBlur={handleCountBlur}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            />
          </label>

          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">限时（分钟）</span>
            <input
              value={timeLimitInput}
              type="text"
              inputMode="numeric"
              onChange={(event) => setTimeLimitInput(event.target.value.replace(/\D/g, ""))}
              onBlur={handleTimeLimitBlur}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            />
          </label>

          <button
            type="button"
            onClick={async () => {
              if (!selectedChapterId) {
                setMessage("请先上传资料并生成课程大纲。");
                return;
              }
              try {
                const normalizedCount = normalizeNumericInput(countInput, 5, 10);
                const normalizedTimeLimit = normalizeNumericInput(timeLimitInput, 1, 30);
                const nextCount = Number(normalizedCount);
                const nextTimeLimit = Number(normalizedTimeLimit);
                setCountInput(normalizedCount);
                setTimeLimitInput(normalizedTimeLimit);
                setCount(nextCount);
                setTimeLimit(nextTimeLimit);
                setLoadingQuestions(true);
                setMessage("");
                const generated = await api.generateQuiz(selectedChapterId, difficulty, nextCount, Math.max(60, nextTimeLimit * 60));
                setQuestions(generated);
                syncQuestionBank(generated);
                setResult(null);
                setAnswers({});
                setRemainingSeconds(Math.max(60, nextTimeLimit * 60));
                autoSubmitRef.current = false;
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "测验生成失败");
              } finally {
                setLoadingQuestions(false);
              }
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-100"
          >
            {loadingQuestions ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ListFilter className="h-4 w-4" />}
            生成本次测验
          </button>
        </div>

        <div className="mt-6 rounded-[24px] border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
          <div className="flex items-center gap-2 text-white">
            <AlarmClock className="h-4 w-4 text-amber-200" />
            当前限时：{timeLimit} 分钟
          </div>
          <p className="mt-3 leading-6">系统自动批改后将保存得分、错题明细和用时，并同步更新错题本。</p>
          {message ? <p className="mt-3 text-xs leading-6 text-amber-100">{message}</p> : null}
        </div>
      </SectionCard>

      <SectionCard title="在线答题区" description="系统自动生成不少于 5 道客观题，提交后展示正确答案、解析和错题归档结果。">
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200">
            当前章节：{activeChapter?.title ?? (loadingMeta ? "正在加载章节..." : "暂无章节")}
          </div>
          <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200">
            难度：{difficultyLabelMap[difficulty]}
          </div>
          <div className="rounded-full border border-amber-300/20 bg-amber-300/10 px-4 py-2 text-sm text-amber-100">
            倒计时：{formatDuration(visibleQuestions.length && !result ? remainingSeconds : totalTimeSeconds)}
          </div>
        </div>

        {loadingQuestions ? (
          <div className="flex min-h-64 items-center justify-center rounded-[24px] border border-white/10 bg-black/20">
            <div className="inline-flex items-center gap-3 text-sm text-slate-300">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              正在调用知识库与 Ollama 生成题目...
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleQuestions.map((question, index) => (
              <div key={question.id} className="rounded-[24px] border border-white/10 bg-black/20 p-5">
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <FileQuestion className="h-4 w-4 text-sky-200" />
                  第 {index + 1} 题
                </div>
                <p className="mt-3 text-base font-semibold text-white">{question.stem}</p>
                <div className="mt-4 grid gap-3">
                  {question.options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
                      className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                        answers[question.id] === option
                          ? "border-emerald-300/40 bg-emerald-300/10 text-white"
                          : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                {result ? (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                    <p>正确答案：{question.answer}</p>
                    <p className="mt-2 leading-6">解析：{question.explanation}</p>
                  </div>
                ) : null}
              </div>
            ))}
            {!visibleQuestions.length ? (
              <div className="rounded-[24px] border border-white/10 bg-black/20 p-5 text-sm leading-6 text-slate-300">
                请先点击“生成本次测验”，系统会根据当前章节和知识库内容调用 Ollama 生成题目。
              </div>
            ) : null}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-4 rounded-[24px] border border-white/10 bg-slate-950/50 p-5 md:flex-row md:items-center md:justify-between">
          {result ? (
            <div>
              <p className="text-sm text-slate-400">本次结果</p>
              <p className="mt-2 text-2xl font-semibold text-white">{result.score} 分</p>
              <p className="mt-2 text-sm text-slate-300">答错 {result.wrongIds.length} 题，错题已同步归档到个人错题本。</p>
            </div>
          ) : (
            <p className="text-sm text-slate-300">完成所有题目后点击提交，系统将自动评分并保存历史记录。</p>
          )}
          <button
            type="button"
            onClick={async () => {
              await handleSubmit(false);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-100"
          >
            {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckSquare className="h-4 w-4" />}
            提交并批改
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
