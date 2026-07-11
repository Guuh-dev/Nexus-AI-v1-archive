import { z } from "zod";
import { CATEGORIES } from "@/types";
import { weekdaySchema } from "@/schemas/profile.schema";
import { storedTaskSchema } from "@/schemas/daily-plan.schema";

const id = z.string().min(1).max(160);
const iso = z.string().datetime();
const category = z.enum(CATEGORIES);
const assistantTone = z.enum(["direto", "parceiro", "treinador", "mentor", "analitico"]);

export const featureFlagsSchema = z.object({
  brain: z.boolean(), replanning: z.boolean(), quickCapture: z.boolean(), weeklyReview: z.boolean(),
  commandCenter: z.boolean(), gamification: z.boolean(), focusOs: z.boolean(), widgetStudio: z.boolean(),
  weeklyPlanner: z.boolean(), habits: z.boolean(), operations: z.boolean(), livingMascot: z.boolean(),
  professor: z.boolean(), voiceCapture: z.boolean(),
});

export const commandCenterSchema = z.object({
  preset: z.enum(["nexus-original", "amoled", "minimalista", "produtividade", "gamer", "pixel-command", "focus-first", "progress-first", "compacto", "cinematico", "personalizado"]),
  cards: z.array(z.object({ id: z.enum(["mission", "tasks", "progress", "focus", "operation", "professor", "weekly", "quickCapture", "mascot"]), visible: z.boolean(), size: z.enum(["compacto", "medio", "grande"]) })).max(20),
  density: z.enum(["compacta", "confortavel", "espacosa"]),
  glowIntensity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  backgroundEffect: z.enum(["none", "grid", "particles", "gradient", "scanlines"]),
  animations: z.boolean(), mascotVisible: z.boolean(), detailLevel: z.enum(["resumido", "detalhado"]),
  quickActions: z.array(z.enum(["capture", "focus", "brain", "replan", "operation", "professor"])).max(6),
});

export const widgetInstanceSchema = z.object({
  id, appWidgetId: z.number().int().optional(), name: z.string().min(1).max(80),
  size: z.enum(["1x1", "2x1", "2x2", "3x2", "4x1", "4x2", "4x3", "4x4", "5x2"]),
  style: z.enum(["nexus", "amoled", "transparente", "glass", "pixel", "minimalista", "gamer", "neon", "mascot", "privacy"]),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), opacity: z.number().min(0.2).max(1),
  textScale: z.enum(["pequeno", "medio", "grande"]), rounded: z.enum(["leve", "media", "forte"]),
  glow: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), mascotId: id,
  showMission: z.boolean(), showTasks: z.boolean(), showXp: z.boolean(), showLevel: z.boolean(), showStreak: z.boolean(),
  showFocus: z.boolean(), showProgress: z.boolean(), taskCount: z.number().int().min(0).max(5),
  progressShape: z.enum(["barra", "circulo", "numero"]), privacyMode: z.boolean(),
  tapAction: z.enum(["today", "brain", "capture", "focus", "progress", "operation"]), updatedAt: iso,
});

export const brainMessageSchema = z.object({
  id, role: z.enum(["user", "assistant", "system"]), content: z.string().max(20_000), createdAt: iso,
  status: z.enum(["sending", "streaming", "complete", "failed", "cancelled"]).optional(),
  regeneratedFrom: id.optional(), proposalId: id.optional(),
});
export const brainConversationSchema = z.object({
  id, title: z.string().min(1).max(120), messages: z.array(brainMessageSchema).max(4000), summary: z.string().max(12_000),
  archived: z.boolean(), createdAt: iso, updatedAt: iso, tone: assistantTone, pinnedMemoryIds: z.array(id).max(100),
});
export const brainMemorySchema = z.object({
  id, kind: z.enum(["mission", "routine", "preference", "decision", "pattern", "learning", "operation"]),
  title: z.string().min(1).max(120), content: z.string().min(1).max(3000), sourceConversationId: id.optional(),
  createdAt: iso, updatedAt: iso, enabled: z.boolean(), explicit: z.boolean(),
});

export const replanProposalSchema = z.object({
  id, createdAt: iso, reason: z.string().max(500), preservedTaskIds: z.array(id).max(50), postponedTaskIds: z.array(id).max(50),
  removedTaskIds: z.array(id).max(50), pendingTaskIds: z.array(id).max(50),
  newMainMission: z.object({ title: z.string().max(120), description: z.string().max(360), estimatedMinutes: z.number().int().min(5).max(360), priority: z.enum(["alta", "media", "baixa"]), completed: z.boolean(), completedAt: iso.optional(), xp: z.number().int().min(0).max(200) }),
  proposedTasks: z.array(storedTaskSchema).max(20), previousMinutes: z.number().int().min(0).max(2400), proposedMinutes: z.number().int().min(0).max(2400),
  impact: z.string().max(500), status: z.enum(["draft", "confirmed", "cancelled"]),
});

export const quickCaptureDraftSchema = z.object({
  id, rawText: z.string().min(1).max(1000), title: z.string().min(1).max(120), description: z.string().max(300).optional(),
  category, priority: z.enum(["alta", "media", "baixa"]), estimatedMinutes: z.number().int().min(5).max(240),
  scheduledDate: z.string().date().optional(), dueDate: z.string().date().optional(), recurrence: z.string().max(120).optional(),
  xp: z.number().int().min(0).max(100), createdAt: iso,
});

export const weeklyReviewSchema = z.object({
  id, weekStart: z.string().date(), weekEnd: z.string().date(), completionPercentage: z.number().min(0).max(100),
  xpEarned: z.number().int().min(0), focusMinutes: z.number().int().min(0), streak: z.number().int().min(0),
  categoryTotals: z.record(z.string(), z.number().int().min(0)), bestPeriod: z.enum(["manha", "tarde", "noite", "flexivel"]),
  mostPostponed: z.array(z.string().max(120)).max(20), missionMinutes: z.number().int().min(0), consistencyScore: z.number().min(0).max(100),
  patterns: z.array(z.string().max(300)).max(20), keep: z.array(z.string().max(300)).max(20), reduce: z.array(z.string().max(300)).max(20),
  redistribute: z.array(z.string().max(300)).max(20), mainGoal: z.string().max(300), recommendedDailyMinutes: z.number().int().min(15).max(720),
  optionalChallenge: z.string().max(300).optional(), source: z.enum(["ai", "offline"]), createdAt: iso,
});

export const habitSchema = z.object({
  id, title: z.string().min(1).max(120), description: z.string().max(300).optional(), category,
  frequency: z.enum(["diaria", "semanal", "personalizada"]), days: z.array(weekdaySchema).max(7), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  weeklyTarget: z.number().int().min(1).max(14), currentWeekCount: z.number().int().min(0).max(14), streak: z.number().int().min(0), bestStreak: z.number().int().min(0),
  difficulty: z.enum(["leve", "media", "alta"]), reminders: z.boolean(), pausedUntil: z.string().date().optional(), recoveryDays: z.number().int().min(0).max(30),
  createdAt: iso, history: z.array(z.object({ date: z.string().date(), completed: z.boolean() })).max(3660),
});

export const operationSchema = z.object({
  id, title: z.string().min(1).max(120), objective: z.string().min(1).max(600), deadline: z.string().date(),
  status: z.enum(["planejada", "ativa", "pausada", "concluida", "cancelada"]),
  phases: z.array(z.object({ id, title: z.string().max(120), description: z.string().max(400), order: z.number().int(), completed: z.boolean(), milestone: z.string().max(240).optional() })).max(50),
  relatedTaskIds: z.array(id).max(200), progress: z.number().min(0).max(100), risk: z.enum(["baixo", "medio", "alto"]),
  specialXp: z.number().int().min(0).max(10000), finalChallenge: z.string().max(500).optional(), closureReport: z.string().max(5000).optional(), createdAt: iso, updatedAt: iso,
});

export const professorSchema = z.object({
  enabled: z.boolean(), mascotId: id, mode: z.enum(["especialista", "variedade", "nao_agora"]), learningGoal: z.string().max(500).optional(),
  currentLevel: z.enum(["iniciante", "intermediario", "avancado"]), targetDescription: z.string().max(1000).optional(),
  roadmap: z.array(z.object({ id, title: z.string().max(120), description: z.string().max(500), order: z.number().int(), status: z.enum(["bloqueado", "disponivel", "em_progresso", "concluido"]), estimatedMinutes: z.number().int().min(5).max(3000), masteryScore: z.number().min(0).max(100), lessons: z.array(z.string().max(500)).max(30), exercises: z.array(z.string().max(500)).max(30), project: z.string().max(1000).optional(), reviewAt: z.string().date().optional() })).max(100),
  currentStepId: id.optional(), masteryScore: z.number().min(0).max(100), lastSessionAt: iso.optional(), notes: z.array(z.string().max(1000)).max(500), createdAt: iso.optional(), updatedAt: iso.optional(),
});

export const quickCaptureAiResultSchema = z.object({
  title: z.string().trim().min(1).max(120), description: z.string().trim().max(300).optional(), category,
  priority: z.enum(["alta", "media", "baixa"]), estimatedMinutes: z.number().int().min(5).max(240),
  scheduledDate: z.string().date().optional(), dueDate: z.string().date().optional(), recurrence: z.string().max(120).optional(),
  xp: z.number().int().min(0).max(100),
}).strict();

export const weeklyReviewAiResultSchema = z.object({
  patterns: z.array(z.string().trim().min(1).max(300)).max(20), keep: z.array(z.string().trim().min(1).max(300)).max(20),
  reduce: z.array(z.string().trim().min(1).max(300)).max(20), redistribute: z.array(z.string().trim().min(1).max(300)).max(20),
  mainGoal: z.string().trim().min(1).max(300), recommendedDailyMinutes: z.number().int().min(15).max(720),
  optionalChallenge: z.string().trim().max(300).optional(),
}).strict();

export const professorAiResultSchema = z.object({
  targetDescription: z.string().trim().min(1).max(1000),
  roadmap: z.array(z.object({
    title: z.string().trim().min(1).max(120), description: z.string().trim().min(1).max(500), estimatedMinutes: z.number().int().min(5).max(3000),
    lessons: z.array(z.string().trim().min(1).max(500)).max(30), exercises: z.array(z.string().trim().min(1).max(500)).max(30), project: z.string().trim().max(1000).optional(),
  }).strict()).min(1).max(20),
}).strict();

export function parseAiResult(kind: "quick_capture" | "weekly_review" | "professor" | "replan" | "habit_suggestion", value: unknown): unknown {
  if (kind === "quick_capture") return quickCaptureAiResultSchema.parse(value);
  if (kind === "weekly_review") return weeklyReviewAiResultSchema.parse(value);
  if (kind === "professor") return professorAiResultSchema.parse(value);
  return z.record(z.string(), z.unknown()).parse(value);
}
