import type { AppData, AttributeLevel, AttributeType, Challenge, CosmeticReward, MascotEvolution } from "@/types";

// Points awarded per action
export const ATTR_POINTS = {
  taskCompleted: { foco: 2, execucao: 5, consistencia: 1, disciplina: 2 },
  missionCompleted: { foco: 5, execucao: 8, consistencia: 3, disciplina: 5 },
  focusSession: { foco: 8, execucao: 3, consistencia: 2, disciplina: 4 },
  streakDay: { foco: 1, execucao: 1, consistencia: 6, disciplina: 4 },
  dailyGoalMet: { foco: 2, execucao: 3, consistencia: 5, disciplina: 3 },
} as const;

export const ATTRIBUTE_LABELS: Record<AttributeType, string> = {
  foco: "Foco",
  execucao: "Execução",
  consistencia: "Consistência",
  disciplina: "Disciplina",
};

export const ATTRIBUTE_DESCRIPTIONS: Record<AttributeType, string> = {
  foco: "Sua capacidade de concentração profunda e sessões sem distração.",
  execucao: "Velocidade e qualidade na conclusão de tarefas e missões.",
  consistencia: "Constância diária e manutenção de sequências.",
  disciplina: "Capacidade de agir mesmo sem motivação imediata.",
};

export const ATTRIBUTE_ICONS: Record<AttributeType, string> = {
  foco: "◉",
  execucao: "⚡",
  consistencia: "♨",
  disciplina: "◆",
};

export function attributeRank(value: number): string {
  if (value >= 90) return "Mestre";
  if (value >= 70) return "Avançado";
  if (value >= 50) return "Proficiente";
  if (value >= 30) return "Desenvolvendo";
  if (value >= 10) return "Iniciante";
  return "Inativo";
}

export function updateAttributes(
  attributes: AttributeLevel[],
  event: keyof typeof ATTR_POINTS,
): AttributeLevel[] {
  const gains = ATTR_POINTS[event];
  return attributes.map((attr) => {
    const gain: number = gains[attr.type as keyof typeof gains] as number | undefined ?? 0;
    if (!gain) return attr;
    const newTotal = attr.totalPoints + gain;
    const newValue = Math.min(100, Math.floor(newTotal / 10));
    return { ...attr, totalPoints: newTotal, value: newValue };
  });
}

export function ensureAllAttributes(attributes: AttributeLevel[]): AttributeLevel[] {
  const types: AttributeType[] = ["foco", "execucao", "consistencia", "disciplina"];
  const existing = new Map(attributes.map((a) => [a.type, a]));
  return types.map((type) => existing.get(type) ?? { type, value: 0, totalPoints: 0 });
}

// ── Mascot Evolution ────────────────────────────────────────────────────────
export function calculateMascotEvolution(totalXp: number): MascotEvolution {
  if (totalXp >= 5000) return "nexus";
  if (totalXp >= 2000) return "sage";
  if (totalXp >= 800) return "warrior";
  if (totalXp >= 200) return "apprentice";
  return "default";
}

export const MASCOT_EVOLUTION_LABELS: Record<MascotEvolution, string> = {
  default: "Nexus Básico",
  apprentice: "Aprendiz",
  warrior: "Guerreiro",
  sage: "Sábio",
  nexus: "Nexus Lendário",
};

export const MASCOT_EVOLUTION_THRESHOLD: Record<MascotEvolution, number> = {
  default: 0,
  apprentice: 200,
  warrior: 800,
  sage: 2000,
  nexus: 5000,
};

// ── Deep Titles ─────────────────────────────────────────────────────────────
export function deepTitle(totalXp: number, streak: number): string {
  if (totalXp >= 10_000 && streak >= 30) return "Lenda Viva";
  if (totalXp >= 5_000 && streak >= 21) return "Arquiteto do Destino";
  if (totalXp >= 3_000 && streak >= 14) return "Nexus Prime";
  if (totalXp >= 1_500 && streak >= 7) return "Executor Elite";
  if (totalXp >= 800) return "Guerreiro em Ascensão";
  if (totalXp >= 300) return "Construtor Ativo";
  if (totalXp >= 100) return "Primeiro Passo";
  return "Recruta";
}

// ── Daily Challenges ────────────────────────────────────────────────────────
export function generateDailyChallenges(data: AppData): Challenge[] {
  const today = data.profile
    ? new Date().toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(today + "T23:59:59.000Z").toISOString();

  const completedToday = data.activePlan?.tasks.filter((t) => t.completed).length ?? 0;
  const totalToday = data.activePlan?.tasks.length ?? 0;

  const candidates: Challenge[] = [
    {
      id: `daily-tasks-${today}`,
      title: "Executor do Dia",
      description: "Conclua todas as tarefas do dia",
      category: "daily",
      targetValue: totalToday || 3,
      currentValue: completedToday,
      xpReward: 50,
      completed: totalToday > 0 && completedToday >= totalToday,
      completedAt: totalToday > 0 && completedToday >= totalToday ? new Date().toISOString() : undefined,
      expiresAt: tomorrow,
      icon: "⚡",
    },
    {
      id: `daily-focus-${today}`,
      title: "Bloco de Foco",
      description: "Complete uma sessão de foco de 25 minutos",
      category: "daily",
      targetValue: 1,
      currentValue: data.progress.focusSessions.filter(
        (s) =>
          s.completedAt.slice(0, 10) === today &&
          s.status === "completed" &&
          s.elapsedSeconds >= 1500,
      ).length,
      xpReward: 35,
      completed: false,
      expiresAt: tomorrow,
      icon: "◉",
    },
    {
      id: `weekly-streak-7`,
      title: "Sequência Semanal",
      description: "Mantenha 7 dias consecutivos",
      category: "weekly",
      targetValue: 7,
      currentValue: Math.min(7, data.progress.currentStreak),
      xpReward: 100,
      completed: data.progress.currentStreak >= 7,
      completedAt: data.progress.currentStreak >= 7 ? new Date().toISOString() : undefined,
      icon: "♨",
    },
    {
      id: `milestone-xp-500`,
      title: "500 XP Acumulados",
      description: "Alcance 500 XP total",
      category: "milestone",
      targetValue: 500,
      currentValue: Math.min(500, data.progress.totalXp),
      xpReward: 75,
      completed: data.progress.totalXp >= 500,
      completedAt: data.progress.totalXp >= 500 ? new Date().toISOString() : undefined,
      icon: "◆",
    },
    {
      id: `milestone-xp-2000`,
      title: "2000 XP Acumulados",
      description: "Alcance 2000 XP total",
      category: "milestone",
      targetValue: 2000,
      currentValue: Math.min(2000, data.progress.totalXp),
      xpReward: 200,
      completed: data.progress.totalXp >= 2000,
      completedAt: data.progress.totalXp >= 2000 ? new Date().toISOString() : undefined,
      icon: "★",
    },
  ];

  // Merge with existing challenges to preserve completion state
  const existing = new Map((data.progress.challenges ?? []).map((c) => [c.id, c]));
  return candidates.map((c) => {
    const prev = existing.get(c.id);
    if (prev?.completed) return prev;
    return { ...c, currentValue: Math.max(c.currentValue, prev?.currentValue ?? 0) };
  });
}

// ── Cosmetic Rewards ────────────────────────────────────────────────────────
export function unlockCosmetics(data: AppData): CosmeticReward[] {
  const existing = new Map((data.progress.cosmeticRewards ?? []).map((r) => [r.id, r]));
  const now = new Date().toISOString();
  const totalXp = data.progress.totalXp;
  const streak = data.progress.currentStreak;
  const focusSessions = data.progress.focusSessions.filter((s) => s.status === "completed").length;

  type CosmeticCandidate = Omit<CosmeticReward, "unlockedAt" | "equipped">;

  const candidates: CosmeticCandidate[] = [
    ...(totalXp >= 300 ? [{ id: "title-construtor", type: "title" as const, name: "Construtor Ativo", description: "Desbloqueado ao alcançar 300 XP" }] : []),
    ...(totalXp >= 800 ? [{ id: "title-guerreiro", type: "title" as const, name: "Guerreiro em Ascensão", description: "Desbloqueado ao alcançar 800 XP" }] : []),
    ...(totalXp >= 3000 ? [{ id: "title-nexus-prime", type: "title" as const, name: "Nexus Prime", description: "Desbloqueado ao alcançar 3000 XP" }] : []),
    ...(streak >= 7 ? [{ id: "border-chama", type: "border" as const, name: "Chama Semanal", description: "Borda especial por 7 dias seguidos" }] : []),
    ...(streak >= 30 ? [{ id: "border-infinita", type: "border" as const, name: "Chama Infinita", description: "Borda lendária por 30 dias seguidos" }] : []),
    ...(focusSessions >= 10 ? [{ id: "badge-foco", type: "badge" as const, name: "Mestre do Foco", description: "10 sessões de foco concluídas" }] : []),
    ...(focusSessions >= 50 ? [{ id: "badge-hiperfoco", type: "badge" as const, name: "Hiperfoco", description: "50 sessões de foco concluídas" }] : []),
  ];

  const seen = new Set<string>();
  const result: CosmeticReward[] = [];
  for (const c of candidates) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    const prev = existing.get(c.id);
    result.push(prev ?? { ...c, unlockedAt: now, equipped: false });
  }
  return result;
}
