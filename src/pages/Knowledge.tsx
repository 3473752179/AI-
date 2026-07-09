import { DocumentManager } from "@/components/knowledge/DocumentManager";
import { AppShell } from "@/components/layout/AppShell";

export default function Knowledge() {
  return (
    <AppShell title="知识库管理" subtitle="完成资料上传、文本解析、向量索引和文档管理，为课程大纲生成与问答检索提供基础。">
      <DocumentManager />
    </AppShell>
  );
}
