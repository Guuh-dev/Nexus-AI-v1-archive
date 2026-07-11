import { Platform } from "react-native";
import type { AppData, WidgetPayload } from "@/types";
import { getColors } from "@/theme/theme";

export type WidgetAction = { id: string; type: "set_task_completed" | "open_capture" | "start_focus"; taskId?: string; completed?: boolean; createdAt: string };

function createPayload(data: AppData): WidgetPayload | null {
  if (!data.activePlan) return null;
  const level = Math.max(1, Math.floor(data.progress.totalXp / 500) + 1);
  const focusMinutes = Math.floor(data.progress.focusSessions.reduce((sum, session) => sum + (session.totalFocusSeconds ?? session.elapsedSeconds), 0) / 60);
  return {
    schemaVersion: 2,
    date: data.activePlan.date,
    mainMission: data.preferences.widget.privacyMode ? "Missão protegida" : data.activePlan.mainMission.title,
    tasks: data.activePlan.tasks.slice(0, 5).map((task) => ({ id: task.id, title: data.preferences.widget.privacyMode ? "Tarefa privada" : task.title, completed: task.completed, xp: task.xp })),
    completedCount: data.activePlan.tasks.filter((task) => task.completed).length,
    totalCount: data.activePlan.tasks.length,
    streak: data.progress.currentStreak,
    totalXp: data.progress.totalXp,
    level,
    focusMinutes,
    activeOperation: data.operations.find((operation) => operation.status === "ativa")?.title,
    instances: data.preferences.widget.instances,
    appearance: { background: data.preferences.widget.background, showMascot: data.preferences.widget.showMascot, showMission: data.preferences.widget.showMission, showStreak: data.preferences.widget.showStreak, progressStyle: data.preferences.widget.progressStyle, accentColor: getColors(data.preferences).primary },
  };
}

export async function updateAndroidWidget(data: AppData): Promise<void> {
  if (Platform.OS !== "android") return;
  const payload = createPayload(data); if (!payload) return;
  try { const nativeModule = await import("@/modules/nexus-widget/src/NexusWidgetModule"); await nativeModule.default.updateWidget(JSON.stringify(payload)); } catch { /* native widget never blocks app */ }
}

export async function consumeAndroidWidgetActions(): Promise<WidgetAction[]> {
  if (Platform.OS !== "android") return [];
  try { const nativeModule = await import("@/modules/nexus-widget/src/NexusWidgetModule"); const raw = await nativeModule.default.consumeActions(); const parsed = JSON.parse(raw) as unknown; return Array.isArray(parsed) ? parsed.filter((item): item is WidgetAction => Boolean(item && typeof item === "object" && "id" in item && "type" in item)) : []; } catch { return []; }
}
export { createPayload as createWidgetPayload };
