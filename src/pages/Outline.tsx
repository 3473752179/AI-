import { AppShell } from "@/components/layout/AppShell";
import { OutlineExplorer } from "@/components/study/OutlineExplorer";

export default function Outline() {
  return (
    <AppShell title="课程大纲与章节学习" subtitle="自动生成章、节级课程结构，并按章节输出总结内容、关键知识点和学习状态。">
      <OutlineExplorer />
    </AppShell>
  );
}
