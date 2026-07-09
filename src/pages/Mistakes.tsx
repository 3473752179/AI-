import { AppShell } from "@/components/layout/AppShell";
import { MistakeReview } from "@/components/mistakes/MistakeReview";

export default function Mistakes() {
  return (
    <AppShell title="错题复盘" subtitle="自动归档答错题目，支持按章节和难度追踪掌握趋势，并通过重练功能强化薄弱点。">
      <MistakeReview />
    </AppShell>
  );
}
