import { AppShell } from "@/components/layout/AppShell";
import { SettingsPanel } from "@/components/settings/SettingsPanel";

export default function Settings() {
  return (
    <AppShell title="设置与测试" subtitle="统一管理语音交互、人脸识别状态、系统测试结果与测试总结报告，便于演示与验收。">
      <SettingsPanel />
    </AppShell>
  );
}
