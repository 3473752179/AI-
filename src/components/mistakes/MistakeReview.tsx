import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMemo } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { mistakeItems, questionBank, useAppStore } from "@/store/useAppStore";
import { difficultyLabelMap } from "@/utils/learning";

const trendData = [
  { week: "第1周", accuracy: 22 },
  { week: "第2周", accuracy: 38 },
  { week: "第3周", accuracy: 57 },
  { week: "第4周", accuracy: 71 },
];

export function MistakeReview() {
  const retryMistake = useAppStore((state) => state.retryMistake);
  const items = mistakeItems();
  const questions = useMemo(() => questionBank(), []);

  return (
    <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
      <SectionCard title="错题趋势统计" description="跟踪错题重练正确率变化趋势，便于展示学习效果是否持续提升。">
        <div className="h-72 rounded-[24px] border border-white/10 bg-black/20 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData}>
              <XAxis dataKey="week" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip />
              <Line type="monotone" dataKey="accuracy" stroke="#34d399" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 rounded-[24px] border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm leading-6 text-slate-100">
          当前趋势显示错题正确率由 22% 提升到 71%，可作为测试总结报告中的学习效果分析数据。
        </div>
      </SectionCard>

      <SectionCard title="错题本与重练模式" description="自动保存错题、标注所属章节与难度，并支持立即进行重练。">
        <div className="grid gap-4">
          {items.map((item) => {
            const question = questions.find((questionItem) => questionItem.id === item.questionId);
            if (!question) {
              return null;
            }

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
                    <p className="mt-3 text-sm leading-6 text-slate-300">正确答案：{question.answer}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-400">解析：{question.explanation}</p>
                  </div>
                  <div className="min-w-[180px] rounded-[20px] border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                    <p>累计正确 {item.correctCount} 次</p>
                    <p className="mt-2">当前正确率 {item.latestAccuracy}%</p>
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => retryMistake(item.questionId, true)}
                        className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-100"
                      >
                        本次答对
                      </button>
                      <button
                        type="button"
                        onClick={() => retryMistake(item.questionId, false)}
                        className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-200 transition hover:bg-white/10"
                      >
                        继续巩固
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
