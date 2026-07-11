import { z } from "zod";
import { dailyPlanSchema, storedTaskSchema } from "@/schemas/daily-plan.schema";
import { onboardingDraftSchema, profileSchema } from "@/schemas/profile.schema";

const widgetPreferencesSchema = z.object({
  background: z.enum(["solid", "amoled", "translucent"]),
  style: z.enum(["solid", "amoled", "translucent", "pixel", "minimalist"]).catch("solid"),
  size: z.enum(["2x2", "4x2", "4x4"]).catch("4x2"),
  showMascot: z.boolean(),
  showMission: z.boolean(),
  taskCount: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  showStreak: z.boolean(),
  progressStyle: z.enum(["bar", "text"]),
  progressShape: z.enum(["bar", "ring", "dots", "text"]).catch("bar"),
  privacyMode: z.boolean(),
  textSize: z.enum(["small", "medium", "large"]).catch("medium"),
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

// v2 deep progression schemas
const attributeLevelSchema = z.object({
  type: z.enum(["foco", "execucao", "consistencia", "disciplina"]),
  value: z.number().int().min(0).max(100),
  totalPoints: z.number().int().min(0),
});

const challengeSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(240),
  category: z.enum(["daily", "weekly", "milestone"]),
  targetValue: z.number().int().min(1),
  currentValue: z.number().int().min(0),
  xpReward: z.number().int().min(0).max(5000),
  completed: z.boolean(),
  completedAt: z.string().datetime().optional(),
  expiresAt: z.string().optional(),
  icon: z.string().min(1).max(10),
});

const cosmeticRewardSchema = z.object({
  id: z.string().min(1).max(120),
  type: z.enum(["title", "border", "badge", "mascot_skin"]),
  name: z.string().min(1).max(80),
  description: z.string().min(1).max(200),
  unlockedAt: z.string().datetime(),
  equipped: z.boolean(),
});

const weeklyReviewSchema = z.object({
  weekStartDate: z.string().date(),
  completionRate: z.number().min(0).max(100),
  totalXp: z.number().int().min(0),
  totalFocusMinutes: z.number().int().min(0),
  categoryBreakdown: z.record(z.string(), z.number()),
  topInsight: z.string().max(400),
  summary: z.string().max(600),
  achievements: z.array(z.string().max(200)).max(20),
  nextWeekFocus: z.string().max(300),
  recommendations: z.array(z.string().max(300)).max(10),
  source: z.enum(["ai", "local"]),
  generatedAt: z.string().datetime(),
});

const brainMessageSchema = z.object({
  id: z.string().min(1).max(120),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
  createdAt: z.string().datetime(),
});

const brainConversationSchema = z.object({
  messages: z.array(brainMessageSchema).max(200),
  memorySnapshot: z.string().max(2000).optional(),
  lastUpdatedAt: z.string().datetime(),
});

const commandCenterSchema = z.object({
  cardOrder: z.array(z.enum(["mission", "tasks", "progress", "focusMessage", "quickActions", "streak", "attributes", "brain"])).max(12),
  hiddenCards: z.array(z.enum(["mission", "tasks", "progress", "focusMessage", "quickActions", "streak", "attributes", "brain"])).max(12),
  density: z.enum(["compact", "normal", "comfortable"]),
  mode: z.enum(["default", "minimalist", "gamer", "productivity"]),
});

const focusRecoverySchema = z.object({
  sessionId: z.string().min(1).max(120),
  taskId: z.string().min(1).max(120).optional(),
  taskTitle: z.string().min(1).max(200),
  mode: z.enum(["pomodoro_25_5", "pomodoro_50_10", "flow", "custom"]),
  intention: z.string().max(200).optional(),
  plannedMinutes: z.number().int().min(1).max(480),
  pomodoroCount: z.number().int().min(0),
  startedAt: z.string().datetime(),
  elapsedAtSave: z.number().int().min(0),
  status: z.enum(["running", "paused", "break"]),
  breakElapsed: z.number().int().min(0),
  savedAt: z.string().datetime(),
});

export const progressSchema = z.object({
  totalXp: z.number().int().min(0).max(1_000_000_000),
  currentStreak: z.number().int().min(0).max(100_000),
  bestStreak: z.number().int().min(0).max(100_000),
  focusSessions: z.array(focusSessionSchema).max(10_000),
  achievements: z.array(achievementSchema).max(1_000),
  // v2 deep progression
  attributes: z.array(attributeLevelSchema).max(10).catch([]),
  challenges: z.array(challengeSchema).max(100).catch([]),
  cosmeticRewards: z.array(cosmeticRewardSchema).max(200).catch([]),
  equippedTitle: z.string().max(80).optional(),
  equippedBorder: z.string().max(80).optional(),
  mascotEvolution: z.enum(["default", "apprentice", "warrior", "sage", "nexus"]).catch("default"),
  weeklyReviews: z.array(weeklyReviewSchema).max(52).catch([]),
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
  // v2 optional additions
  brain: brainConversationSchema.optional(),
  commandCenter: commandCenterSchema.optional(),
  focusRecovery: focusRecoverySchema.optional(),
});
