import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { BookOpenCheck, BrainCircuit, FileStack, LayoutDashboard, LoaderCircle, LogOut, Mic2, ShieldCheck, Target } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { useSpeechAssistant } from "@/hooks/useSpeechAssistant";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

const navItems = [
  { to: "/dashboard", label: "学习总览", icon: LayoutDashboard },
  { to: "/knowledge", label: "知识库管理", icon: FileStack },
  { to: "/outline", label: "章节学习", icon: BookOpenCheck },
  { to: "/quiz", label: "在线测验", icon: Target },
  { to: "/mistakes", label: "错题复盘", icon: BrainCircuit },
  { to: "/settings", label: "设置与测试", icon: Mic2 },
];

interface AppShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const navigate = useNavigate();
  const activeUser = useAppStore((state) => state.activeUser);
  const voiceEnabled = useAppStore((state) => state.voiceEnabled);
  const assetPreparationSource = useAppStore((state) => state.assetPreparationSource);
  const setActiveUser = useAppStore((state) => state.setActiveUser);
  const setLastVoiceCommand = useAppStore((state) => state.setLastVoiceCommand);
  const setOutlineCache = useAppStore((state) => state.setOutlineCache);
  const clearChapterContentCache = useAppStore((state) => state.clearChapterContentCache);
  const clearQuestionBankCache = useAppStore((state) => state.clearQuestionBankCache);
  const setAssetPreparationState = useAppStore((state) => state.setAssetPreparationState);
  const { supported, listening, startListening, speak } = useSpeechAssistant();
  const [voiceMessage, setVoiceMessage] = useState("点击右上角按钮后，可直接说“打开学习”“开始测验”“查看进度”“查看错题”。");

  useEffect(() => {
    if (assetPreparationSource !== "demo-static") {
      return;
    }
    setOutlineCache([]);
    clearChapterContentCache();
    clearQuestionBankCache();
    setAssetPreparationState("idle", "");
  }, [assetPreparationSource, clearChapterContentCache, clearQuestionBankCache, setAssetPreparationState, setOutlineCache]);

  const handleLogout = () => {
    setActiveUser(null);
    navigate("/", { replace: true });
  };

  const handleVoiceNavigate = async () => {
    if (!voiceEnabled) {
      setVoiceMessage("语音识别开关当前已关闭，请先到设置页开启。");
      return;
    }
    try {
      const transcript = await startListening();
      const result = await api.voiceCommand(transcript);
      setLastVoiceCommand(result);
      setVoiceMessage(`识别结果：${transcript}；系统反馈：${result.reply}`);
      speak(result.reply);
      if (result.targetRoute) {
        navigate(result.targetRoute);
      }
    } catch (error) {
      setVoiceMessage(error instanceof Error ? error.message : "语音识别失败");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(34,197,94,0.14),_transparent_22%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.12),_transparent_28%)]" />
      <div className="relative mx-auto flex min-h-screen max-w-[1600px] gap-6 px-4 py-4 md:px-6">
        <aside className="hidden w-[280px] flex-col rounded-[32px] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur xl:flex">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs uppercase tracking-[0.3em] text-emerald-200">
              <ShieldCheck className="h-4 w-4" />
              AI 学习助手
            </div>
            <h1 className="mt-5 text-2xl font-semibold tracking-wide text-white">课程学习闭环原型</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">基于 LangChain、向量知识库、在线测评、人脸认证与语音交互的一体化学习系统。</p>
          </div>

          <nav className="mt-8 space-y-2">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-all duration-200",
                    isActive
                      ? "bg-white text-slate-950 shadow-lg shadow-emerald-500/20"
                      : "text-slate-300 hover:bg-white/10 hover:text-white",
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto rounded-[28px] border border-sky-300/20 bg-sky-400/10 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-sky-200">当前用户</p>
            <p className="mt-3 text-lg font-semibold text-white">{activeUser?.displayName ?? activeUser?.username ?? "未登录"}</p>
            <p className="mt-2 text-sm text-slate-300">用户名：{activeUser?.username ?? "未登录"}</p>
            <p className="mt-2 text-sm text-slate-300">支持本地账号、人脸模板登录和语音快捷控制。</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-slate-100 transition hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
              退出登录 / 切换账号
            </button>
          </div>
        </aside>

        <main className="flex-1 rounded-[32px] border border-white/10 bg-slate-900/85 p-4 shadow-2xl shadow-black/30 backdrop-blur md:p-6">
          <header className="rounded-[28px] border border-white/10 bg-white/5 px-5 py-5 md:px-7">
            <p className="text-xs uppercase tracking-[0.35em] text-emerald-200">学习工作台</p>
            <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className="text-2xl font-semibold tracking-wide text-white md:text-3xl">{title}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{subtitle}</p>
                <p className="mt-3 max-w-3xl text-xs leading-5 text-slate-400">{voiceMessage}</p>
              </div>
              <button
                type="button"
                onClick={handleVoiceNavigate}
                disabled={!supported || listening}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm text-slate-100 transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {listening ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mic2 className="h-4 w-4" />}
                {listening ? "正在识别..." : "开始真实语音识别"}
              </button>
            </div>
          </header>

          <section className="mt-6">{children}</section>
        </main>
      </div>
    </div>
  );
}
