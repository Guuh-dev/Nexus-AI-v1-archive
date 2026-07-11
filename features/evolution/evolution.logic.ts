import { MAIN_MISSION_XP, PRIORITY_XP } from "@/constants/defaults";
import type {
  AppData,
  BrainContextIndicator,
  BrainMemory,
  Category,
  CoreAttributes,
  ProfessorRoadmapStep,
  QuickCaptureDraft,
  ReplanProposal,
  Task,
  WeeklyReview,
} from "@/types";
import { createId, stableHash } from "@/utils/ids";

const CATEGORY_WORDS: Record<Category, string[]> = {
  desenvolvimento: ["código", "codigo", "programar", "app", "site", "projeto", "github", "bug"],
  estudos: ["estudar", "prova", "aula", "exercício", "exercicio", "livro", "revisar", "curso"],
  dinheiro: ["cliente", "proposta", "vender", "freela", "dinheiro", "orçamento", "orcamento", "pagamento"],
  saude: ["treinar", "correr", "caminhar", "academia", "água", "agua", "sono", "médico", "medico"],
  organizacao: ["organizar", "limpar", "planejar", "arquivo", "agenda", "arrumar"],
  pessoal: ["ligar", "conversar", "comprar", "lembrar", "família", "familia", "amigo"],
};

function localDate(date = new Date()): string { return date.toISOString().slice(0, 10); }
function startOfWeek(date = new Date()): Date {
  const copy = new Date(date); const day = copy.getDay(); copy.setDate(copy.getDate() - day); copy.setHours(0, 0, 0, 0); return copy;
}
function clamp(value: number, min = 0, max = 100): number { return Math.max(min, Math.min(max, Math.round(value))); }

export function inferCategory(text: string): Category {
  const normalized = text.toLocaleLowerCase("pt-BR");
  let winner: Category = "pessoal"; let best = 0;
  (Object.keys(CATEGORY_WORDS) as Category[]).forEach((category) => {
    const score = CATEGORY_WORDS[category].filter((word) => normalized.includes(word)).length;
    if (score > best) { best = score; winner = category; }
  });
  return winner;
}

export function parseQuickCaptureLocal(rawText: string): QuickCaptureDraft {
  const clean = rawText.trim().replace(/\s+/g, " ").slice(0, 1000);
  const lower = clean.toLocaleLowerCase("pt-BR");
  const category = inferCategory(clean);
  const priority = /urgente|hoje|agora|importante|prazo/.test(lower) ? "alta" : /quando der|sem pressa/.test(lower) ? "baixa" : "media";
  const durationMatch = lower.match(/(\d{1,3})\s*(min|minuto|minutos|h|hora|horas)/);
  const estimatedMinutes = durationMatch
    ? Math.min(240, Math.max(5, Number(durationMatch[1]) * (/\bh|hora/.test(durationMatch[2] ?? "") ? 60 : 1)))
    : priority === "alta" ? 45 : 30;
  const now = new Date();
  let scheduledDate: string | undefined;
  if (lower.includes("amanhã") || lower.includes("amanha")) { now.setDate(now.getDate() + 1); scheduledDate = localDate(now); }
  else if (lower.includes("hoje")) scheduledDate = localDate(now);
  const recurrence = /todo dia|diariamente/.test(lower) ? "diaria" : /toda semana|semanalmente/.test(lower) ? "semanal" : undefined;
  const title = clean.replace(/\b(hoje|amanhã|amanha|à noite|a noite|de manhã|de manha|à tarde|a tarde)\b/gi, "").trim().replace(/[.!?]+$/, "").slice(0, 120) || "Nova tarefa";
  return {
    id: createId("capture"), rawText: clean, title, category, priority, estimatedMinutes,
    ...(scheduledDate ? { scheduledDate } : {}), ...(recurrence ? { recurrence } : {}),
    xp: PRIORITY_XP[priority], createdAt: new Date().toISOString(),
  };
}

export function captureDraftToTask(draft: QuickCaptureDraft): Task {
  return {
    id: createId("task"), title: draft.title, ...(draft.description ? { description: draft.description } : {}),
    category: draft.category, priority: draft.priority, estimatedMinutes: draft.estimatedMinutes, xp: PRIORITY_XP[draft.priority],
    recurring: Boolean(draft.recurrence), completed: false, ...(draft.scheduledDate ? { scheduledDate: draft.scheduledDate } : {}),
    ...(draft.dueDate ? { dueDate: draft.dueDate } : {}), ...(draft.recurrence ? { recurrence: draft.recurrence } : {}), source: "capture",
  };
}

export function buildReplanProposalLocal(data: AppData, options: { remainingMinutes: number; energy: "baixa" | "media" | "alta"; reason?: string }): ReplanProposal | null {
  const plan = data.activePlan; if (!plan) return null;
  const completed = plan.tasks.filter((task) => task.completed);
  const pending = plan.tasks.filter((task) => !task.completed);
  const energyFactor = options.energy === "baixa" ? 0.62 : options.energy === "alta" ? 1 : 0.82;
  const budget = Math.max(15, Math.floor(options.remainingMinutes * energyFactor));
  const sorted = [...pending].sort((a, b) => {
    const priority = { alta: 3, media: 2, baixa: 1 } as const;
    return priority[b.priority] - priority[a.priority] || a.estimatedMinutes - b.estimatedMinutes;
  });
  const preserved: Task[] = []; let used = 0;
  for (const task of sorted) {
    if (used + task.estimatedMinutes <= Math.max(10, budget - 15) || preserved.length === 0) { preserved.push(task); used += task.estimatedMinutes; }
  }
  const postponed = sorted.filter((task) => !preserved.some((keep) => keep.id === task.id));
  const missionMinutes = Math.max(10, Math.min(plan.mainMission.estimatedMinutes, budget - used || 15));
  const newMainMission = plan.mainMission.completed ? plan.mainMission : { ...plan.mainMission, title: preserved[0]?.title ? `Missão essencial: ${preserved[0].title}` : plan.mainMission.title, estimatedMinutes: missionMinutes };
  return {
    id: createId("replan"), createdAt: new Date().toISOString(),
    reason: options.reason ?? `O plano foi ajustado para ${options.remainingMinutes} minutos e energia ${options.energy}.`,
    preservedTaskIds: [...completed.map((task) => task.id), ...preserved.map((task) => task.id)],
    postponedTaskIds: postponed.map((task) => task.id), removedTaskIds: [], pendingTaskIds: postponed.map((task) => task.id),
    newMainMission, proposedTasks: [...completed, ...preserved], previousMinutes: plan.totalEstimatedMinutes,
    proposedMinutes: newMainMission.estimatedMinutes + preserved.reduce((sum, task) => sum + task.estimatedMinutes, 0),
    impact: postponed.length ? `${postponed.length} pendência(s) aguardam sua decisão. Nada concluído será alterado.` : "O plano já cabe no tempo restante.",
    status: "draft",
  };
}

export function applyReplanProposal(data: AppData, proposal: ReplanProposal, decisions: Record<string, "postpone" | "remove" | "keep">): AppData {
  if (!data.activePlan || proposal.status !== "draft") return data;
  const original = data.activePlan.tasks;
  const completed = original.filter((task) => task.completed);
  const keptIds = new Set([...proposal.preservedTaskIds, ...proposal.pendingTaskIds.filter((id) => (decisions[id] ?? "keep") === "keep"), ...Object.entries(decisions).filter(([, value]) => value === "keep").map(([id]) => id)]);
  const kept = original.filter((task) => !task.completed && keptIds.has(task.id));
  const postponed = original.filter((task) => decisions[task.id] === "postpone").map((task) => ({ ...task, id: createId("postponed"), completed: false, completedAt: undefined, postponedFrom: data.activePlan!.date }));
  const tasks = [...completed, ...kept];
  return {
    ...data,
    activePlan: { ...data.activePlan, mainMission: data.activePlan.mainMission.completed ? data.activePlan.mainMission : proposal.newMainMission, tasks, totalEstimatedMinutes: (data.activePlan.mainMission.completed ? data.activePlan.mainMission.estimatedMinutes : proposal.newMainMission.estimatedMinutes) + tasks.reduce((sum, task) => sum + task.estimatedMinutes, 0), warning: "Plano reorganizado com sua confirmação." },
    recurringTasks: [...data.recurringTasks, ...postponed],
    pendingReplan: { ...proposal, status: "confirmed" },
  };
}

export function calculateAttributes(data: AppData): CoreAttributes {
  const days = [...data.history.slice(-30), ...(data.activePlan ? [{ date: data.activePlan.date, plan: data.activePlan, completedTasks: data.activePlan.tasks.filter((t) => t.completed).length, totalTasks: data.activePlan.tasks.length, completionPercentage: data.activePlan.tasks.length ? data.activePlan.tasks.filter((t) => t.completed).length / data.activePlan.tasks.length * 100 : 0, xpEarned: 0, focusMinutes: 0, countedForStreak: false }] : [])];
  const completion = days.length ? days.reduce((sum, day) => sum + day.completionPercentage, 0) / days.length : 0;
  const focusMinutes = data.progress.focusSessions.slice(-30).reduce((sum, session) => sum + Math.floor((session.totalFocusSeconds ?? session.elapsedSeconds) / 60), 0);
  const postponements = days.reduce((sum, day) => sum + day.plan.tasks.filter((task) => Boolean(task.postponedFrom)).length, 0);
  return {
    foco: clamp(focusMinutes / Math.max(1, days.length) * 3),
    execucao: clamp(completion),
    consistencia: clamp(Math.min(100, data.progress.currentStreak * 10 + completion * 0.35)),
    disciplina: clamp(completion - postponements * 2 + Math.min(30, data.progress.bestStreak * 2)),
  };
}

export function createWeeklyReviewLocal(data: AppData, now = new Date()): WeeklyReview {
  const start = startOfWeek(now); const end = new Date(start); end.setDate(end.getDate() + 6);
  const history = data.history.filter((day) => day.date >= localDate(start) && day.date <= localDate(end));
  const totalTasks = history.reduce((sum, day) => sum + day.totalTasks, 0);
  const completed = history.reduce((sum, day) => sum + day.completedTasks, 0);
  const focusMinutes = data.progress.focusSessions.filter((session) => session.completedAt >= start.toISOString() && session.completedAt <= new Date(end.getTime() + 86400000).toISOString()).reduce((sum, session) => sum + Math.floor((session.totalFocusSeconds ?? session.elapsedSeconds) / 60), 0);
  const categoryTotals: Partial<Record<Category, number>> = {};
  history.forEach((day) => day.plan.tasks.filter((task) => task.completed).forEach((task) => { categoryTotals[task.category] = (categoryTotals[task.category] ?? 0) + 1; }));
  const completionPercentage = totalTasks ? completed / totalTasks * 100 : 0;
  const consistencyScore = clamp(completionPercentage * 0.7 + Math.min(30, data.progress.currentStreak * 5));
  return {
    id: createId("review"), weekStart: localDate(start), weekEnd: localDate(end), completionPercentage: clamp(completionPercentage),
    xpEarned: history.reduce((sum, day) => sum + day.xpEarned, 0), focusMinutes, streak: data.progress.currentStreak, categoryTotals,
    bestPeriod: data.profile?.focusPeriod ?? "flexivel", mostPostponed: history.flatMap((day) => day.plan.tasks.filter((task) => task.postponedFrom).map((task) => task.title)).slice(0, 5),
    missionMinutes: history.filter((day) => day.plan.mainMission.completed).reduce((sum, day) => sum + day.plan.mainMission.estimatedMinutes, 0),
    consistencyScore, patterns: [completionPercentage >= 70 ? "Você executa bem quando o plano cabe no dia." : "A capacidade diária pode estar acima do ritmo real.", focusMinutes >= 100 ? "Sessões de foco estão sustentando seu progresso." : "Blocos curtos de foco podem melhorar a tração."],
    keep: completionPercentage >= 60 ? ["Manter a missão principal visível e concreta."] : ["Manter somente as tarefas realmente essenciais."],
    reduce: ["Reduzir trocas de prioridade e tarefas vagas."], redistribute: ["Mover tarefas menos urgentes para dias com mais capacidade."],
    mainGoal: data.profile?.mainGoal ?? "Avançar na missão principal", recommendedDailyMinutes: Math.max(30, Math.min(360, Math.round((data.profile?.availableMinutes ?? 120) * (completionPercentage >= 70 ? 1 : 0.8)))),
    optionalChallenge: "Concluir três dias seguidos com uma missão essencial antes das tarefas secundárias.", source: "offline", createdAt: new Date().toISOString(),
  };
}

export function buildProfessorRoadmapLocal(goal: string, currentLevel: "iniciante" | "intermediario" | "avancado", minutesPerDay: number): ProfessorRoadmapStep[] {
  const seed = stableHash(goal); const stages = currentLevel === "iniciante" ? 8 : currentLevel === "intermediario" ? 6 : 5;
  const labels = ["Fundamentos sem lacunas", "Mapa mental do assunto", "Prática guiada", "Projeto pequeno", "Diagnóstico de fraquezas", "Prática deliberada", "Projeto real", "Teste de domínio", "Especialização", "Ensinar para consolidar"];
  return Array.from({ length: stages }, (_, index) => ({
    id: createId("roadmap"), title: labels[index] ?? `Etapa ${index + 1}`, description: `Etapa adaptativa para dominar ${goal} com aplicação real e revisão ativa.`, order: index,
    status: index === 0 ? "disponivel" : "bloqueado", estimatedMinutes: Math.max(30, minutesPerDay * (3 + (seed + index) % 4)), masteryScore: 0,
    lessons: ["Aprender o conceito central", "Explicar com palavras simples", "Registrar dúvidas reais"],
    exercises: ["Resolver um desafio sem consultar", "Corrigir erros e repetir depois"], project: index % 2 === 1 ? `Construir uma entrega prática usando ${goal}` : undefined,
  }));
}

export function buildBrainContext(data: AppData): { compact: unknown; indicators: BrainContextIndicator[] } {
  const enabledMemories = data.brainMemories.filter((memory) => memory.enabled).slice(-20);
  const pending = data.activePlan?.tasks.filter((task) => !task.completed).slice(0, 8) ?? [];
  const compact = {
    profile: data.profile ? { nickname: data.profile.nickname, mainGoal: data.profile.mainGoal, availableMinutes: data.profile.availableMinutes, focusPeriod: data.profile.focusPeriod, energyLevel: data.profile.energyLevel, assistantTone: data.profile.assistantTone } : null,
    today: data.activePlan ? { date: data.activePlan.date, mission: data.activePlan.mainMission, pending, completedCount: data.activePlan.tasks.filter((task) => task.completed).length } : null,
    progress: { totalXp: data.progress.totalXp, streak: data.progress.currentStreak, attributes: calculateAttributes(data), recentFocus: data.progress.focusSessions.slice(-5) },
    operations: data.operations.filter((operation) => operation.status === "ativa").slice(0, 3),
    professor: data.professor.enabled ? { goal: data.professor.learningGoal, mastery: data.professor.masteryScore, currentStepId: data.professor.currentStepId } : null,
    memories: enabledMemories.map((memory) => ({ id: memory.id, kind: memory.kind, title: memory.title, content: memory.content })),
  };
  const indicators: BrainContextIndicator[] = [
    ...(data.profile ? [{ key: "mission", label: "Missão", detail: data.profile.mainGoal.slice(0, 80) }] : []),
    ...(data.activePlan ? [{ key: "today", label: "Plano atual", detail: `${pending.length} pendência(s)` }] : []),
    { key: "progress", label: "Progresso", detail: `${data.progress.totalXp} XP • ${data.progress.currentStreak} dias` },
    ...(enabledMemories.length ? [{ key: "memory", label: "Memória", detail: `${enabledMemories.length} item(ns) ativo(s)` }] : []),
  ];
  return { compact, indicators };
}

export function summarizeConversationLocal(messages: Array<{ role: string; content: string }>): string {
  const recent = messages.slice(-20).map((message) => `${message.role}: ${message.content.slice(0, 240)}`);
  return recent.join("\n").slice(-6000);
}

export function inferMemoriesFromMessage(content: string, conversationId?: string): BrainMemory[] {
  const lines = content.split(/[.!?\n]/).map((line) => line.trim()).filter((line) => line.length > 8);
  return lines.filter((line) => /eu (quero|prefiro|preciso|decidi|costumo)|minha meta|minha rotina/i.test(line)).slice(0, 3).map((line) => ({
    id: createId("memory"), kind: /meta|quero|preciso/i.test(line) ? "mission" : /prefiro/i.test(line) ? "preference" : "decision",
    title: line.slice(0, 70), content: line.slice(0, 1000), ...(conversationId ? { sourceConversationId: conversationId } : {}),
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), enabled: true, explicit: false,
  }));
}
