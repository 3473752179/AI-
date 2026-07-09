import { BookOpen, CheckCircle2, CircleDashed, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { SectionCard } from "@/components/layout/SectionCard";
import { api } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import type { ChapterContent, OutlineNode } from "@/types";
import { statusLabelMap } from "@/utils/learning";

const statusIconMap = {
  not_started: CircleDashed,
  in_progress: LoaderCircle,
  completed: CheckCircle2,
};

export function OutlineExplorer() {
  const documents = useAppStore((state) => state.documents);
  const outline = useAppStore((state) => state.outline);
  const chapterContentCache = useAppStore((state) => state.chapterContentCache);
  const assetPreparationStatus = useAppStore((state) => state.assetPreparationStatus);
  const progress = useAppStore((state) => state.progress);
  const selectedChapterId = useAppStore((state) => state.selectedChapterId);
  const selectChapter = useAppStore((state) => state.selectChapter);
  const updateProgress = useAppStore((state) => state.updateProgress);
  const markChapterOpened = useAppStore((state) => state.markChapterOpened);
  const syncProgressWithOutline = useAppStore((state) => state.syncProgressWithOutline);
  const setOutlineCache = useAppStore((state) => state.setOutlineCache);
  const cacheChapterContent = useAppStore((state) => state.cacheChapterContent);
  const clearChapterContentCache = useAppStore((state) => state.clearChapterContentCache);
  const clearQuestionBankCache = useAppStore((state) => state.clearQuestionBankCache);
  const setAssetPreparationState = useAppStore((state) => state.setAssetPreparationState);
  const setDocuments = useAppStore((state) => state.setDocuments);
  const [content, setContent] = useState<ChapterContent | null>(null);
  const [loadingOutline, setLoadingOutline] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [error, setError] = useState("");
  const initialOutlineRequestedRef = useRef(false);
  const loadingChapterIdRef = useRef("");
  const mismatchRefreshFingerprintRef = useRef("");

  const chapters = useMemo(() => outline.filter((item) => item.level === "chapter"), [outline]);
  const activeChapterId = chapters.some((item) => item.id === selectedChapterId) ? selectedChapterId : chapters[0]?.id ?? "";

  const refreshOutline = async (force = false) => {
    if (!force) {
      if (chapters.length && assetPreparationStatus !== "ready") {
        setAssetPreparationState("ready", "outline-cache");
      }
      const recentOpenedChapterId = progress
        .filter((item) => item.lastOpenedAt)
        .sort((a, b) => new Date(b.lastOpenedAt ?? "").getTime() - new Date(a.lastOpenedAt ?? "").getTime())[0]?.chapterId;
      const nextSelectedChapter =
        chapters.find((item) => item.id === selectedChapterId) ??
        chapters.find((item) => item.id === recentOpenedChapterId) ??
        chapters[0];
      if (nextSelectedChapter && nextSelectedChapter.id !== selectedChapterId) {
        selectChapter(nextSelectedChapter.id);
      }
      return;
    }

    try {
      setLoadingOutline(true);
      setError("");
      setAssetPreparationState("preparing", force ? "outline-regenerate" : "outline-initial");
      const result = await api.generateOutline();
      setOutlineCache(result);
      clearChapterContentCache();
      clearQuestionBankCache();
      syncProgressWithOutline(result);
      const chapterList = result.filter((item) => item.level === "chapter");
      const nextSelectedChapter =
        chapterList.find((item) => item.id === selectedChapterId) ??
        chapterList.find((item) => item.id === (progress
          .filter((item) => item.lastOpenedAt)
          .sort((a, b) => new Date(b.lastOpenedAt ?? "").getTime() - new Date(a.lastOpenedAt ?? "").getTime())[0]?.chapterId)) ??
        chapterList[0];
      if (nextSelectedChapter) {
        selectChapter(nextSelectedChapter.id);
      }
      setAssetPreparationState("ready", force ? "outline-regenerate" : "outline-cache");
    } catch (requestError) {
      setAssetPreparationState("failed", force ? "outline-regenerate" : "outline-initial");
      setError(requestError instanceof Error ? requestError.message : "大纲生成失败");
    } finally {
      setLoadingOutline(false);
    }
  };

  useEffect(() => {
    const syncDocuments = async () => {
      try {
        const latestDocuments = await api.listDocuments();
        setDocuments(latestDocuments);
      } catch {
        // Keep existing cache if the document sync check fails.
      }
    };
    void syncDocuments();
  }, [setDocuments]);

  useEffect(() => {
    const docsFingerprint = documents.map((item) => item.id).join("|");
    if (
      documents.length > 0 &&
      chapters.length > 0 &&
      chapters.length < documents.length &&
      mismatchRefreshFingerprintRef.current !== docsFingerprint
    ) {
      mismatchRefreshFingerprintRef.current = docsFingerprint;
      void refreshOutline(true);
      return;
    }
    if (!chapters.length && !initialOutlineRequestedRef.current) {
      initialOutlineRequestedRef.current = true;
      void refreshOutline(true);
      return;
    }
    void refreshOutline();
  }, [chapters.length, documents, outline, progress, selectedChapterId]);

  useEffect(() => {
    if (!activeChapterId) {
      setContent(null);
      loadingChapterIdRef.current = "";
      return;
    }
    const cachedContent = chapterContentCache[activeChapterId];
    if (cachedContent) {
      setContent(cachedContent);
      markChapterOpened(cachedContent.chapterId, cachedContent.title);
      setLoadingContent(false);
      loadingChapterIdRef.current = "";
      if (assetPreparationStatus !== "ready") {
        setAssetPreparationState("ready", "chapter-cache");
      }
      return;
    }
    if (loadingChapterIdRef.current === activeChapterId) {
      return;
    }
    const loadContent = async () => {
      try {
        loadingChapterIdRef.current = activeChapterId;
        setLoadingContent(true);
        setContent(null);
        setError("");
        setAssetPreparationState("preparing", "chapter-content");
        const result = await api.getChapterContent(activeChapterId);
        setContent(result);
        cacheChapterContent(result);
        markChapterOpened(result.chapterId, result.title);
        setAssetPreparationState("ready", "chapter-cache");
      } catch (requestError) {
        setAssetPreparationState("failed", "chapter-content");
        setError(requestError instanceof Error ? requestError.message : "章节学习内容加载失败");
      } finally {
        loadingChapterIdRef.current = "";
        setLoadingContent(false);
      }
    };
    void loadContent();
  }, [activeChapterId, assetPreparationStatus, cacheChapterContent, chapterContentCache, markChapterOpened, setAssetPreparationState]);

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <SectionCard title="自动课程大纲" description="基于知识库内容归纳章、节两级结构，支持快速定位学习内容。">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {loadingOutline
              ? "正在重新生成大纲..."
              : assetPreparationStatus === "preparing"
                ? "系统正在后台准备大纲和章节内容..."
                : chapters.length
                  ? `已生成 ${chapters.length} 个章节`
                  : "暂无可用章节"}
          </span>
          <button
            type="button"
            onClick={() => void refreshOutline(true)}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs text-slate-200 transition hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新生成
          </button>
        </div>
        <div className="space-y-4">
          {chapters
            .filter((item) => item.level === "chapter")
            .map((chapter) => {
              const chapterSections = outline.filter((item) => (item.parentId ?? item.parent_id) === chapter.id);
              const chapterProgress = progress.find((item) => item.chapterId === chapter.id);
              const Icon = statusIconMap[chapterProgress?.status ?? "not_started"];
              return (
                <div
                  key={chapter.id}
                  className={`rounded-[24px] border p-4 transition ${
                    activeChapterId === chapter.id ? "border-emerald-300/30 bg-emerald-300/10" : "border-white/10 bg-black/20"
                  }`}
                >
                  <button type="button" className="w-full text-left" onClick={() => selectChapter(chapter.id)}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-base font-semibold text-white">{chapter.title}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-300">{chapter.summary}</p>
                      </div>
                      <Icon className="mt-1 h-5 w-5 text-emerald-200" />
                    </div>
                  </button>
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                    {chapterSections.map((section) => (
                      <div key={section.id} className="rounded-2xl bg-white/5 px-3 py-2 text-sm text-slate-200">
                        {section.title}
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">状态：{statusLabelMap[chapterProgress?.status ?? "not_started"]}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateProgress(chapter.id, "in_progress", chapter.title)}
                        className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-200 transition hover:bg-white/10"
                      >
                        标记学习中
                      </button>
                      <button
                        type="button"
                        onClick={() => updateProgress(chapter.id, "completed", chapter.title)}
                        className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-950 transition hover:bg-emerald-100"
                      >
                        标记完成
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          {!loadingOutline && !chapters.length ? (
            <div className="rounded-[24px] border border-white/10 bg-black/20 p-4 text-sm leading-6 text-slate-300">
              {assetPreparationStatus === "preparing"
                ? "系统正在后台提前准备章节大纲，请稍等片刻后再进入，本页不会现场重新生成。"
                : "请先在知识库页面上传课程资料，再等待系统后台准备真实课程大纲。"}
            </div>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="章节学习内容" description="根据知识库内容生成章节摘要与分段要点，支持分块阅读与进度更新。">
        {loadingContent ? (
          <div className="flex min-h-64 items-center justify-center rounded-[24px] border border-white/10 bg-black/20">
            <div className="inline-flex items-center gap-3 text-sm text-slate-300">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              正在生成章节学习内容...
            </div>
          </div>
        ) : content ? (
          <>
            <div className="rounded-[24px] border border-sky-300/20 bg-sky-300/10 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                  <BookOpen className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-white">{content.title}</p>
                  <p className="mt-1 text-sm text-slate-200">{content.summary}</p>
                </div>
              </div>
              <div className="mt-4 text-xs text-slate-300">
                生成方式：{content.source === "deepseek" ? "DeepSeek API" : "本地规则兜底"}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {content.highlights.map((item) => (
                  <span key={item} className="rounded-full bg-white/10 px-3 py-2 text-xs text-slate-100">
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-5 grid gap-4">
              {content.pages.map((page, index) => (
                <div key={page.heading} className="rounded-[24px] border border-white/10 bg-black/20 p-5">
                  <p className="text-xs uppercase tracking-[0.3em] text-emerald-200">学习片段 {index + 1}</p>
                  <h4 className="mt-3 text-lg font-semibold text-white">{page.heading}</h4>
                  <p className="mt-3 text-sm leading-7 text-slate-300">{page.content}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-[24px] border border-white/10 bg-black/20 p-5 text-sm leading-6 text-slate-300">
            {error ||
              (assetPreparationStatus === "preparing"
                ? "系统正在后台提前准备该章节学习内容，准备完成后再次进入即可直接查看。"
                : "请选择左侧章节后查看学习内容。")}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
