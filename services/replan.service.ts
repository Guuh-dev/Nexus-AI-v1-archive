/**
 * Intelligent Replanning service (Feature 2).
 * Provides context-aware replanning with energy level, remaining time, and delay context.
 * Calls the existing /api/generate-plan endpoint with enriched context.
 */

import type { AppData, DailyPlan, EnergyLevel, Task } from "@/types";
import { generatePlan, generateLocalPlan } from "./planning.service";
import { carryOverTasks } from "@/features/planning/rollover";
import { localDateKey } from "@/utils/dates";
import { createId } from "@/utils/ids";

export type ReplanContext = {
  energyLevel: EnergyLevel;
  remainingMinutes: number;
  delayReason?: string;
  completedTaskIds: string[];
};

/**
 * Builds an enriched profile + carryover for intelligent replanning.
 * Adjusts intensity/availableMinutes based on current energy and remaining time,
 * so the AI generates a realistic plan for the rest of the day.
 */
export function buildReplanRequest(
  data: AppData,
  context: ReplanContext,
): Parameters<typeof generatePlan>[0] {
  if (!data.profile) throw new Error("Perfil necessário para replanejar.");

  const date = localDateKey(new Date(), data.profile.timezone);

  // Adjust profile intensity based on energy level
  const intensityMap: Record<EnergyLevel, typeof data.profile.intensity> = {
    baixa: "leve",
    media: "equilibrado",
    alta: "intenso",
  };

  const adjustedProfile = {
    ...data.profile,
    availableMinutes: Math.min(data.profile.availableMinutes, context.remainingMinutes),
    intensity: intensityMap[context.energyLevel],
    energyLevel: context.energyLevel,
    // Encode delay reason and context into the goal reason so the AI understands
    goalReason: [
      data.profile.goalReason,
      context.delayReason ? `[Contexto: ${context.delayReason}]` : "",
      `[Replanejamento às ${new Date().getHours()}h com ${context.remainingMinutes} min disponíveis, energia ${context.energyLevel}]`,
    ].filter(Boolean).join(" "),
  };

  // Carry over only incomplete tasks from the current plan
  const carryOver: Task[] = (data.activePlan?.tasks ?? [])
    .filter((t) => !t.completed && !context.completedTaskIds.includes(t.id))
    .slice(0, 4);

  return {
    profile: adjustedProfile,
    date,
    requestId: createId("replan-smart"),
    clientId: data.installationId,
    carryOver,
  };
}

/**
 * Performs an intelligent replan with context awareness.
 * Falls back to local planning on network errors.
 */
export async function intelligentReplan(
  data: AppData,
  context: ReplanContext,
  signal?: AbortSignal,
): Promise<DailyPlan> {
  const request = buildReplanRequest(data, context);

  try {
    const result = await generatePlan(request, { signal });
    return result.plan;
  } catch {
    if (signal?.aborted) throw new Error("cancelled");
    return generateLocalPlan(request, "Replanejamento local: IA indisponível.");
  }
}
