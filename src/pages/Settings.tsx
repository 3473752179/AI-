import { AppShell } from "@/components/layout/AppShell";
import { SettingsPanel } from "@/components/settings/SettingsPanel";

export default function Settings() {
  return (
    <AppShell title="设置中心" subtitle="统一管理语音交互开关、人脸识别状态与相关使用提示，便于日常演示和个性化调整。">
      <SettingsPanel />
    </AppShell>
  );
}
