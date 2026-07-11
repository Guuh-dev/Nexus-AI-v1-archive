import type {
  AppData,
  CommandCenterPreferences,
  FeatureFlags,
  Preferences,
  Profile,
  WidgetInstancePreferences,
} from "@/types";

export const STORAGE_VERSION = 2;
export const STORAGE_KEY = "@nexus-ai/state";
export const MIGRATION_BACKUP_KEY = "@nexus-ai/pre-migration-v1";
export const CHECKPOINTS_KEY = "@nexus-ai/checkpoints";
export const WIDGET_ACTION_QUEUE_KEY = "@nexus-ai/widget-action-queue";
export const TEMP_STORAGE_KEYS = ["@nexus-ai/onboarding-request", "@nexus-ai/loading", WIDGET_ACTION_QUEUE_KEY];

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  brain: true,
  replanning: true,
  quickCapture: true,
  weeklyReview: true,
  commandCenter: true,
  gamification: true,
  focusOs: true,
  widgetStudio: true,
  weeklyPlanner: true,
  habits: true,
  operations: true,
  livingMascot: true,
  professor: true,
  voiceCapture: false,
};

export const DEFAULT_COMMAND_CENTER: CommandCenterPreferences = {
  preset: "nexus-original",
  cards: [
    { id: "mascot", visible: true, size: "compacto" },
    { id: "mission", visible: true, size: "grande" },
    { id: "quickCapture", visible: true, size: "compacto" },
    { id: "tasks", visible: true, size: "grande" },
    { id: "focus", visible: true, size: "medio" },
    { id: "progress", visible: true, size: "medio" },
    { id: "operation", visible: true, size: "medio" },
    { id: "professor", visible: true, size: "medio" },
    { id: "weekly", visible: true, size: "medio" },
  ],
  density: "confortavel",
  glowIntensity: 1,
  backgroundEffect: "gradient",
  animations: true,
  mascotVisible: true,
  detailLevel: "detalhado",
  quickActions: ["capture", "focus", "brain", "replan", "professor"],
};

export const DEFAULT_WIDGET_INSTANCE: WidgetInstancePreferences = {
  id: "default-widget",
  name: "Nexus principal",
  size: "4x2",
  style: "nexus",
  accentColor: "#8B5CF6",
  opacity: 0.96,
  textScale: "medio",
  rounded: "forte",
  glow: 1,
  mascotId: "nexus-snake",
  showMission: true,
  showTasks: true,
  showXp: false,
  showLevel: false,
  showStreak: true,
  showFocus: false,
  showProgress: true,
  taskCount: 3,
  progressShape: "barra",
  privacyMode: false,
  tapAction: "today",
  updatedAt: new Date(0).toISOString(),
};

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "nexus",
  customAccent: "#8B5CF6",
  haptics: true,
  sound: false,
  reducedMotion: false,
  notificationEnabled: false,
  notificationTime: "18:00",
  ambientSoundsEnabled: false,
  featureFlags: DEFAULT_FEATURE_FLAGS,
  commandCenter: DEFAULT_COMMAND_CENTER,
  widget: {
    background: "solid",
    showMascot: true,
    showMission: true,
    taskCount: 3,
    showStreak: true,
    progressStyle: "bar",
    privacyMode: false,
    instances: [DEFAULT_WIDGET_INSTANCE],
  },
};

export const DEFAULT_APP_DATA: AppData = {
  storageVersion: STORAGE_VERSION,
  installationId: "",
  onboardingCompleted: false,
  onboardingDraft: {},
  history: [],
  recurringTasks: [],
  preferences: DEFAULT_PREFERENCES,
  progress: {
    totalXp: 0,
    currentStreak: 0,
    bestStreak: 0,
    focusSessions: [],
    achievements: [],
    attributes: { foco: 0, execucao: 0, consistencia: 0, disciplina: 0 },
    challenges: [],
    cosmetics: [],
    mascotLevel: 1,
  },
  corruptionWarnings: [],
  brainConversations: [],
  brainMemories: [],
  quickCaptureDrafts: [],
  weeklyReviews: [],
  habits: [],
  operations: [],
  professor: {
    enabled: false,
    mascotId: "professor-orbit",
    mode: "nao_agora",
    currentLevel: "iniciante",
    roadmap: [],
    masteryScore: 0,
    notes: [],
  },
  mascot: {
    activeMascotId: "nexus-snake",
    unlockedMascotIds: ["nexus-snake", "professor-orbit", "byte-fox", "ember-dragon", "nova-owl"],
    equippedAccessories: [],
    mood: "idle",
  },
  processedActionIds: [],
};

export const createProfileDefaults = (): Partial<Profile> => ({
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
  availableMinutes: 120,
  activeDays: [1, 2, 3, 4, 5, 6],
  schedule: "",
  focusPeriod: "tarde",
  skillLevel: "iniciante",
  energyLevel: "media",
  priorities: ["dinheiro", "desenvolvimento", "estudos"],
  maxDailyTasks: 4,
  intensity: "equilibrado",
  assistantTone: "treinador",
  learningStyle: "mista",
  preferredSessionMinutes: 50,
  procrastinationTriggers: [],
  strongestMotivators: [],
  availableResources: [],
  accessibilityNeeds: [],
  gamificationIntensity: "equilibrada",
  challengesEnabled: true,
  bossesEnabled: false,
  weeklyReviewDay: 0,
  weeklyReviewTime: "19:00",
  professorMode: "nao_agora",
});

export const PRIORITY_XP = { baixa: 15, media: 30, alta: 50 } as const;
export const MAIN_MISSION_XP = 75;
