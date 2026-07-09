import { CheckCircle2, Trash2, XCircle } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useEffect, useMemo, useState } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { seedQuestions } from "@/data/mock";
import { mistakeItems, mistakeTrendHistory, questionBank, useAppStore } from "@/store/useAppStore";
import type { MistakeItem, QuizQuestion } from "@/types";
import { difficultyLabelMap } from "@/utils/learning";

const MISTAKES_KEY = "ai-helper-mistakes";

export function MistakeReview() {
  const retryMistake = useAppStore((state) => state.retryMistake);
  const deleteMistake = useAppStore((state) => state.deleteMistake);
  const questionBankCache = useAppStore((state) => state.questionBankCache);
  const [items, setItems] = useState(() => mistakeItems());
  const questions = useMemo(() => {
    const stored = questionBank();
    if (questionBankCache.length) {
      return questionBankCache;
    }
    if (stored.length) {
      return stored;
    }
    return seedQuestions;
  }, [questionBankCache]);
  const [chapterFilter, setChapterFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | "easy" | "medium" | "hard">("all");
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submittedResults, setSubmittedResults] = useState<Record<string, { correct: boolean; answer: string }>>({});

  const chapterOptions = useMemo(() => Array.from(new Set(items.map((item) => item.chapterTitle))), [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const chapterMatched = chapterFilter === "all" || item.chapterTitle === chapterFilter;
      const difficultyMatched = difficultyFilter === "all" || item.difficulty === difficultyFilter;
      return chapterMatched && difficultyMatched;
    });
  }, [chapterFilter, difficultyFilter, items]);

  const trendData = useMemo(() => {
    const history = mistakeTrendHistory();
    if (history.length) {
      return history;
    }
    const accuracy = items.length
      ? Math.round(items.reduce((sum, item) => sum + item.latestAccuracy, 0) / items.length)
      : 0;
    return [{ label: "当前", accuracy }];
  }, [items]);

  const resolveQuestion = (item: MistakeItem): QuizQuestion | undefined => {
    return questions.find((questionItem) => questionItem.id === item.questionId) ?? item.questionSnapshot;
  };

  useEffect(() => {
    const nextItems = items.filter((item) => resolveQuestion(item));
    if (nextItems.length === items.length) {
      return;
    }
    localStorage.setItem(MISTAKES_KEY, JSON.stringify(nextItems));
    setItems(nextItems);
  }, [items, questions]);

  const handleSubmitRetry = (questionId: string, correctAnswer: string) => {
    const chosenAnswer = selectedAnswers[questionId];
    if (!chosenAnswer) {
      return;
    }
    setSubmittedResults((current) => ({
      ...current,
      [questionId]: {
        correct: chosenAnswer === correctAnswer,
        answer: chosenAnswer,
      },
    }));
  };

  const handleRetryResult = (questionId: string, correct: boolean) => {
    const nextItems = retryMistake(questionId, correct);
    setItems(nextItems);
    setSubmittedResults((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
    setSelectedAnswers((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
  };

  const handleDeleteMistake = (questionId: string) => {
    const nextItems = deleteMistake(questionId);
    setItems(nextItems);
    setSubmittedResults((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
    setSelectedAnswers((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
      <SectionCard title="错题趋势统计" description="跟踪错题重练正确率变化趋势，便于展示学习效果是否持续提升。">
        <div className="h-72 rounded-[24px] border border-white/10 bg-black/20 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <XAxis dataKey="label" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="accuracy" stroke="#34d399" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 rounded-[24px] border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm leading-6 text-slate-100">
          趋势图基于本地错题重练记录实时计算，会随着你点击“本次答对”或“继续巩固”自动更新。
        </div>
      </SectionCard>

      <SectionCard title="错题本与重练模式" description="自动保存错题、标注所属章节与难度，并支持立即进行重练。">
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">按章节筛选</span>
            <select
              value={chapterFilter}
              onChange={(event) => setChapterFilter(event.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            >
              <option value="all">全部章节</option>
              {chapterOptions.map((chapter) => (
                <option key={chapter} value={chapter}>
                  {chapter}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-slate-300">
            <span className="mb-2 block">按难度筛选</span>
            <select
              value={difficultyFilter}
              onChange={(event) => setDifficultyFilter(event.target.value as typeof difficultyFilter)}
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
            >
              <option value="all">全部难度</option>
              {Object.entries(difficultyLabelMap).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-4">
          {filteredItems.map((item) => {
            const question = resolveQuestion(item);
            if (!question) {
              return (
                <div key={item.questionId} className="rounded-[24px] border border-dashed border-white/10 bg-black/20 p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">{item.chapterTitle}</span>
                        <span className="rounded-full bg-amber-300/10 px-3 py-1 text-amber-100">{difficultyLabelMap[item.difficulty]}</span>
                        <span className="rounded-full bg-rose-300/10 px-3 py-1 text-rose-100">错题 {item.wrongCount} 次</span>
                      </div>
                      <p className="mt-4 text-base font-semibold text-white">该错题的题干暂未恢复</p>
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        当前浏览器里的旧错题记录还在，但对应题目详情没有同步过来，所以这里先显示占位信息，不会再整块空白。
                      </p>
                    </div>
                    <div className="min-w-[180px] rounded-[20px] border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                      <p>累计正确 {item.correctCount} 次</p>
                      <p className="mt-2">当前正确率 {item.latestAccuracy}%</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteMistake(item.questionId)}
                          className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 px-4 py-2 text-xs text-rose-100 transition hover:bg-rose-300/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          删除错题
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
            const submitted = submittedResults[item.questionId];
            const chosenAnswer = selectedAnswers[item.questionId] ?? "";

            return (
              <div key={item.questionId} className="rounded-[24px] border border-white/10 bg-black/20 p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">{item.chapterTitle}</span>
                      <span className="rounded-full bg-amber-300/10 px-3 py-1 text-amber-100">{difficultyLabelMap[item.difficulty]}</span>
                      <span className="rounded-full bg-rose-300/10 px-3 py-1 text-rose-100">错题 {item.wrongCount} 次</span>
                    </div>
                    <p className="mt-4 text-base font-semibold text-white">{question.stem}</p>
                    <div className="mt-4 grid gap-3">
                      {question.options.map((option) => {
                        const isSelected = chosenAnswer === option;
                        const isAnswer = submitted?.correct !== undefined && question.answer === option;
                        const isWrongSelection = submitted && !submitted.correct && submitted.answer === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={Boolean(submitted)}
                            onClick={() =>
                              setSelectedAnswers((current) => ({
                                ...current,
                                [item.questionId]: option,
                              }))
                            }
                            className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                              isAnswer
                                ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-50"
                                : isWrongSelection
                                  ? "border-rose-300/40 bg-rose-300/10 text-rose-50"
                                  : isSelected
                                    ? "border-sky-300/40 bg-sky-300/10 text-white"
                                    : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                            } disabled:cursor-default disabled:hover:bg-inherit`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    {!submitted ? (
                      <div className="mt-4 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={!chosenAnswer}
                          onClick={() => handleSubmitRetry(item.questionId, question.answer)}
                          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          提交本题答案
                        </button>
                        <p className="text-xs leading-8 text-slate-400">先自己选答案，再提交查看正确答案和解析。</p>
                      </div>
                    ) : (
                      <>
                        <div
                          className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs ${
                            submitted.correct ? "bg-emerald-300/10 text-emerald-50" : "bg-rose-300/10 text-rose-50"
                          }`}
                        >
                          {submitted.correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                          {submitted.correct ? "本次作答正确" : "本次作答错误"}
                        </div>
                        <p className="mt-3 text-sm leading-6 text-slate-300">你的答案：{submitted.answer}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-300">正确答案：{question.answer}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-400">解析：{question.explanation}</p>
                      </>
                    )}
                  </div>
                  <div className="min-w-[180px] rounded-[20px] border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                    <p>累计正确 {item.correctCount} 次</p>
                    <p className="mt-2">当前正确率 {item.latestAccuracy}%</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={!submitted}
                        onClick={() => handleRetryResult(item.questionId, true)}
                        className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        本次答对
                      </button>
                      <button
                        type="button"
                        disabled={!submitted}
                        onClick={() => handleRetryResult(item.questionId, false)}
                        className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        继续巩固
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMistake(item.questionId)}
                        className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 px-4 py-2 text-xs text-rose-100 transition hover:bg-rose-300/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        删除错题
                      </button>
                    </div>
                    {!submitted ? <p className="mt-3 text-xs leading-5 text-slate-400">提交答案后，再选择“本次答对”或“继续巩固”更新统计。</p> : null}
                  </div>
                </div>
              </div>
            );
          })}
          {!filteredItems.length ? (
            <div className="rounded-[24px] border border-white/10 bg-black/20 p-5 text-sm leading-6 text-slate-300">
              当前筛选条件下暂无错题记录，请切换章节或难度后再查看。
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
