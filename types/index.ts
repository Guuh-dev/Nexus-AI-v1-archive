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
export type AssistantTone = "direto" | "parceiro" | "treinador" | "mentor" | "analitico";
export type FocusPeriod = "manha" | "tarde" | "noite" | "flexivel";
export type SkillLevel = "iniciante" | "intermediario" | "avancado";
export type EnergyLevel = "baixa" | "media" | "alta";
export type ThemeId = "nexus" | "amoled" | "oneui" | "hud" | "pixel" | "cinematic" | "custom";
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type GamificationIntensity = "desativada" | "sutil" | "equilibrada" | "gamer" | "operacao" | "boss";
export type LearningStyle = "pratica" | "visual" | "leitura" | "explicacao" | "mista";
export type ProfessorMode = "especialista" | "variedade" | "nao_agora";
export type DashboardPreset =
  | "nexus-original"
  | "amoled"
  | "minimalista"
  | "produtividade"
  | "gamer"
  | "pixel-command"
  | "focus-first"
  | "progress-first"
  | "compacto"
  | "cinematico"
  | "personalizado";
export type FocusMode = "pomodoro" | "profundo" | "fluxo" | "sprint" | "personalizado";
export type ProgressShape = "barra" | "circulo" | "numero";
export type WidgetStyle = "nexus" | "amoled" | "transparente" | "glass" | "pixel" | "minimalista" | "gamer" | "neon" | "mascot" | "privacy";
export type WidgetSize = "1x1" | "2x1" | "2x2" | "3x2" | "4x1" | "4x2" | "4x3" | "4x4" | "5x2";
export type FeatureKey =
  | "brain"
  | "replanning"
  | "quickCapture"
  | "weeklyReview"
  | "commandCenter"
  | "gamification"
  | "focusOs"
  | "widgetStudio"
  | "weeklyPlanner"
  | "habits"
  | "operations"
  | "livingMascot"
  | "professor"
  | "voiceCapture";

export type FeatureFlags = Record<FeatureKey, boolean>;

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
  learningStyle: LearningStyle;
  preferredSessionMinutes: number;
  procrastinationTriggers: string[];
  strongestMotivators: string[];
  availableResources: string[];
  accessibilityNeeds: string[];
  gamificationIntensity: GamificationIntensity;
  challengesEnabled: boolean;
  bossesEnabled: boolean;
  weeklyReviewDay: Weekday;
  weeklyReviewTime: string;
  professorMode: ProfessorMode;
  learningGoal?: string;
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
  scheduledDate?: string;
  dueDate?: string;
  recurrence?: string;
  source?: "plan" | "capture" | "habit" | "operation" | "professor";
  operationId?: string;
  habitId?: string;
  completionToken?: string;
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
  category?: Category;
  mode?: FocusMode;
  intention?: string;
  measurableGoal?: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  totalFocusSeconds?: number;
  pausedSeconds?: number;
  interruptions?: number;
  xp: number;
  status: "completed" | "cancelled";
  startedAt: string;
  completedAt: string;
  recovered?: boolean;
  reflection?: string;
};

export type ActiveFocusState = {
  sessionId: string;
  taskId?: string;
  taskTitle: string;
  category?: Category;
  mode: FocusMode;
  intention: string;
  measurableGoal: string;
  durationSeconds: number;
  remainingSeconds: number;
  totalFocusSeconds: number;
  pausedSeconds: number;
  interruptions: number;
  status: "running" | "paused";
  startedAt: string;
  resumedAt?: string;
  pausedAt?: string;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
  cosmeticId?: string;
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

export type CoreAttributes = {
  foco: number;
  execucao: number;
  consistencia: number;
  disciplina: number;
};

export type Challenge = {
  id: string;
  type: "diario" | "semanal" | "especial" | "boss";
  title: string;
  description: string;
  target: number;
  progress: number;
  xpReward: number;
  cosmeticReward?: string;
  expiresAt?: string;
  completedAt?: string;
};

export type CosmeticUnlock = {
  id: string;
  kind: "tema" | "widget" | "mascote" | "acessorio" | "titulo" | "badge";
  title: string;
  unlockedAt: string;
  equipped?: boolean;
};

export type BrainRole = "user" | "assistant" | "system";
export type BrainMessage = {
  id: string;
  role: BrainRole;
  content: string;
  createdAt: string;
  status?: "sending" | "streaming" | "complete" | "failed" | "cancelled";
  regeneratedFrom?: string;
  proposalId?: string;
};

export type BrainConversation = {
  id: string;
  title: string;
  messages: BrainMessage[];
  summary: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  tone: AssistantTone;
  pinnedMemoryIds: string[];
};

export type BrainMemory = {
  id: string;
  kind: "mission" | "routine" | "preference" | "decision" | "pattern" | "learning" | "operation";
  title: string;
  content: string;
  sourceConversationId?: string;
  createdAt: string;
  updatedAt: string;
  enabled: boolean;
  explicit: boolean;
};

export type BrainContextIndicator = {
  key: string;
  label: string;
  detail: string;
};

export type ReplanProposal = {
  id: string;
  createdAt: string;
  reason: string;
  preservedTaskIds: string[];
  postponedTaskIds: string[];
  removedTaskIds: string[];
  pendingTaskIds: string[];
  newMainMission: MainMission;
  proposedTasks: Task[];
  previousMinutes: number;
  proposedMinutes: number;
  impact: string;
  status: "draft" | "confirmed" | "cancelled";
};

export type QuickCaptureDraft = {
  id: string;
  rawText: string;
  title: string;
  description?: string;
  category: Category;
  priority: Priority;
  estimatedMinutes: number;
  scheduledDate?: string;
  dueDate?: string;
  recurrence?: string;
  xp: number;
  createdAt: string;
};

export type WeeklyReview = {
  id: string;
  weekStart: string;
  weekEnd: string;
  completionPercentage: number;
  xpEarned: number;
  focusMinutes: number;
  streak: number;
  categoryTotals: Partial<Record<Category, number>>;
  bestPeriod: FocusPeriod;
  mostPostponed: string[];
  missionMinutes: number;
  consistencyScore: number;
  patterns: string[];
  keep: string[];
  reduce: string[];
  redistribute: string[];
  mainGoal: string;
  recommendedDailyMinutes: number;
  optionalChallenge?: string;
  source: "ai" | "offline";
  createdAt: string;
};

export type DashboardCardId = "mission" | "tasks" | "progress" | "focus" | "operation" | "professor" | "weekly" | "quickCapture" | "mascot";
export type DashboardCardConfig = {
  id: DashboardCardId;
  visible: boolean;
  size: "compacto" | "medio" | "grande";
};

export type CommandCenterPreferences = {
  preset: DashboardPreset;
  cards: DashboardCardConfig[];
  density: "compacta" | "confortavel" | "espacosa";
  glowIntensity: 0 | 1 | 2 | 3;
  backgroundEffect: "none" | "grid" | "particles" | "gradient" | "scanlines";
  animations: boolean;
  mascotVisible: boolean;
  detailLevel: "resumido" | "detalhado";
  quickActions: Array<"capture" | "focus" | "brain" | "replan" | "operation" | "professor">;
};

export type WidgetInstancePreferences = {
  id: string;
  appWidgetId?: number;
  name: string;
  size: WidgetSize;
  style: WidgetStyle;
  accentColor: string;
  opacity: number;
  textScale: "pequeno" | "medio" | "grande";
  rounded: "leve" | "media" | "forte";
  glow: 0 | 1 | 2 | 3;
  mascotId: string;
  showMission: boolean;
  showTasks: boolean;
  showXp: boolean;
  showLevel: boolean;
  showStreak: boolean;
  showFocus: boolean;
  showProgress: boolean;
  taskCount: 0 | 1 | 2 | 3 | 4 | 5;
  progressShape: ProgressShape;
  privacyMode: boolean;
  tapAction: "today" | "brain" | "capture" | "focus" | "progress" | "operation";
  updatedAt: string;
};

export type WidgetPreferences = {
  background: "solid" | "amoled" | "translucent";
  showMascot: boolean;
  showMission: boolean;
  taskCount: 1 | 2 | 3;
  showStreak: boolean;
  progressStyle: "bar" | "text";
  privacyMode: boolean;
  instances: WidgetInstancePreferences[];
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
  featureFlags: FeatureFlags;
  commandCenter: CommandCenterPreferences;
  ambientSoundsEnabled: boolean;
};

export type ProgressState = {
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  focusSessions: FocusSession[];
  achievements: Achievement[];
  attributes: CoreAttributes;
  challenges: Challenge[];
  cosmetics: CosmeticUnlock[];
  equippedTitle?: string;
  mascotLevel: number;
};

export type Habit = {
  id: string;
  title: string;
  description?: string;
  category: Category;
  frequency: "diaria" | "semanal" | "personalizada";
  days: Weekday[];
  time?: string;
  weeklyTarget: number;
  currentWeekCount: number;
  streak: number;
  bestStreak: number;
  difficulty: "leve" | "media" | "alta";
  reminders: boolean;
  pausedUntil?: string;
  recoveryDays: number;
  createdAt: string;
  history: Array<{ date: string; completed: boolean }>;
};

export type OperationPhase = {
  id: string;
  title: string;
  description: string;
  order: number;
  completed: boolean;
  milestone?: string;
};

export type Operation = {
  id: string;
  title: string;
  objective: string;
  deadline: string;
  status: "planejada" | "ativa" | "pausada" | "concluida" | "cancelada";
  phases: OperationPhase[];
  relatedTaskIds: string[];
  progress: number;
  risk: "baixo" | "medio" | "alto";
  specialXp: number;
  finalChallenge?: string;
  closureReport?: string;
  createdAt: string;
  updatedAt: string;
};

export type ProfessorRoadmapStep = {
  id: string;
  title: string;
  description: string;
  order: number;
  status: "bloqueado" | "disponivel" | "em_progresso" | "concluido";
  estimatedMinutes: number;
  masteryScore: number;
  lessons: string[];
  exercises: string[];
  project?: string;
  reviewAt?: string;
};

export type ProfessorState = {
  enabled: boolean;
  mascotId: string;
  mode: ProfessorMode;
  learningGoal?: string;
  currentLevel: SkillLevel;
  targetDescription?: string;
  roadmap: ProfessorRoadmapStep[];
  currentStepId?: string;
  masteryScore: number;
  lastSessionAt?: string;
  notes: string[];
  createdAt?: string;
  updatedAt?: string;
};

export type MascotState = {
  activeMascotId: string;
  unlockedMascotIds: string[];
  equippedAccessories: string[];
  mood: "idle" | "focused" | "celebrating" | "sleeping" | "concerned" | "offline" | "boss";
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
  brainConversations: BrainConversation[];
  brainMemories: BrainMemory[];
  activeConversationId?: string;
  pendingReplan?: ReplanProposal;
  quickCaptureDrafts: QuickCaptureDraft[];
  weeklyReviews: WeeklyReview[];
  activeFocus?: ActiveFocusState;
  habits: Habit[];
  operations: Operation[];
  professor: ProfessorState;
  mascot: MascotState;
  processedActionIds: string[];
  lastMigrationBackupAt?: string;
};

export type WidgetPayload = {
  schemaVersion?: number;
  date: string;
  mainMission: string;
  tasks: Array<{ id: string; title: string; completed: boolean; xp?: number }>;
  completedCount: number;
  totalCount: number;
  streak: number;
  totalXp?: number;
  level?: number;
  focusMinutes?: number;
  activeOperation?: string;
  instances?: WidgetInstancePreferences[];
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
  meta?: { model: string; reasoningTokens?: number; repaired: boolean };
};

export type NexusAiKind = "brain" | "quick_capture" | "replan" | "weekly_review" | "professor" | "habit_suggestion";
export type NexusAiRequest = {
  kind: NexusAiKind;
  requestId: string;
  clientId: string;
  payload: unknown;
  context?: unknown;
};
