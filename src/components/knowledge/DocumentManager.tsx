import { DatabaseZap, FileText, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { api } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

const supportedFormats = ["PDF", "DOCX", "TXT", "MD", "PPTX"];

export function DocumentManager() {
  const documents = useAppStore((state) => state.documents);
  const setDocuments = useAppStore((state) => state.setDocuments);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refreshDocuments = async () => {
    const result = await api.listDocuments();
    setDocuments(result);
  };

  useEffect(() => {
    void refreshDocuments();
  }, []);

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <SectionCard title="文档上传与索引" description="上传课程资料后自动解析文本、分块并写入向量索引，支持后续大纲生成和检索。">
        <div className="rounded-[24px] border border-dashed border-emerald-300/30 bg-emerald-300/10 p-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
            <UploadCloud className="h-6 w-6 text-emerald-100" />
          </div>
          <p className="mt-4 text-lg font-semibold text-white">拖拽或选择课程资料</p>
          <p className="mt-2 text-sm leading-6 text-slate-300">已内置多格式解析策略，可覆盖 PDF、DOCX、TXT、Markdown、PPTX 等常见教学资料。</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-emerald-100"
          >
            <UploadCloud className="h-4 w-4" />
            选择文件
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={async (event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length) {
                const errors: string[] = [];
                let successCount = 0;
                try {
                  setBusy(true);
                  setMessage("");
                  for (const file of files) {
                    try {
                      await api.uploadDocument(file);
                      successCount += 1;
                    } catch (error) {
                      errors.push(`${file.name}：${error instanceof Error ? error.message : "上传失败"}`);
                    }
                  }
                  await refreshDocuments();
                  if (errors.length) {
                    setMessage(`成功 ${successCount} 个，失败 ${errors.length} 个。${errors.join("；")}`);
                  } else {
                    setMessage(`已成功上传并显示 ${successCount} 个文件。`);
                  }
                } finally {
                  setBusy(false);
                  event.target.value = "";
                }
              }
            }}
          />
        </div>
        {message ? <p className="mt-4 text-sm leading-6 text-amber-100">{message}</p> : null}

        <div className="mt-5 grid gap-3">
          {supportedFormats.map((format) => (
            <div key={format} className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
              <span>{format}</span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">已支持</span>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="知识库文档列表" description="可查看文档状态、分块数量、索引结果，并支持删除后自动刷新索引。">
        <div className="grid gap-3">
          {documents.map((document) => (
            <div key={document.id} className="rounded-[24px] border border-white/10 bg-black/20 p-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                    <FileText className="h-5 w-5 text-sky-200" />
                  </div>
                  <div>
                    <h4 className="text-base font-semibold text-white">{document.fileName}</h4>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{document.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-200">
                      <span className="rounded-full bg-white/10 px-3 py-1">{document.fileType}</span>
                      <span className="rounded-full bg-white/10 px-3 py-1">{document.chunkCount} 个分块</span>
                      <span className="rounded-full bg-emerald-300/15 px-3 py-1 text-emerald-100">索引 {document.indexStatus}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.refreshIndex();
                        await refreshDocuments();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10 disabled:opacity-60"
                    disabled={busy}
                  >
                    <RefreshCw className="h-4 w-4" />
                    刷新索引
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.deleteDocument(document.id);
                        await refreshDocuments();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-400/10 px-4 py-2 text-sm text-rose-100 transition hover:bg-rose-400/20"
                  >
                    <Trash2 className="h-4 w-4" />
                    删除
                  </button>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
                <span className="flex items-center gap-2 text-slate-300">
                  <DatabaseZap className="h-4 w-4 text-emerald-200" />
                  上传时间 {document.uploadedAt ?? document.uploaded_at}
                </span>
                <span className="text-slate-400">{busy ? "处理中..." : "同步可用于检索与出题"}</span>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
