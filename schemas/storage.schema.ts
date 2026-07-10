import { z } from "zod";
import { dailyPlanSchema, storedTaskSchema } from "@/schemas/daily-plan.schema";
import { onboardingDraftSchema, profileSchema } from "@/schemas/profile.schema";

const widgetPreferencesSchema = z.object({
  background: z.enum(["solid", "amoled", "translucent"]),
  showMascot: z.boolean(),
  showMission: z.boolean(),
  taskCount: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  showStreak: z.boolean(),
  progressStyle: z.enum(["bar", "text"]),
  privacyMode: z.boolean(),
});

export const preferencesSchema = z.object({
  theme: z.enum(["nexus", "amoled", "oneui", "hud", "custom"]),
  customAccent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  haptics: z.boolean(),
  sound: z.boolean(),
  reducedMotion: z.boolean(),
  notificationEnabled: z.boolean(),
  notificationTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  widget: widgetPreferencesSchema,
});

export const focusSessionSchema = z.object({
  id: z.string().min(1).max(120),
  taskId: z.string().min(1).max(120).optional(),
  taskTitle: z.string().min(1).max(120),
  plannedMinutes: z.number().int().min(1).max(360),
  elapsedSeconds: z.number().int().min(0).max(86_400),
  xp: z.number().int().min(0).max(500),
  status: z.enum(["completed", "cancelled"]),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
});

const achievementSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(240),
  icon: z.string().min(1).max(20),
  unlockedAt: z.string().datetime(),
});

export const historySchema = z.object({
  date: z.string().date(),
  plan: dailyPlanSchema,
  completedTasks: z.number().int().min(0).max(100),
  totalTasks: z.number().int().min(0).max(100),
  completionPercentage: z.number().min(0).max(100),
  xpEarned: z.number().int().min(0).max(100_000),
  focusMinutes: z.number().int().min(0).max(1440),
  countedForStreak: z.boolean(),
});

export const progressSchema = z.object({
  totalXp: z.number().int().min(0).max(1_000_000_000),
  currentStreak: z.number().int().min(0).max(100_000),
  bestStreak: z.number().int().min(0).max(100_000),
  focusSessions: z.array(focusSessionSchema).max(10_000),
  achievements: z.array(achievementSchema).max(1_000),
});

export const appDataSchema = z.object({
  storageVersion: z.number().int().min(1).max(100),
  installationId: z.string().min(8).max(120),
  profile: profileSchema.optional(),
  onboardingCompleted: z.boolean(),
  onboardingDraft: onboardingDraftSchema,
  activePlan: dailyPlanSchema.optional(),
  history: z.array(historySchema).max(3660),
  recurringTasks: z.array(storedTaskSchema).max(100),
  preferences: preferencesSchema,
  progress: progressSchema,
  lastGeneratedDate: z.string().date().optional(),
  lastAiAttemptDate: z.string().date().optional(),
  corruptionWarnings: z.array(z.string().max(300)).max(20),
});
