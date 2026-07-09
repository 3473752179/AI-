import { BookMarked, Clock3, RotateCcw, Trophy } from "lucide-react";
import { RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import { useMemo } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { useAppStore } from "@/store/useAppStore";
import type { ProgressRecord } from "@/types";
import { getCompletedCount, getProgressPercentage, statusLabelMap } from "@/utils/learning";

export function ProgressOverview() {
  const outline = useAppStore((state) => state.outline);
  const progress = useAppStore((state) => state.progress);
  const resetProgress = useAppStore((state) => state.resetProgress);
  const chapters = useMemo(() => outline.filter((item) => item.level === "chapter"), [outline]);
  const hasStudyData = chapters.length > 0 || progress.length > 0;

  const displayProgress = useMemo<ProgressRecord[]>(() => {
    if (!chapters.length) {
      return progress;
    }

    return chapters.map((chapter) => {
      const matched = progress.find((item) => item.chapterId === chapter.id);
      if (matched) {
        return {
          ...matched,
          title: chapter.title,
        };
      }

      return {
        chapterId: chapter.id,
        title: chapter.title,
        status: "not_started",
        updatedAt: "",
      };
    });
  }, [chapters, progress]);

  const percentage = getProgressPercentage(displayProgress);
  const completed = getCompletedCount(displayProgress);
  const recentOpenedProgress = [...displayProgress]
    .filter((item) => item.lastOpenedAt)
    .sort((a, b) => new Date(b.lastOpenedAt ?? "").getTime() - new Date(a.lastOpenedAt ?? "").getTime())[0];
  const totalChapters = displayProgress.length;

  const stats = [
    { label: "已完成章节", value: hasStudyData ? `${completed}/${totalChapters}` : "暂无章节", icon: Trophy },
    { label: "当前学习", value: recentOpenedProgress?.title ?? "暂无学习记录", icon: BookMarked },
    {
      label: "当前状态",
      value: recentOpenedProgress ? statusLabelMap[recentOpenedProgress.status] : "暂无学习记录",
      icon: Clock3,
    },
  ];

  return (
    <SectionCard title="学习进度看板" description="支持持久化记录章节状态，并通过图表与状态卡片快速掌握课程进展。">
      <div className="mb-4 flex items-center justify-end">
        <button
          type="button"
          onClick={resetProgress}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs text-slate-200 transition hover:bg-white/10"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置学习进度
        </button>
      </div>
      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <div className="rounded-[24px] border border-emerald-300/20 bg-emerald-300/10 p-4">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="65%"
                outerRadius="95%"
                barSize={20}
                data={[{ name: "完成率", value: percentage, fill: "#34d399" }]}
                startAngle={90}
                endAngle={-270}
              >
                <RadialBar dataKey="value" background cornerRadius={12} />
              </RadialBarChart>
            </ResponsiveContainer>
          </div>
          <div className="-mt-8 text-center">
            <p className="text-sm text-emerald-100">综合完成率</p>
            <p className="mt-1 text-4xl font-semibold text-white">{percentage}%</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {stats.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-[24px] border border-white/10 bg-black/20 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                <Icon className="h-5 w-5 text-sky-200" />
              </div>
              <p className="mt-4 text-sm text-slate-400">{label}</p>
              <p className="mt-2 text-lg font-semibold text-white">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  );
}
