import { Camera, Eye, EyeOff, LoaderCircle, LogIn, ScanFace, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { useCameraCapture } from "@/hooks/useCameraCapture";
import { api } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

export function AuthGate() {
  const navigate = useNavigate();
  const activeUser = useAppStore((state) => state.activeUser);
  const setActiveUser = useAppStore((state) => state.setActiveUser);
  const setFaceHint = useAppStore((state) => state.setFaceHint);
  const faceHint = useAppStore((state) => state.faceHint);
  const { videoRef, startCamera, stopCamera, captureFrame, error: cameraError, isReady } = useCameraCapture();

  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("student");
  const [displayName, setDisplayName] = useState("课程实验同学");
  const [password, setPassword] = useState("123456");
  const [message, setMessage] = useState("可直接使用演示账号 `student / 123456` 登录。");
  const [submitting, setSubmitting] = useState(false);

  const title = useMemo(() => (isRegisterMode ? "创建本地学习账号" : "欢迎进入 AI 学习助手"), [isRegisterMode]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const captureLivenessFrames = async () => {
    const waits = [0, 350, 350, 350];
    const frames: string[] = [];
    setFaceHint("请先保持正视镜头，然后做一次明显眨眼或轻微点头，系统会连续采样。");
    for (let index = 0; index < waits.length; index += 1) {
      if (waits[index] > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, waits[index]));
      }
      const frame = captureFrame();
      if (!frame) {
        throw new Error("摄像头连续采样失败，请保持正视镜头后重试。");
      }
      frames.push(frame);
    }
    return frames;
  };

  const buildLivenessPairs = (frames: string[]) => {
    const pairs: Array<{ currentFrame: string; previousFrame: string }> = [];
    for (let index = 1; index < frames.length; index += 1) {
      pairs.push({ previousFrame: frames[index - 1], currentFrame: frames[index] });
    }
    if (frames.length >= 3) {
      pairs.push({ previousFrame: frames[0], currentFrame: frames[2] });
      pairs.push({ previousFrame: frames[1], currentFrame: frames[3] });
    }
    return pairs;
  };

  const runFaceActionWithPairs = async <T,>(
    pairs: Array<{ currentFrame: string; previousFrame: string }>,
    action: (currentFrame: string, previousFrame: string) => Promise<T>,
  ) => {
    let lastError: unknown = null;
    for (let index = 0; index < pairs.length; index += 1) {
      const pair = pairs[index];
      try {
        return await action(pair.currentFrame, pair.previousFrame);
      } catch (error) {
        lastError = error;
        if (!(error instanceof Error) || !error.message.includes("活体检测失败")) {
          throw error;
        }
      }
    }
    throw lastError ?? new Error("未捕捉到有效眨眼过程，请保持正视镜头，先睁眼半秒，再明显眨一次眼后重试。");
  };

  if (activeUser) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(52,211,153,0.18),_transparent_24%),radial-gradient(circle_at_bottom_right,_rgba(56,189,248,0.14),_transparent_24%)]" />
      <div className="relative mx-auto flex min-h-screen max-w-[1380px] items-center gap-8 px-4 py-8 md:px-6">
        <section className="hidden flex-1 xl:block">
          <div className="max-w-xl">
            <p className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-300/10 px-4 py-2 text-xs uppercase tracking-[0.35em] text-emerald-100">
              LangChain 智能学习闭环
            </p>
            <h1 className="mt-6 text-5xl font-semibold leading-tight text-white">把课程资料、章节学习、自动测验和安全认证整合进一个原型系统。</h1>
            <p className="mt-6 text-base leading-8 text-slate-300">
              支持本地知识库构建、课程大纲生成、进度持久化、错题复盘、人脸登录与语音交互，适合课程作业展示和后续扩展。
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {[
                "至少三种格式文档解析与向量索引",
                "章节学习摘要与分页式阅读",
                "限时在线测验与错题重练",
                "人脸识别登录与语音控制",
              ].map((item) => (
                <div key={item} className="rounded-[24px] border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="w-full max-w-[520px] rounded-[32px] border border-white/10 bg-slate-900/85 p-6 shadow-2xl shadow-black/30 backdrop-blur md:p-8">
          <div className="rounded-[28px] border border-white/10 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.35em] text-sky-200">登录与安全认证</p>
            <h2 className="mt-4 text-3xl font-semibold text-white">{title}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">{message}</p>

            <div className="mt-6 space-y-4">
              {isRegisterMode ? (
                <label className="block text-sm text-slate-300">
                  <span className="mb-2 block">昵称</span>
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
                  />
                </label>
              ) : null}
              <label className="block text-sm text-slate-300">
                <span className="mb-2 block">用户名</span>
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none"
                />
              </label>
              <label className="block text-sm text-slate-300">
                <span className="mb-2 block">密码</span>
                <div className="relative">
                  <input
                    value={password}
                    type={showPassword ? "text" : "password"}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 pr-12 text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            </div>

            <div className="mt-6 flex flex-col gap-3 md:flex-row">
              <button
                type="button"
                onClick={async () => {
                  try {
                    setSubmitting(true);
                    if (isRegisterMode) {
                      const response = await api.register(username, displayName, password);
                      setActiveUser(response.user);
                      navigate("/dashboard");
                      return;
                    }
                    const response = await api.login(username, password);
                    setActiveUser(response.user);
                    navigate("/dashboard");
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : "账号或密码错误，请重试。");
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={submitting}
              >
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : isRegisterMode ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                {isRegisterMode ? "注册并进入系统" : "账号密码登录"}
              </button>
              <button
                type="button"
                onClick={() => setIsRegisterMode((prev) => !prev)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/10"
              >
                {isRegisterMode ? "切换到登录" : "没有账号？去注册"}
              </button>
            </div>

            <div className="mt-6 rounded-[24px] border border-sky-300/20 bg-sky-300/10 p-5">
              <div className="flex items-center gap-3 text-white">
                <ScanFace className="h-5 w-5" />
                人脸注册与登录
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-100">{faceHint}</p>
              <div className="mt-4 overflow-hidden rounded-[24px] border border-white/10 bg-black/30">
                <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full object-cover" />
              </div>
              <p className="mt-3 text-xs text-slate-200">{cameraError || (isReady ? "摄像头已连接，请先保持正视镜头，再明显眨眼或轻微点头，系统会连续抓取多帧进行活体检测。" : "正在初始化摄像头...")}</p>
              <div className="mt-4 flex flex-col gap-3 md:flex-row">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setSubmitting(true);
                      const frames = await captureLivenessFrames();
                      const pairs = buildLivenessPairs(frames);
                      const targetUser = activeUser ?? (await api.login(username, password)).user;
                      await runFaceActionWithPairs(pairs, (currentFrame, previousFrame) =>
                        api.registerFace(targetUser.id, currentFrame, previousFrame),
                      );
                      setFaceHint("活体检测通过，人脸模板已保存。");
                      setMessage("已完成人脸注册，后续切换账号后也可以使用真人刷脸登录。");
                    } catch (error) {
                      setMessage(error instanceof Error ? error.message : "人脸注册失败");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={submitting || !isReady}
                >
                  <Camera className="h-4 w-4" />
                  采集并注册人脸
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setSubmitting(true);
                      const frames = await captureLivenessFrames();
                      const pairs = buildLivenessPairs(frames);
                      const response = await runFaceActionWithPairs(pairs, (currentFrame, previousFrame) =>
                        api.loginFace(currentFrame, previousFrame),
                      );
                      setActiveUser(response.user);
                      navigate("/dashboard");
                    } catch (error) {
                      setFaceHint(error instanceof Error ? error.message : "识别失败，请改用账号密码登录。");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-3 text-sm text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={submitting || !isReady}
                >
                  <ScanFace className="h-4 w-4" />
                  实时人脸登录
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
