// ─────────────────────────────────────────────────────────────────────────────
// Nexus AI — Types v3
// ─────────────────────────────────────────────────────────────────────────────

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
export type ThemeId = "nexus" | "amoled" | "oneui" | "hud" | "forest" | "neon" | "minimal" | "gamer" | "custom";
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// ── Profile ──────────────────────────────────────────────────────────────────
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
  // Extended v3 profile fields
  lifeContext?: string;           // what the user's life situation is
  biggestChallenge?: string;      // what's hardest for them
  motivation?: string;            // what drives them
  learningStyle?: "pratico" | "teorico" | "visual" | "auditivo";
  wantsChallenges?: boolean;       // boss battles / challenges
  wantsBossMode?: boolean;         // boss fight gamification
  gamificationIntensity?: GamificationIntensity;
  wantsRoadmap?: boolean;         // professor roadmap feature
  roadmapSubject?: string;        // what they want to master
  ambientSoundPreference?: AmbientSoundId | "none";
  weeklyReviewDay?: Weekday;
  weeklyReviewTime?: string;
  createdAt: string;
  updatedAt: string;
};

export type OnboardingDraft = Partial<Profile>;

// ── Tasks & Plans ─────────────────────────────────────────────────────────────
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
  operationId?: string;     // v3: linked operation
  habitId?: string;         // v3: generated from habit
  dueDate?: string;         // v3: explicit due date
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

// ── Focus Sessions ────────────────────────────────────────────────────────────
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
  ambientSound?: AmbientSoundId;
  intention?: string;
  operationId?: string;
};

// ── Achievements ──────────────────────────────────────────────────────────────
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

// ── Widget Studio ─────────────────────────────────────────────────────────────
export type WidgetSize =
  | "1x1"
  | "2x1"
  | "2x2"
  | "3x2"
  | "4x1"
  | "4x2"
  | "4x3"
  | "4x4"
  | "5x2";

export type WidgetStyle =
  | "solid"
  | "amoled"
  | "translucent"
  | "glass"
  | "pixel"
  | "minimalist"
  | "gamer"
  | "neon"
  | "mascot"
  | "privacy";

export type WidgetProgressShape = "bar" | "ring" | "dots" | "text" | "circle";
export type WidgetTapAction = "open_app" | "open_focus" | "open_capture" | "complete_task" | "open_today";

export type WidgetPreferences = {
  background: "solid" | "amoled" | "translucent"; // legacy
  style: WidgetStyle;
  size: WidgetSize;
  showMascot: boolean;
  showMission: boolean;
  taskCount: 1 | 2 | 3 | 4 | 5;
  showStreak: boolean;
  showXp: boolean;
  showLevel: boolean;
  progressStyle: "bar" | "text"; // legacy
  progressShape: WidgetProgressShape;
  privacyMode: boolean;
  textSize: "small" | "medium" | "large";
  tapAction: WidgetTapAction;
  opacity: number; // 0.5–1.0
  instanceId?: string; // multiple widget instances
};

// ── Preferences ───────────────────────────────────────────────────────────────
export type Preferences = {
  theme: ThemeId;
  customAccent: string;
  haptics: boolean;
  sound: boolean;
  reducedMotion: boolean;
  notificationEnabled: boolean;
  notificationTime: string;
  widget: WidgetPreferences;
  // v3
  ambientSoundEnabled: boolean;
  defaultAmbientSound: AmbientSoundId | "none";
  gamificationIntensity: GamificationIntensity;
};

// ── Command Center ────────────────────────────────────────────────────────────
export type DashboardCard =
  | "mission"
  | "tasks"
  | "progress"
  | "focusMessage"
  | "quickActions"
  | "streak"
  | "attributes"
  | "brain"
  | "operation"
  | "habits"
  | "weeklyProgress"
  | "boss";

export type DashboardDensity = "compact" | "normal" | "comfortable";
export type DashboardMode =
  | "default"
  | "minimalist"
  | "gamer"
  | "productivity"
  | "amoled"
  | "pixel_command"
  | "focus_first"
  | "progress_first"
  | "compact"
  | "cinematic"
  | "custom";

export type CommandCenterConfig = {
  cardOrder: DashboardCard[];
  hiddenCards: DashboardCard[];
  density: DashboardDensity;
  mode: DashboardMode;
  glowIntensity: "none" | "subtle" | "strong";
  showAnimations: boolean;
  backgroundStyle: "solid" | "gradient" | "noise" | "mesh";
  showMascotOnDashboard: boolean;
  compactMission: boolean;
};

// ── Weekly Review ─────────────────────────────────────────────────────────────
export type WeeklyReview = {
  weekStartDate: string;
  completionRate: number;
  totalXp: number;
  totalFocusMinutes: number;
  categoryBreakdown: Record<string, number>;
  topInsight: string;
  summary: string;
  achievements: string[];
  nextWeekFocus: string;
  recommendations: string[];
  consistencyScore: number;   // 0–100
  bestTimeOfDay?: string;
  mostPostponed?: string;
  weeklyChallenge?: string;
  source: "ai" | "local";
  generatedAt: string;
};

// ── Deep Progression ──────────────────────────────────────────────────────────
export type AttributeType = "foco" | "execucao" | "consistencia" | "disciplina";

export type AttributeLevel = {
  type: AttributeType;
  value: number; // 0–100
  totalPoints: number;
};

export type ChallengeCategory = "daily" | "weekly" | "milestone" | "boss";

export type Challenge = {
  id: string;
  title: string;
  description: string;
  category: ChallengeCategory;
  targetValue: number;
  currentValue: number;
  xpReward: number;
  completed: boolean;
  completedAt?: string;
  expiresAt?: string;
  icon: string;
};

export type CosmeticType = "title" | "border" | "badge" | "mascot_skin" | "theme" | "widget_style";

export type CosmeticReward = {
  id: string;
  type: CosmeticType;
  name: string;
  description: string;
  unlockedAt: string;
  equipped: boolean;
};

export type MascotEvolution = "default" | "apprentice" | "warrior" | "sage" | "nexus";
export type MascotCharacter = "nexus" | "professor_owl" | "pixel_rat" | "ghost" | "robot";

// ── Boss Battles ──────────────────────────────────────────────────────────────
export type BossRequirementType = "tasks_completed" | "focus_minutes" | "streak_days" | "xp_earned" | "mission_completed";

export type BossRequirement = {
  type: BossRequirementType;
  target: number;
  current: number;
  description: string;
};

export type BossStatus = "locked" | "active" | "defeated" | "escaped";

export type BossChallenge = {
  id: string;
  name: string;
  lore: string;
  icon: string;
  hp: number;
  currentHp: number;
  maxHp: number;
  xpReward: number;
  cosmeticReward?: string;
  requirements: BossRequirement[];
  status: BossStatus;
  startedAt?: string;
  defeatedAt?: string;
  expiresAt?: string;
  weekNumber: number;
};

// ── Gamification ──────────────────────────────────────────────────────────────
export type GamificationIntensity =
  | "off"
  | "subtle"
  | "balanced"
  | "gamer"
  | "operation"
  | "boss_mode";

// ── Focus OS ──────────────────────────────────────────────────────────────────
export type FocusMode = "pomodoro_25_5" | "pomodoro_50_10" | "flow" | "sprint" | "custom";

export type AmbientSoundId =
  | "rain"
  | "forest"
  | "cafe"
  | "brown_noise"
  | "white_noise"
  | "lofi"
  | "ocean"
  | "thunder"
  | "fireplace"
  | "keyboard"
  | "minimal_beeps";

export type AmbientSound = {
  id: AmbientSoundId;
  name: string;
  emoji: string;
  description: string;
  category: "nature" | "urban" | "noise" | "music";
};

export type FocusRecovery = {
  sessionId: string;
  taskId?: string;
  taskTitle: string;
  mode: FocusMode;
  intention?: string;
  plannedMinutes: number;
  pomodoroCount: number;
  startedAt: string;
  elapsedAtSave: number;
  status: "running" | "paused" | "break";
  breakElapsed: number;
  savedAt: string;
  ambientSound?: AmbientSoundId;
  operationId?: string;
};

// ── Nexus Brain — Multiple Conversations ──────────────────────────────────────
export type BrainRole = "user" | "assistant" | "system";

export type BrainMessage = {
  id: string;
  role: BrainRole;
  content: string;
  createdAt: string;
  error?: boolean;
};

export type BrainChat = {
  id: string;
  title: string;
  messages: BrainMessage[];
  memorySnapshot?: string;
  pinned: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BrainMemoryEntry = {
  id: string;
  key: string;
  value: string;
  source: "auto" | "user";
  updatedAt: string;
};

export type BrainStore = {
  chats: BrainChat[];
  memory: BrainMemoryEntry[];
  activeChatId?: string;
};

// Legacy (kept for migration compat)
export type BrainConversation = {
  messages: BrainMessage[];
  memorySnapshot?: string;
  lastUpdatedAt: string;
};

// ── Professor & Roadmap ───────────────────────────────────────────────────────
export type RoadmapStage = {
  id: string;
  order: number;
  title: string;
  description: string;
  resources: string[];
  practiceTask: string;
  estimatedDays: number;
  completed: boolean;
  completedAt?: string;
  xp: number;
};

export type Roadmap = {
  id: string;
  subject: string;
  description: string;
  targetLevel: "básico" | "intermediário" | "avançado" | "especialista";
  stages: RoadmapStage[];
  totalDays: number;
  currentStageIndex: number;
  createdAt: string;
  source: "ai" | "local";
};

export type ProfessorMessage = {
  id: string;
  role: "professor" | "user";
  content: string;
  createdAt: string;
};

export type ProfessorState = {
  hasInteracted: boolean;
  wantsRoadmap: boolean;
  roadmapSubject?: string;
  targetLevel?: Roadmap["targetLevel"];
  roadmap?: Roadmap;
  conversations: ProfessorMessage[];
  lastInteractionAt?: string;
  preferVariety: boolean; // false = focused roadmap; true = variety learning
};

// ── Operation Mode ────────────────────────────────────────────────────────────
export type OperationStatus = "planning" | "active" | "paused" | "completed" | "abandoned";

export type OperationMilestone = {
  id: string;
  title: string;
  description?: string;
  dueDate?: string;
  completed: boolean;
  completedAt?: string;
  xp: number;
};

export type OperationPhase = {
  id: string;
  title: string;
  description?: string;
  milestones: OperationMilestone[];
  completed: boolean;
};

export type Operation = {
  id: string;
  title: string;
  codename: string; // e.g. "PRIMEIRO FREELANCE"
  objective: string;
  category: Category;
  deadline: string;
  phases: OperationPhase[];
  currentPhaseIndex: number;
  status: OperationStatus;
  xpEarned: number;
  xpGoal: number;
  linkedTaskIds: string[];
  widgetEnabled: boolean;
  createdAt: string;
  completedAt?: string;
};

// ── Habits & Routines ─────────────────────────────────────────────────────────
export type HabitFrequency = "daily" | "weekdays" | "weekends" | "custom";
export type HabitDifficulty = "easy" | "medium" | "hard";

export type HabitCompletion = {
  date: string;
  completedAt: string;
  skipped?: boolean;
  skipReason?: string;
};

export type Habit = {
  id: string;
  title: string;
  description?: string;
  category: Category;
  frequency: HabitFrequency;
  activeDays: Weekday[];
  targetTime?: string; // "08:00"
  weeklyGoal: number; // days per week
  currentStreak: number;
  bestStreak: number;
  difficulty: HabitDifficulty;
  reminderEnabled: boolean;
  xpPerCompletion: number;
  completions: HabitCompletion[];
  pauseUntil?: string; // planned break
  createdAt: string;
  archived: boolean;
  color?: string;
  icon: string;
};

// ── Visual Weekly Planning ────────────────────────────────────────────────────
export type WeeklyPlanEntry = {
  date: string;
  taskIds: string[];
  missionTitle?: string;
  capacityMinutes: number;
  notes?: string;
};

export type VisualWeeklyPlan = {
  weekStart: string; // Monday
  entries: WeeklyPlanEntry[];
  createdAt: string;
  updatedAt: string;
};

// ── Quick Capture ─────────────────────────────────────────────────────────────
export type QuickCaptureResult = {
  title: string;
  category: Category;
  priority: Priority;
  estimatedMinutes: number;
  xp: number;
  description?: string;
  dueDate?: string;
  operationId?: string;
  habitId?: string;
};

// ── Progress State ────────────────────────────────────────────────────────────
export type ProgressState = {
  totalXp: number;
  currentStreak: number;
  bestStreak: number;
  focusSessions: FocusSession[];
  achievements: Achievement[];
  // Deep progression (v2+)
  attributes: AttributeLevel[];
  challenges: Challenge[];
  cosmeticRewards: CosmeticReward[];
  equippedTitle?: string;
  equippedBorder?: string;
  equippedBadge?: string;
  mascotEvolution: MascotEvolution;
  weeklyReviews: WeeklyReview[];
  // v3
  bossChallenges: BossChallenge[];
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
};

// ── Full App Data ─────────────────────────────────────────────────────────────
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
  // v2 additions
  brain?: BrainConversation; // legacy — migrated to brainStore
  commandCenter?: CommandCenterConfig;
  focusRecovery?: FocusRecovery;
  // v3 additions
  brainStore?: BrainStore;
  professor?: ProfessorState;
  operations?: Operation[];
  habits?: Habit[];
  visualWeeklyPlan?: VisualWeeklyPlan;
  featureFlags?: FeatureFlags;
  lastBackupAt?: string;
};

// ── Feature Flags ─────────────────────────────────────────────────────────────
export type FeatureFlags = {
  brainEnabled: boolean;
  operationsEnabled: boolean;
  habitsEnabled: boolean;
  weeklyPlanEnabled: boolean;
  professorEnabled: boolean;
  bossEnabled: boolean;
  ambientSoundsEnabled: boolean;
  widgetStudioEnabled: boolean;
};

// ── Widget Payload ────────────────────────────────────────────────────────────
export type WidgetPayload = {
  date: string;
  mainMission: string;
  tasks: Array<{ id: string; title: string; completed: boolean }>;
  completedCount: number;
  totalCount: number;
  streak: number;
  level?: number;
  xp?: number;
  operationTitle?: string;
  appearance?: {
    background: WidgetPreferences["background"];
    style: WidgetStyle;
    size: WidgetSize;
    showMascot: boolean;
    showMission: boolean;
    showStreak: boolean;
    progressShape: WidgetProgressShape;
    accentColor: string;
    opacity: number;
  };
};

// ── API Types ─────────────────────────────────────────────────────────────────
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

export type BrainRequest = {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  contextSnapshot: string;
  clientId: string;
  requestId: string;
};

export type BrainResponse = {
  reply: string;
  memorySnapshot?: string;
};

export type ReviewRequest = {
  profile: Profile;
  weekStats: {
    completionRate: number;
    totalXp: number;
    totalFocusMinutes: number;
    daysCompleted: number;
    categoryBreakdown: Record<string, number>;
    topAchievements: string[];
  };
  clientId: string;
  requestId: string;
};

export type ReviewResponse = {
  review: Omit<WeeklyReview, "weekStartDate" | "source" | "generatedAt">;
};

export type QuickCaptureRequest = {
  input: string;
  profile: Pick<Profile, "priorities" | "mainGoal" | "availableMinutes">;
  clientId: string;
  requestId: string;
};

export type QuickCaptureResponse = {
  task: QuickCaptureResult;
};

export type RoadmapRequest = {
  subject: string;
  targetLevel: Roadmap["targetLevel"];
  profile: Pick<Profile, "mainGoal" | "skillLevel" | "availableMinutes">;
  clientId: string;
  requestId: string;
};

export type RoadmapResponse = {
  roadmap: Omit<Roadmap, "id" | "createdAt" | "currentStageIndex" | "source">;
};
