import { BookMarked, Clock3, Trophy } from "lucide-react";
import { RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";

import { SectionCard } from "@/components/layout/SectionCard";
import { useAppStore } from "@/store/useAppStore";
import { getCompletedCount, getProgressPercentage, statusLabelMap } from "@/utils/learning";

export function ProgressOverview() {
  const progress = useAppStore((state) => state.progress);
  const percentage = getProgressPercentage(progress);
  const completed = getCompletedCount(progress);
  const current = progress.find((item) => item.status === "in_progress");

  const stats = [
    { label: "已完成章节", value: `${completed}/${progress.length}`, icon: Trophy },
    { label: "当前学习", value: current ? current.title : "暂无", icon: BookMarked },
    { label: "当前状态", value: current ? statusLabelMap[current.status] : "未开始", icon: Clock3 },
  ];

  return (
    <SectionCard title="学习进度看板" description="支持持久化记录章节状态，并通过图表与状态卡片快速掌握课程进展。">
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
