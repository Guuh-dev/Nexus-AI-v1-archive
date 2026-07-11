import type { AppData } from "@/types";
import { calculateLevel } from "./levels";
import { localDateKey } from "./dates";

/**
 * Builds a safe, summarized context snapshot for the Nexus Brain.
 * This is what gets sent to the AI — never raw profile data, always sanitized summaries.
 */
export function buildBrainContext(data: AppData): string {
  if (!data.profile) return "Perfil não configurado ainda.";

  const profile = data.profile;
  const level = calculateLevel(data.progress.totalXp);
  const today = localDateKey(new Date(), profile.timezone);

  // Today's plan summary
  const plan = data.activePlan;
  const todayCompleted = plan?.tasks.filter((t) => t.completed).length ?? 0;
  const todayTotal = plan?.tasks.length ?? 0;
  const missionDone = plan?.mainMission.completed ?? false;
  const todayXp = plan
    ? (plan.tasks.filter((t) => t.completed).reduce((s, t) => s + t.xp, 0)) +
      (plan.mainMission.completed ? plan.mainMission.xp : 0)
    : 0;

  // Weekly stats (last 7 days)
  const weekDays = data.history.slice(-7);
  const weekCompletion =
    weekDays.length > 0
      ? Math.round(weekDays.reduce((s, d) => s + d.completionPercentage, 0) / weekDays.length)
      : 0;
  const weekXp = weekDays.reduce((s, d) => s + d.xpEarned, 0);

  // Focus stats
  const totalFocusSessions = data.progress.focusSessions.filter((s) => s.status === "completed").length;
  const totalFocusMinutes = Math.floor(
    data.progress.focusSessions.reduce((s, fs) => s + fs.elapsedSeconds, 0) / 60,
  );

  // Attributes
  const attrs = Object.entries(data.progress.attributes)
    .map(([name, value]) => `${name}=${value}`)
    .join(", ");

  const lines = [
    `Usuário: ${profile.nickname}`,
    `Missão: ${profile.mainGoal}`,
    `Prazo: ${profile.deadline ?? "não definido"}`,
    `Nível: ${level.level} (${level.title}) • ${data.progress.totalXp} XP total`,
    `Streak: ${data.progress.currentStreak} dias`,
    `Hoje (${today}): ${todayCompleted}/${todayTotal} tarefas • missão ${missionDone ? "concluída" : "em andamento"} • ${todayXp} XP`,
    `Semana: ${weekCompletion}% conclusão • ${weekXp} XP`,
    `Foco: ${totalFocusSessions} sessões • ${totalFocusMinutes} min total`,
    `Atributos: ${attrs}`,
    `Energia: ${profile.energyLevel} • Intensidade: ${profile.intensity}`,
    `Tom preferido: ${profile.assistantTone}`,
  ];

  return lines.join("\n");
}

/**
 * Summarizes a conversation into a compact memory snapshot.
 * Used to keep context across turns without growing the context window indefinitely.
 */
export function summarizeMemory(
  existingSnapshot: string | undefined,
  messages: Array<{ role: string; content: string }>,
): string {
  if (messages.length === 0) return existingSnapshot ?? "";
  const lastTurns = messages.slice(-6);
  const summary = lastTurns
    .filter((m) => m.role !== "system")
    .map((m) => `${m.role === "user" ? "Usuário" : "Nexus"}: ${m.content.slice(0, 200)}`)
    .join("\n");
  return summary;
}
