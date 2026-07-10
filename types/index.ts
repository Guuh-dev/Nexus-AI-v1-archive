export const CATEGORIES = [
  "desenvolvimento",
  "estudos",
  "dinheiro",
  "saude",
  "organizacao",
  "pessoal",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Priority = "alta" | "media" | "baixa";
export type PlanSource = "ai" | "offline";
export type Intensity = "leve" | "equilibrado" | "intenso";
export type AssistantTone = "direto" | "parceiro" | "treinador";
export type FocusPeriod = "manha" | "tarde" | "noite" | "flexivel";
export type SkillLevel = "iniciante" | "intermediario" | "avancado";
export type EnergyLevel = "baixa" | "media" | "alta";
export type ThemeId = "nexus" | "amoled" | "oneui" | "hud" | "custom";
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Profile = {
  name: string;
  nickname: string;
  timezone: string;
  mainGoal: string;
  goalReason: string;
  deadline?: string;
  availableMinutes: number;
  activeDays: Weekday[];
  schedule: string;
  focusPeriod: FocusPeriod;
  skillLevel: SkillLevel;
  energyLevel: EnergyLevel;
  priorities: Category[];
  maxDailyTasks: number;
  intensity: Intensity;
  assistantTone: AssistantTone;
  createdAt: string;
  updatedAt: string;
};

export type OnboardingDraft = Partial<Profile>;

export type MainMission = {
  title: string;
  description: string;
  estimatedMinutes: number;
  priority: Priority;
  completed: boolean;
  completedAt?: string;
  xp: number;
};

export type Task = {
  id: string;
  title: string;
  description?: string;
  category: Category;
  priority: Priority;
  estimatedMinutes: number;
  xp: number;
  recurring: boolean;
  completed: boolean;
  completedAt?: string;
  postponedFrom?: string;
};

export type DailyPlan = {
  date: string;
  mainMission: MainMission;
  tasks: Task[];
  focusMessage: string;
  avoidToday: string[];
  totalEstimatedMinutes: number;
  source: PlanSource;
  warning?: string;
  createdAt: string;
  requestId: string;
};

export type AiDailyPlan = {
  date: string;
  mainMission: Omit<MainMission, "completed" | "completedAt" | "xp">;
  tasks: Array<Omit<Task, "completed" | "completedAt" | "postponedFrom">>;
  focusMessage: string;
  avoidToday: string[];
  totalEstimatedMinutes: number;
};

export type FocusSession = {
  id: string;
  taskId?: string;
  taskTitle: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  xp: number;
  status: "completed" | "cancelled";
  startedAt: string;
  completedAt: string;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
};

export type DayHistory = {
  date: string;
  plan: DailyPlan;
  completedTasks: number;
  totalTasks: number;
  completionPercentage: number;
  xpEarned: number;
  focusMinutes: number;
  countedForStreak: boolean;
};

export type WidgetPreferences = {
  background: "solid" | "amoled" | "translucent";
  showMascot: boolean;
  showMission: boolean;
  taskCount: 1 | 2 | 3;
  showStreak: boolean;
  progressStyle: "bar" | "text";
  privacyMode: boolean;
};

export type Preferences = {
  theme: ThemeId;
  customAccent: string;
  haptics: boolean;
  sound: boolean;
  reducedMotion: boolean;
  notificationEnabled: boolean;
  notificationTime: string;
  widget: WidgetPreferences;
};

export type ProgressState = {
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  focusSessions: FocusSession[];
  achievements: Achievement[];
};

export type AppData = {
  storageVersion: number;
  installationId: string;
  profile?: Profile;
  onboardingCompleted: boolean;
  onboardingDraft: OnboardingDraft;
  activePlan?: DailyPlan;
  history: DayHistory[];
  recurringTasks: Task[];
  preferences: Preferences;
  progress: ProgressState;
  lastGeneratedDate?: string;
  lastAiAttemptDate?: string;
  corruptionWarnings: string[];
};

export type WidgetPayload = {
  date: string;
  mainMission: string;
  tasks: Array<{
    id: string;
    title: string;
    completed: boolean;
  }>;
  completedCount: number;
  totalCount: number;
  streak: number;
  appearance?: {
    background: WidgetPreferences["background"];
    showMascot: boolean;
    showMission: boolean;
    showStreak: boolean;
    progressStyle: WidgetPreferences["progressStyle"];
    accentColor: string;
  };
};

export type PlanRequest = {
  profile: Profile;
  date: string;
  requestId: string;
  clientId: string;
  carryOver?: Task[];
};

export type PlanResponse = {
  plan: DailyPlan;
  warning?: string;
  meta?: {
    model: string;
    reasoningTokens?: number;
    repaired: boolean;
  };
};
