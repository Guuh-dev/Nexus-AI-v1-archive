import type { AppData, Preferences, Profile } from "@/types";

export const STORAGE_VERSION = 1;
export const STORAGE_KEY = "@nexus-ai/state";
export const TEMP_STORAGE_KEYS = ["@nexus-ai/onboarding-request", "@nexus-ai/loading"];

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "nexus",
  customAccent: "#8B5CF6",
  haptics: true,
  sound: false,
  reducedMotion: false,
  notificationEnabled: false,
  notificationTime: "18:00",
  widget: {
    background: "solid",
    showMascot: true,
    showMission: true,
    taskCount: 3,
    showStreak: true,
    progressStyle: "bar",
    privacyMode: false,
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
  },
  corruptionWarnings: [],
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
});

export const PRIORITY_XP = {
  baixa: 15,
  media: 30,
  alta: 50,
} as const;

export const MAIN_MISSION_XP = 75;
