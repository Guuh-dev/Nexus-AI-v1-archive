import type { AppData, Category } from "@/types";
import { localDateKey } from "@/utils/dates";

export type DayStat = {
  date: string;
  completionPercentage: number;
  xpEarned: number;
  focusMinutes: number;
  countedForStreak: boolean;
};

/**
 * Returns the last 7 days of history stats, filling in empty days with zeros.
 * Used by the weekly overview and weekly review.
 */
export function weeklyStats(data: AppData): {
  days: DayStat[];
  completion: number;
  xp: number;
  focusMinutes: number;
  daysCompleted: number;
} {
  const timezone = data.profile?.timezone ?? "America/Sao_Paulo";
  const today = localDateKey(new Date(), timezone);

  // Build a map of history entries by date
  const historyMap = new Map<string, DayStat>();
  for (const day of data.history) {
    historyMap.set(day.date, {
      date: day.date,
      completionPercentage: day.completionPercentage,
      xpEarned: day.xpEarned,
      focusMinutes: day.focusMinutes,
      countedForStreak: day.countedForStreak,
    });
  }

  // Also include today's active plan stats
  if (data.activePlan) {
    const plan = data.activePlan;
    const completedTasks = plan.tasks.filter((t) => t.completed).length;
    const totalTasks = plan.tasks.length;
    const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const xpEarned =
      plan.tasks.filter((t) => t.completed).reduce((sum, t) => sum + t.xp, 0) +
      (plan.mainMission.completed ? plan.mainMission.xp : 0);
    const focusMinutes = Math.floor(
      data.progress.focusSessions
        .filter((s) => s.completedAt.slice(0, 10) === plan.date)
        .reduce((sum, s) => sum + s.elapsedSeconds, 0) / 60,
    );
    historyMap.set(plan.date, {
      date: plan.date,
      completionPercentage,
      xpEarned,
      focusMinutes,
      countedForStreak: completionPercentage >= 70,
    });
  }

  // Generate last 7 days
  const days: DayStat[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    days.push(historyMap.get(dateKey) ?? {
      date: dateKey,
      completionPercentage: 0,
      xpEarned: 0,
      focusMinutes: 0,
      countedForStreak: false,
    });
  }

  const activeDays = days.filter((d) => d.xpEarned > 0 || d.completionPercentage > 0);
  const completion = activeDays.length > 0
    ? Math.round(activeDays.reduce((sum, d) => sum + d.completionPercentage, 0) / activeDays.length)
    : 0;
  const xp = days.reduce((sum, d) => sum + d.xpEarned, 0);
  const focusMinutes = days.reduce((sum, d) => sum + d.focusMinutes, 0);
  const daysCompleted = days.filter((d) => d.countedForStreak).length;

  return { days, completion, xp, focusMinutes, daysCompleted };
}

export type CategoryStat = {
  category: Category;
  count: number;
  percentage: number;
};

/**
 * Returns task completion counts per category across all history + today.
 */
export function categoryDistribution(data: AppData): CategoryStat[] {
  const counts = new Map<string, number>();

  // From history
  for (const day of data.history) {
    for (const task of day.plan.tasks) {
      if (task.completed) {
        counts.set(task.category, (counts.get(task.category) ?? 0) + 1);
      }
    }
  }

  // From today's plan
  if (data.activePlan) {
    for (const task of data.activePlan.tasks) {
      if (task.completed) {
        counts.set(task.category, (counts.get(task.category) ?? 0) + 1);
      }
    }
  }

  const total = Array.from(counts.values()).reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];

  return Array.from(counts.entries())
    .map(([category, count]) => ({
      category: category as Category,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}
