/**
 * Quick Capture service.
 * Converts a natural-language phrase into a structured task.
 * Uses the backend API; falls back to local inference on error.
 */

import type { Profile, QuickCaptureResult } from "@/types";
import { sanitizeText } from "@/utils/text";
import { CATEGORIES } from "@/types";

function apiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  return configured ? `${configured}/api/quick-capture` : "/api/quick-capture";
}

function localCapture(input: string, profile?: Pick<Profile, "priorities" | "mainGoal" | "availableMinutes">): QuickCaptureResult {
  const lower = input.toLowerCase();
  const category =
    lower.match(/\b(estudar|aprender|ler|curso|livro|estud)\b/) ? "estudos" as const :
    lower.match(/\b(treinar|academia|exerc|saud|água|dormir|saude)\b/) ? "saude" as const :
    lower.match(/\b(dinheiro|renda|vend|cliente|proposta|cobrar|receita)\b/) ? "dinheiro" as const :
    lower.match(/\b(código|progr|app|site|projeto|portf|develop)\b/) ? "desenvolvimento" as const :
    lower.match(/\b(organiz|limpar|arrum|arquiv|planilha|agenda)\b/) ? "organizacao" as const :
    profile?.priorities?.[0] ?? "pessoal" as const;

  const priority =
    lower.match(/\b(urgente|importante|crítico|hoje|agora|prioridade)\b/) ? "alta" as const :
    lower.match(/\b(depois|talvez|quando|puder|futuramente)\b/) ? "baixa" as const :
    "media" as const;

  const xp = priority === "alta" ? 50 : priority === "media" ? 30 : 15;
  const estimatedMinutes = 30;

  return {
    title: input.slice(0, 120),
    category,
    priority,
    estimatedMinutes,
    xp,
  };
}

export async function quickCapture(
  input: string,
  profile: Pick<Profile, "priorities" | "mainGoal" | "availableMinutes">,
  clientId: string,
  signal?: AbortSignal,
): Promise<QuickCaptureResult> {
  const safeInput = sanitizeText(input, 500);
  if (!safeInput || safeInput.trim().length < 2) {
    throw new Error("Escreva pelo menos uma frase para capturar.");
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return localCapture(safeInput, profile);
  }

  try {
    const response = await fetch(apiUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: safeInput,
        profile: {
          priorities: profile.priorities,
          mainGoal: profile.mainGoal,
          availableMinutes: profile.availableMinutes,
        },
        clientId,
        requestId: `capture-${Date.now()}`,
      }),
      signal,
    });

    if (!response.ok) return localCapture(safeInput, profile);

    const data = await response.json() as { task?: Record<string, unknown> };
    if (!data.task) return localCapture(safeInput, profile);

    const task = data.task;
    const title = typeof task.title === "string" && task.title.trim() ? task.title.slice(0, 120) : safeInput.slice(0, 120);
    const category = CATEGORIES.includes(task.category as typeof CATEGORIES[number])
      ? (task.category as QuickCaptureResult["category"])
      : profile.priorities[0] ?? "pessoal";
    const priority = ["alta", "media", "baixa"].includes(task.priority as string)
      ? (task.priority as QuickCaptureResult["priority"])
      : "media";
    const estimatedMinutes = typeof task.estimatedMinutes === "number" && task.estimatedMinutes >= 5
      ? Math.min(240, task.estimatedMinutes)
      : 30;
    const xp = priority === "alta" ? 50 : priority === "media" ? 30 : 15;

    return {
      title,
      category,
      priority,
      estimatedMinutes,
      xp,
      description: typeof task.description === "string" ? task.description.slice(0, 300) : undefined,
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    return localCapture(safeInput, profile);
  }
}
