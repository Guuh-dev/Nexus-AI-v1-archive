import type {
  AmbientSound,
  AmbientSoundId,
  AppData,
  AttributeLevel,
  AttributeType,
  BossChallenge,
  CommandCenterConfig,
  DashboardCard,
  FeatureFlags,
  GamificationIntensity,
  Preferences,
  Profile,
  WidgetPreferences,
} from "@/types";

export const STORAGE_VERSION = 3;
export const STORAGE_KEY = "@nexus-ai/state";
export const TEMP_STORAGE_KEYS = ["@nexus-ai/onboarding-request", "@nexus-ai/loading"];

// ── Widget ───────────────────────────────────────────────────────────────────
export const DEFAULT_WIDGET_PREF: WidgetPreferences = {
  background: "solid",
  style: "solid",
  size: "4x2",
  showMascot: true,
  showMission: true,
  taskCount: 3,
  showStreak: true,
  showXp: false,
  showLevel: false,
  progressStyle: "bar",
  progressShape: "bar",
  privacyMode: false,
  textSize: "medium",
  tapAction: "open_today",
  opacity: 1.0,
};

// ── Command Center ────────────────────────────────────────────────────────────
export const DEFAULT_CARD_ORDER: DashboardCard[] = [
  "mission",
  "tasks",
  "progress",
  "quickActions",
  "focusMessage",
  "streak",
  "attributes",
];

export const DEFAULT_COMMAND_CENTER: CommandCenterConfig = {
  cardOrder: DEFAULT_CARD_ORDER,
  hiddenCards: [],
  density: "normal",
  mode: "default",
  glowIntensity: "subtle",
  showAnimations: true,
  backgroundStyle: "solid",
  showMascotOnDashboard: true,
  compactMission: false,
};

// ── Preferences ───────────────────────────────────────────────────────────────
export const DEFAULT_PREFERENCES: Preferences = {
  theme: "nexus",
  customAccent: "#8B5CF6",
  haptics: true,
  sound: false,
  reducedMotion: false,
  notificationEnabled: false,
  notificationTime: "18:00",
  widget: DEFAULT_WIDGET_PREF,
  ambientSoundEnabled: false,
  defaultAmbientSound: "none",
  gamificationIntensity: "balanced",
};

// ── Attributes ────────────────────────────────────────────────────────────────
export const DEFAULT_ATTRIBUTES: AttributeLevel[] = (
  ["foco", "execucao", "consistencia", "disciplina"] as AttributeType[]
).map((type) => ({ type, value: 0, totalPoints: 0 }));

// ── Feature Flags ─────────────────────────────────────────────────────────────
export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  brainEnabled: true,
  operationsEnabled: true,
  habitsEnabled: true,
  weeklyPlanEnabled: true,
  professorEnabled: true,
  bossEnabled: true,
  ambientSoundsEnabled: true,
  widgetStudioEnabled: true,
};

// ── XP & Levels ───────────────────────────────────────────────────────────────
export const PRIORITY_XP = { baixa: 15, media: 30, alta: 50 } as const;
export const MAIN_MISSION_XP = 75;

export const XP_PER_LEVEL = (level: number) => Math.floor(100 * Math.pow(1.35, level - 1));

export function calculateLevel(totalXp: number): { level: number; currentLevelXp: number; nextLevelXp: number } {
  let level = 1;
  let accumulated = 0;
  while (true) {
    const needed = XP_PER_LEVEL(level);
    if (accumulated + needed > totalXp) {
      return { level, currentLevelXp: totalXp - accumulated, nextLevelXp: needed };
    }
    accumulated += needed;
    level++;
    if (level > 100) return { level: 100, currentLevelXp: 0, nextLevelXp: 1 };
  }
}

// ── Ambient Sounds ────────────────────────────────────────────────────────────
export const AMBIENT_SOUNDS: AmbientSound[] = [
  { id: "rain", name: "Chuva", emoji: "🌧", description: "Chuva suave e constante", category: "nature" },
  { id: "forest", name: "Floresta", emoji: "🌲", description: "Pássaros e folhas ao vento", category: "nature" },
  { id: "cafe", name: "Café", emoji: "☕", description: "Burburinho de cafeteria", category: "urban" },
  { id: "brown_noise", name: "Ruído Marrom", emoji: "🔊", description: "Tom baixo e profundo", category: "noise" },
  { id: "white_noise", name: "Ruído Branco", emoji: "📡", description: "Cobertura total de sons", category: "noise" },
  { id: "lofi", name: "Lo-Fi", emoji: "🎵", description: "Beats lentos e relaxantes", category: "music" },
  { id: "ocean", name: "Oceano", emoji: "🌊", description: "Ondas quebrando na praia", category: "nature" },
  { id: "thunder", name: "Tempestade", emoji: "⛈", description: "Chuva com trovões distantes", category: "nature" },
  { id: "fireplace", name: "Lareira", emoji: "🔥", description: "Crepitar do fogo", category: "nature" },
  { id: "keyboard", name: "Teclado", emoji: "⌨️", description: "Mecânico ambiente de trabalho", category: "urban" },
  { id: "minimal_beeps", name: "Mínimo", emoji: "◦", description: "Sons minimalistas sutis", category: "music" },
];

// ── Gamification Modes ────────────────────────────────────────────────────────
export const GAMIFICATION_LABELS: Record<GamificationIntensity, string> = {
  off: "Desativada",
  subtle: "Sutil",
  balanced: "Equilibrada",
  gamer: "Gamer",
  operation: "Operação",
  boss_mode: "Boss Mode",
};

export const GAMIFICATION_DESCRIPTIONS: Record<GamificationIntensity, string> = {
  off: "Apenas o essencial, sem pontos ou ranking",
  subtle: "XP e streak discretos, sem chamadas de atenção",
  balanced: "XP, conquistas e desafios equilibrados",
  gamer: "Níveis, atributos, chefes e recompensas completos",
  operation: "Modo missão — foco em objetivos e operações",
  boss_mode: "Modo extremo — desafios de chefe e pressão máxima",
};

// ── Boss Templates ────────────────────────────────────────────────────────────
export function createWeeklyBoss(weekNumber: number): BossChallenge {
  const bosses = [
    { name: "A Procrastinação", lore: "O inimigo que adia seu crescimento.", icon: "⏳" },
    { name: "O Cansaço Crônico", lore: "Drena sua energia semana após semana.", icon: "😴" },
    { name: "A Distração Digital", lore: "Rouba seu foco com uma notificação de cada vez.", icon: "📱" },
    { name: "O Perfeccionismo", lore: "Impede o início por medo do imperfeito.", icon: "🎯" },
    { name: "A Sobrecarga", lore: "Colocou mais tarefas do que o dia pode carregar.", icon: "⚡" },
  ];
  const template = bosses[weekNumber % bosses.length]!;
  const hp = 500 + weekNumber * 50;
  return {
    id: `boss-week-${weekNumber}`,
    name: template.name,
    lore: template.lore,
    icon: template.icon,
    hp,
    currentHp: hp,
    maxHp: hp,
    xpReward: 200 + weekNumber * 20,
    requirements: [
      { type: "tasks_completed", target: 20, current: 0, description: "Conclua 20 tarefas" },
      { type: "focus_minutes", target: 120, current: 0, description: "Acumule 2h de foco" },
      { type: "streak_days", target: 5, current: 0, description: "Mantenha 5 dias de sequência" },
    ],
    status: "active",
    startedAt: new Date().toISOString(),
    weekNumber,
  };
}

// ── App Data Default ──────────────────────────────────────────────────────────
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
    attributes: DEFAULT_ATTRIBUTES,
    challenges: [],
    cosmeticRewards: [],
    mascotEvolution: "default",
    weeklyReviews: [],
    bossChallenges: [],
    level: 1,
    currentLevelXp: 0,
    nextLevelXp: XP_PER_LEVEL(1),
  },
  corruptionWarnings: [],
  brainStore: { chats: [], memory: [] },
  professor: {
    hasInteracted: false,
    wantsRoadmap: false,
    conversations: [],
    preferVariety: false,
  },
  operations: [],
  habits: [],
  featureFlags: DEFAULT_FEATURE_FLAGS,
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
  gamificationIntensity: "balanced",
  wantsChallenges: true,
  wantsBossMode: true,
  wantsRoadmap: false,
  learningStyle: "pratico",
  weeklyReviewDay: 0,
  weeklyReviewTime: "19:00",
});
