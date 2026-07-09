import { ArrowRight, FilePlus2, Mic2, ScanFace, Target } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionCard } from "@/components/layout/SectionCard";

const actions = [
  {
    to: "/knowledge",
    title: "上传课程资料",
    description: "支持 PDF、DOCX、Markdown 等多格式解析与向量索引。",
    icon: FilePlus2,
  },
  {
    to: "/outline",
    title: "继续章节学习",
    description: "查看自动大纲与章节摘要，更新学习状态。",
    icon: ArrowRight,
  },
  {
    to: "/quiz",
    title: "开始在线测验",
    description: "按章节、难度和时间限制生成客观题练习。",
    icon: Target,
  },
  {
    to: "/settings",
    title: "语音与人脸设置",
    description: "管理语音指令、播报反馈、人脸模板与兜底登录。",
    icon: ScanFace,
    extraIcon: Mic2,
  },
];

export function QuickActions() {
  return (
    <SectionCard title="快捷入口" description="围绕学习主流程配置一键操作，便于课程演示时快速切换模块。">
      <div className="grid gap-4 md:grid-cols-2">
        {actions.map(({ to, title, description, icon: Icon, extraIcon: ExtraIcon }) => (
          <Link
            key={title}
            to={to}
            className="group rounded-[24px] border border-white/10 bg-black/20 p-5 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-300/30 hover:bg-emerald-300/10"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                <Icon className="h-5 w-5 text-white" />
              </div>
              {ExtraIcon ? <ExtraIcon className="h-5 w-5 text-slate-400 transition group-hover:text-emerald-200" /> : null}
            </div>
            <h4 className="mt-5 text-lg font-semibold text-white">{title}</h4>
            <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p>
          </Link>
        ))}
      </div>
    </SectionCard>
  );
}
