import { Platform } from "react-native";
import type { AppData, WidgetPayload } from "@/types";
import { getColors } from "@/theme/theme";

function createPayload(data: AppData): WidgetPayload | null {
  if (!data.activePlan) return null;
  const visibleTasks = data.activePlan.tasks.slice(0, data.preferences.widget.taskCount);
  return {
    date: data.activePlan.date,
    mainMission: data.preferences.widget.privacyMode ? "Missão protegida" : data.activePlan.mainMission.title,
    tasks: visibleTasks.map((task) => ({
      id: task.id,
      title: data.preferences.widget.privacyMode ? "Tarefa privada" : task.title,
      completed: task.completed,
    })),
    completedCount: data.activePlan.tasks.filter((task) => task.completed).length,
    totalCount: data.activePlan.tasks.length,
    streak: data.progress.currentStreak,
    appearance: {
      background: data.preferences.widget.background,
      showMascot: data.preferences.widget.showMascot,
      showMission: data.preferences.widget.showMission,
      showStreak: data.preferences.widget.showStreak,
      progressStyle: data.preferences.widget.progressStyle,
      accentColor: getColors(data.preferences).primary,
    },
  };
}

export async function updateAndroidWidget(data: AppData): Promise<void> {
  if (Platform.OS !== "android") return;
  const payload = createPayload(data);
  if (!payload) return;
  try {
    const nativeModule = await import("@/modules/nexus-widget/src/NexusWidgetModule");
    await nativeModule.default.updateWidget(JSON.stringify(payload));
  } catch {
    // Widget failures must never affect the main application.
  }
}

export { createPayload as createWidgetPayload };
