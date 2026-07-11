import { z } from "zod";
import { dailyPlanSchema, storedTaskSchema } from "@/schemas/daily-plan.schema";
import { onboardingDraftSchema, profileSchema } from "@/schemas/profile.schema";
import {
  brainConversationSchema,
  brainMemorySchema,
  commandCenterSchema,
  featureFlagsSchema,
  habitSchema,
  operationSchema,
  professorSchema,
  quickCaptureDraftSchema,
  replanProposalSchema,
  weeklyReviewSchema,
  widgetInstanceSchema,
} from "@/schemas/evolution.schema";

const widgetPreferencesSchema = z.object({
  background: z.enum(["solid", "amoled", "translucent"]),
  showMascot: z.boolean(), showMission: z.boolean(), taskCount: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  showStreak: z.boolean(), progressStyle: z.enum(["bar", "text"]), privacyMode: z.boolean(),
  instances: z.array(widgetInstanceSchema).max(50),
});

export const preferencesSchema = z.object({
  theme: z.enum(["nexus", "amoled", "oneui", "hud", "pixel", "cinematic", "custom"]),
  customAccent: z.string().regex(/^#[0-9A-Fa-f]{6}$/), haptics: z.boolean(), sound: z.boolean(), reducedMotion: z.boolean(),
  notificationEnabled: z.boolean(), notificationTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  widget: widgetPreferencesSchema, featureFlags: featureFlagsSchema, commandCenter: commandCenterSchema,
  ambientSoundsEnabled: z.boolean(),
});

export const focusSessionSchema = z.object({
  id: z.string().min(1).max(160), taskId: z.string().max(160).optional(), taskTitle: z.string().min(1).max(120),
  category: z.enum(["desenvolvimento", "estudos", "dinheiro", "saude", "organizacao", "pessoal"]).optional(),
  mode: z.enum(["pomodoro", "profundo", "fluxo", "sprint", "personalizado"]).optional(), intention: z.string().max(500).optional(), measurableGoal: z.string().max(500).optional(),
  plannedMinutes: z.number().int().min(1).max(720), elapsedSeconds: z.number().int().min(0).max(172800), totalFocusSeconds: z.number().int().min(0).max(172800).optional(),
  pausedSeconds: z.number().int().min(0).max(172800).optional(), interruptions: z.number().int().min(0).max(999).optional(), xp: z.number().int().min(0).max(2000),
  status: z.enum(["completed", "cancelled"]), startedAt: z.string().datetime(), completedAt: z.string().datetime(), recovered: z.boolean().optional(), reflection: z.string().max(1000).optional(),
});

const achievementSchema = z.object({ id: z.string().min(1).max(160), title: z.string().min(1).max(120), description: z.string().min(1).max(300), icon: z.string().min(1).max(20), unlockedAt: z.string().datetime(), cosmeticId: z.string().max(160).optional() });
const challengeSchema = z.object({ id: z.string().min(1).max(160), type: z.enum(["diario", "semanal", "especial", "boss"]), title: z.string().max(120), description: z.string().max(500), target: z.number().int().min(1), progress: z.number().int().min(0), xpReward: z.number().int().min(0), cosmeticReward: z.string().max(160).optional(), expiresAt: z.string().datetime().optional(), completedAt: z.string().datetime().optional() });
const cosmeticSchema = z.object({ id: z.string().min(1).max(160), kind: z.enum(["tema", "widget", "mascote", "acessorio", "titulo", "badge"]), title: z.string().max(120), unlockedAt: z.string().datetime(), equipped: z.boolean().optional() });

export const historySchema = z.object({
  date: z.string().date(), plan: dailyPlanSchema, completedTasks: z.number().int().min(0).max(100), totalTasks: z.number().int().min(0).max(100),
  completionPercentage: z.number().min(0).max(100), xpEarned: z.number().int().min(0).max(1000000), focusMinutes: z.number().int().min(0).max(10000), countedForStreak: z.boolean(),
});

export const progressSchema = z.object({
  totalXp: z.number().int().min(0).max(1000000000), currentStreak: z.number().int().min(0).max(100000), bestStreak: z.number().int().min(0).max(100000),
  focusSessions: z.array(focusSessionSchema).max(10000), achievements: z.array(achievementSchema).max(2000),
  attributes: z.object({ foco: z.number().min(0).max(100), execucao: z.number().min(0).max(100), consistencia: z.number().min(0).max(100), disciplina: z.number().min(0).max(100) }),
  challenges: z.array(challengeSchema).max(1000), cosmetics: z.array(cosmeticSchema).max(2000), equippedTitle: z.string().max(120).optional(), mascotLevel: z.number().int().min(1).max(999),
});

export const activeFocusSchema = z.object({
  sessionId: z.string().min(1).max(160), taskId: z.string().max(160).optional(), taskTitle: z.string().max(120),
  category: z.enum(["desenvolvimento", "estudos", "dinheiro", "saude", "organizacao", "pessoal"]).optional(),
  mode: z.enum(["pomodoro", "profundo", "fluxo", "sprint", "personalizado"]), intention: z.string().max(500), measurableGoal: z.string().max(500),
  durationSeconds: z.number().int().min(60).max(86400), remainingSeconds: z.number().int().min(0).max(86400), totalFocusSeconds: z.number().int().min(0).max(172800),
  pausedSeconds: z.number().int().min(0).max(172800), interruptions: z.number().int().min(0).max(999), status: z.enum(["running", "paused"]),
  startedAt: z.string().datetime(), resumedAt: z.string().datetime().optional(), pausedAt: z.string().datetime().optional(),
});

export const appDataSchema = z.object({
  storageVersion: z.number().int().min(1).max(100), installationId: z.string().min(8).max(160), profile: profileSchema.optional(),
  onboardingCompleted: z.boolean(), onboardingDraft: onboardingDraftSchema, activePlan: dailyPlanSchema.optional(), history: z.array(historySchema).max(3660),
  recurringTasks: z.array(storedTaskSchema).max(1000), preferences: preferencesSchema, progress: progressSchema,
  lastGeneratedDate: z.string().date().optional(), lastAiAttemptDate: z.string().date().optional(), corruptionWarnings: z.array(z.string().max(500)).max(50),
  brainConversations: z.array(brainConversationSchema).max(500), brainMemories: z.array(brainMemorySchema).max(2000), activeConversationId: z.string().max(160).optional(),
  pendingReplan: replanProposalSchema.optional(), quickCaptureDrafts: z.array(quickCaptureDraftSchema).max(200), weeklyReviews: z.array(weeklyReviewSchema).max(520),
  activeFocus: activeFocusSchema.optional(), habits: z.array(habitSchema).max(500), operations: z.array(operationSchema).max(500), professor: professorSchema,
  mascot: z.object({ activeMascotId: z.string().max(160), unlockedMascotIds: z.array(z.string().max(160)).max(500), equippedAccessories: z.array(z.string().max(160)).max(100), mood: z.enum(["idle", "focused", "celebrating", "sleeping", "concerned", "offline", "boss"]) }),
  processedActionIds: z.array(z.string().max(200)).max(5000), lastMigrationBackupAt: z.string().datetime().optional(),
});
