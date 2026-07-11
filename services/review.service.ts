/**
 * Weekly Review service.
 * Calls /api/review on the backend and provides local fallback.
 */

import type { AppData, WeeklyReview } from "@/types";
import { weeklyStats } from "@/features/progress/stats";
import { categoryDistribution } from "@/features/progress/stats";
import { localDateKey } from "@/utils/dates";

function apiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  return configured ? `${configured}/api/review` : "/api/review";
}

function getWeekStartDate(timezone?: string): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  return monday.toISOString().slice(0, 10);
}

function buildLocalReview(data: AppData): WeeklyReview {
  if (!data.profile) throw new Error("Perfil não encontrado");
  const stats = weeklyStats(data);
  const cats = categoryDistribution(data);
  const categoryBreakdown: Record<string, number> = {};
  cats.forEach((c) => { categoryBreakdown[c.category] = c.count; });

  const weekStart = getWeekStartDate(data.profile.timezone);

  const completionRate = stats.completion;
  const topCategory = cats[0]?.category ?? "pessoal";

  return {
    weekStartDate: weekStart,
    completionRate,
    totalXp: stats.xp,
    totalFocusMinutes: stats.focusMinutes,
    categoryBreakdown,
    topInsight:
      completionRate >= 80
        ? `Semana excepcional: ${completionRate}% de conclusão. Você manteve o ritmo.`
        : completionRate >= 50
          ? `Metade do caminho: ${completionRate}% concluído. Há espaço para crescer.`
          : `Semana desafiadora com ${completionRate}% de conclusão. A retomada começa hoje.`,
    summary: `Você completou ${stats.daysCompleted} dias de ${stats.days.length}, acumulou ${stats.xp} XP e ${stats.focusMinutes} minutos de foco.`,
    achievements:
      stats.completion >= 70
        ? ["Manteve consistência semanal", `Foco: ${stats.focusMinutes} minutos`]
        : ["Sobreviveu à semana"],
    nextWeekFocus: `Continue priorizando "${topCategory}" e tente adicionar pelo menos mais uma sessão de foco.`,
    recommendations: [
      completionRate < 50
        ? "Reduza o número de tarefas diárias para 2-3 no máximo."
        : "Mantenha o ritmo atual e adicione um desafio semanal.",
      stats.focusMinutes < 60
        ? "Adicione pelo menos uma sessão de foco de 25 minutos por dia."
        : "Aumente a duração das sessões de foco para 50 minutos.",
      data.progress.currentStreak === 0
        ? "Recomece com uma tarefa pequena para restabelecer a sequência."
        : `Continue a sequência de ${data.progress.currentStreak} dias.`,
    ],
    source: "local" as const,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateWeeklyReview(
  data: AppData,
  signal?: AbortSignal,
): Promise<WeeklyReview> {
  if (!data.profile) return buildLocalReview(data);

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return buildLocalReview(data);
  }

  const stats = weeklyStats(data);
  const cats = categoryDistribution(data);
  const categoryBreakdown: Record<string, number> = {};
  cats.forEach((c) => { categoryBreakdown[c.category] = c.count; });

  try {
    const response = await fetch(apiUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: data.profile,
        weekStats: {
          completionRate: stats.completion,
          totalXp: stats.xp,
          totalFocusMinutes: stats.focusMinutes,
          daysCompleted: stats.daysCompleted,
          categoryBreakdown,
          topAchievements: data.progress.achievements.slice(-5).map((a) => a.title),
        },
        clientId: data.installationId,
        requestId: `review-${Date.now()}`,
      }),
      signal,
    });

    if (!response.ok) return buildLocalReview(data);

    const payload = await response.json() as { review?: Record<string, unknown> };
    if (!payload.review) return buildLocalReview(data);

    const weekStart = getWeekStartDate(data.profile.timezone);
    return {
      weekStartDate: weekStart,
      completionRate: stats.completion,
      totalXp: stats.xp,
      totalFocusMinutes: stats.focusMinutes,
      categoryBreakdown,
      topInsight: String(payload.review.topInsight ?? ""),
      summary: String(payload.review.summary ?? ""),
      achievements: Array.isArray(payload.review.achievements)
        ? (payload.review.achievements as string[]).slice(0, 5)
        : [],
      nextWeekFocus: String(payload.review.nextWeekFocus ?? ""),
      recommendations: Array.isArray(payload.review.recommendations)
        ? (payload.review.recommendations as string[]).slice(0, 5)
        : [],
      source: "ai" as const,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return buildLocalReview(data);
  }
}
