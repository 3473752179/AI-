import { Camera, LoaderCircle, Mic2, ShieldAlert, Volume2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useSpeechAssistant } from "@/hooks/useSpeechAssistant";
import { SectionCard } from "@/components/layout/SectionCard";
import { api } from "@/services/api";
import { testReports, useAppStore } from "@/store/useAppStore";

export function SettingsPanel() {
  const navigate = useNavigate();
  const voiceEnabled = useAppStore((state) => state.voiceEnabled);
  const toggleVoice = useAppStore((state) => state.toggleVoice);
  const setLastVoiceCommand = useAppStore((state) => state.setLastVoiceCommand);
  const faceHint = useAppStore((state) => state.faceHint);
  const reports = testReports();
  const { supported, listening, startListening, speak } = useSpeechAssistant();
  const [voiceMessage, setVoiceMessage] = useState("可点击下方命令词按钮，或使用浏览器麦克风进行真实语音识别。");

  const commandExamples = ["打开学习", "开始测验", "查看进度", "查看错题"];

  return (
    <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
      <div className="space-y-5">
        <SectionCard title="语音控制设置" description="支持开启或关闭语音输入，并通过命令词切换主要学习模块。">
          <button
            type="button"
            onClick={toggleVoice}
            className={`flex w-full items-center justify-between rounded-[24px] border px-4 py-4 transition ${
              voiceEnabled ? "border-emerald-300/30 bg-emerald-300/10" : "border-white/10 bg-black/20"
            }`}
          >
            <span className="flex items-center gap-3 text-white">
              <Mic2 className="h-5 w-5" />
              语音识别开关
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-200">{voiceEnabled ? "已开启" : "已关闭"}</span>
          </button>

          <button
            type="button"
            disabled={!voiceEnabled || !supported || listening}
            onClick={async () => {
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
            }}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {listening ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mic2 className="h-4 w-4" />}
            {listening ? "正在聆听..." : "开始真实语音识别"}
          </button>
          <p className="mt-3 text-sm leading-6 text-slate-300">{voiceMessage}</p>

          <div className="mt-4 grid gap-3">
            {commandExamples.map((command) => (
              <button
                key={command}
                type="button"
                onClick={async () => {
                  const result = await api.voiceCommand(command);
                  setLastVoiceCommand(result);
                  speak(result.reply);
                  if (result.targetRoute) {
                    navigate(result.targetRoute);
                  }
                }}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/10"
              >
                <span>{command}</span>
                <Volume2 className="h-4 w-4 text-emerald-200" />
              </button>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="人脸识别状态" description="采用本地模板比对与简单活体动作机制，并在失败时提示备用登录方式。">
          <div className="rounded-[24px] border border-sky-300/20 bg-sky-300/10 p-4">
            <div className="flex items-center gap-3 text-white">
              <Camera className="h-5 w-5" />
              摄像头与活体检测
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-100">{faceHint}</p>
          </div>
          <div className="mt-4 rounded-[24px] border border-amber-300/20 bg-amber-300/10 p-4 text-sm leading-6 text-amber-50">
            <div className="flex items-center gap-2 font-medium">
              <ShieldAlert className="h-4 w-4" />
              兜底策略
            </div>
            <p className="mt-2">人脸识别失败时，系统会明确提示用户检查光线环境，并切换为账号密码登录，避免阻塞主要使用流程。</p>
          </div>
          <p className="mt-3 text-xs text-slate-400">{supported ? "当前浏览器支持 Web Speech API。" : "当前浏览器不支持 Web Speech API，请使用 Chrome 内核浏览器。"}</p>
        </SectionCard>
      </div>

      <SectionCard title="测试中心与报告" description="集中展示单元测试、系统测试与测试总结，方便课程验收与报告撰写。">
        <div className="grid gap-4">
          {reports.map((report) => (
            <div key={report.id} className="rounded-[24px] border border-white/10 bg-black/20 p-5">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-base font-semibold text-white">{report.title}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{report.description}</p>
                </div>
                <div className="rounded-[20px] border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-50">
                  通过率 {report.passRate}
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-400">更新时间：{report.updatedAt}</div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
