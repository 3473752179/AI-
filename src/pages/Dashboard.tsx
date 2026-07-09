import { QuickActions } from "@/components/dashboard/QuickActions";
import { ProgressOverview } from "@/components/dashboard/ProgressOverview";
import { AppShell } from "@/components/layout/AppShell";

export default function Dashboard() {
  return (
    <AppShell title="学习总览" subtitle="聚合展示课程进度、推荐学习路径、核心功能入口和当前认证交互状态。">
      <div className="grid gap-5">
        <ProgressOverview />
        <QuickActions />
      </div>
    </AppShell>
  );
}
