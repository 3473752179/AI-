import { AppShell } from "@/components/layout/AppShell";
import { QuizWorkspace } from "@/components/quiz/QuizWorkspace";

export default function Quiz() {
  return (
    <AppShell title="在线测验" subtitle="系统可根据章节知识点自动出题、限时作答、自动评分并输出解析，结果同步进入错题本。">
      <QuizWorkspace />
    </AppShell>
  );
}
