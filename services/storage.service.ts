import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  DEFAULT_APP_DATA,
  DEFAULT_COMMAND_CENTER,
  DEFAULT_PREFERENCES,
  DEFAULT_WIDGET_PREF,
  STORAGE_KEY,
  STORAGE_VERSION,
  TEMP_STORAGE_KEYS,
} from "@/constants/defaults";
import { dailyPlanSchema, storedTaskSchema } from "@/schemas/daily-plan.schema";
import { onboardingDraftSchema, profileSchema } from "@/schemas/profile.schema";
import { historySchema, preferencesSchema, progressSchema } from "@/schemas/storage.schema";
import type { AppData, AttributeLevel, AttributeType } from "@/types";
import { createId } from "@/utils/ids";

export interface NexusRepository {
  load(): Promise<AppData>;
  save(data: AppData): Promise<void>;
  clearTemporary(): Promise<void>;
  clearAll(): Promise<void>;
  exportJson(data: AppData): string;
  importJson(json: string): AppData;
}

function cloneDefaults(): AppData {
  return { ...(JSON.parse(JSON.stringify(DEFAULT_APP_DATA)) as AppData), installationId: createId("install") };
}

const DEFAULT_ATTRIBUTES: AttributeLevel[] = (
  ["foco", "execucao", "consistencia", "disciplina"] as AttributeType[]
).map((type) => ({ type, value: 0, totalPoints: 0 }));

/**
 * Safe migration from any older version to current STORAGE_VERSION.
 * Preserves ALL existing data — adds new fields with safe defaults.
 */
function migrate(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  const version = typeof data.storageVersion === "number" ? data.storageVersion : 1;
  if (version === STORAGE_VERSION) return data;

  // v1 → v2: add deep progression + widget studio + command center fields
  const progress = data.progress && typeof data.progress === "object"
    ? data.progress as Record<string, unknown>
    : {};

  const migratedProgress = {
    ...progress,
    attributes: Array.isArray(progress.attributes) ? progress.attributes : DEFAULT_ATTRIBUTES,
    challenges: Array.isArray(progress.challenges) ? progress.challenges : [],
    cosmeticRewards: Array.isArray(progress.cosmeticRewards) ? progress.cosmeticRewards : [],
    mascotEvolution: typeof progress.mascotEvolution === "string" ? progress.mascotEvolution : "default",
    weeklyReviews: Array.isArray(progress.weeklyReviews) ? progress.weeklyReviews : [],
  };

  // Migrate widget preferences (add new fields if missing)
  const prefs = data.preferences && typeof data.preferences === "object"
    ? data.preferences as Record<string, unknown>
    : {};
  const widget = prefs.widget && typeof prefs.widget === "object"
    ? prefs.widget as Record<string, unknown>
    : {};

  const migratedWidget = {
    background: widget.background ?? "solid",
    style: widget.style ?? widget.background ?? "solid",
    size: widget.size ?? "4x2",
    showMascot: widget.showMascot ?? true,
    showMission: widget.showMission ?? true,
    taskCount: widget.taskCount ?? 3,
    showStreak: widget.showStreak ?? true,
    progressStyle: widget.progressStyle ?? "bar",
    progressShape: widget.progressShape ?? widget.progressStyle ?? "bar",
    privacyMode: widget.privacyMode ?? false,
    textSize: widget.textSize ?? "medium",
  };

  return {
    ...data,
    storageVersion: STORAGE_VERSION,
    progress: migratedProgress,
    preferences: {
      ...prefs,
      widget: migratedWidget,
    },
    // Add new top-level fields if not present
    commandCenter: data.commandCenter ?? undefined,
    focusRecovery: data.focusRecovery ?? undefined,
    brain: data.brain ?? undefined,
  };
}

function recoverAppData(raw: unknown): AppData {
  const defaults = cloneDefaults();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...defaults, corruptionWarnings: ["Os dados locais estavam ilegíveis e foram recuperados com segurança."] };
  }
  const source = migrate(raw) as Record<string, unknown>;
  const warnings: string[] = [];
  const section = <T>(name: string, parser: { safeParse: (value: unknown) => { success: boolean; data?: T } }, fallback: T): T => {
    const result = parser.safeParse(source[name]);
    if (result.success && result.data !== undefined) return result.data;
    warnings.push(`A seção "${name}" estava corrompida e foi restaurada.`);
    return fallback;
  };

  const profileResult = source.profile === undefined ? undefined : profileSchema.safeParse(source.profile);
  const activePlanResult = source.activePlan === undefined ? undefined : dailyPlanSchema.safeParse(source.activePlan);
  const draftResult = onboardingDraftSchema.safeParse(source.onboardingDraft ?? {});
  const lastGeneratedDate = typeof source.lastGeneratedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(source.lastGeneratedDate)
    ? source.lastGeneratedDate
    : undefined;
  const lastAiAttemptDate = typeof source.lastAiAttemptDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(source.lastAiAttemptDate)
    ? source.lastAiAttemptDate
    : undefined;

  if (profileResult && !profileResult.success) warnings.push("O perfil estava corrompido e foi preservado apenas onde era seguro.");
  if (activePlanResult && !activePlanResult.success) warnings.push("O plano ativo estava corrompido e foi recriado.");
  if (!draftResult.success) warnings.push("O rascunho do onboarding estava corrompido e foi limpo.");

  // Recover preferences with v2 widget defaults
  const recoveredPrefs = section(
    "preferences",
    { safeParse: (value) => preferencesSchema.safeParse(value) },
    { ...DEFAULT_PREFERENCES },
  );

  // Ensure widget has all v2 fields
  const widget = {
    ...DEFAULT_WIDGET_PREF,
    ...recoveredPrefs.widget,
  };

  const recovered: AppData = {
    storageVersion: STORAGE_VERSION,
    installationId:
      typeof source.installationId === "string" && source.installationId.length >= 8
        ? source.installationId.slice(0, 120)
        : createId("install"),
    ...(profileResult?.success ? { profile: profileResult.data } : {}),
    onboardingCompleted: Boolean(source.onboardingCompleted && profileResult?.success),
    onboardingDraft: draftResult.success ? draftResult.data : {},
    ...(activePlanResult?.success ? { activePlan: activePlanResult.data } : {}),
    history: section("history", { safeParse: (value) => historySchema.array().max(3660).safeParse(value) }, defaults.history),
    recurringTasks: section(
      "recurringTasks",
      { safeParse: (value) => storedTaskSchema.array().max(100).safeParse(value) },
      defaults.recurringTasks,
    ),
    preferences: { ...recoveredPrefs, widget },
    progress: section("progress", { safeParse: (value) => progressSchema.safeParse(value) }, {
      ...defaults.progress,
      attributes: DEFAULT_ATTRIBUTES,
    }),
    ...(lastGeneratedDate ? { lastGeneratedDate } : {}),
    ...(lastAiAttemptDate ? { lastAiAttemptDate } : {}),
    corruptionWarnings: [
      ...(Array.isArray(source.corruptionWarnings)
        ? source.corruptionWarnings.filter((item): item is string => typeof item === "string").slice(-10)
        : []),
      ...warnings,
    ].slice(-20),
    // v2 optional fields — recovered safely
    brain: source.brain && typeof source.brain === "object" ? (source.brain as AppData["brain"]) : undefined,
    commandCenter: source.commandCenter && typeof source.commandCenter === "object"
      ? (source.commandCenter as AppData["commandCenter"])
      : undefined,
    focusRecovery: source.focusRecovery && typeof source.focusRecovery === "object"
      ? (source.focusRecovery as AppData["focusRecovery"])
      : undefined,
  };

  // Ensure progress.attributes always has all 4 types
  if (!recovered.progress.attributes || recovered.progress.attributes.length < 4) {
    const existing = new Map((recovered.progress.attributes ?? []).map((a) => [a.type, a]));
    recovered.progress.attributes = (["foco", "execucao", "consistencia", "disciplina"] as AttributeType[]).map(
      (type) => existing.get(type) ?? { type, value: 0, totalPoints: 0 },
    );
  }

  return recovered;
}

class AsyncStorageRepository implements NexusRepository {
  private saveQueue: Promise<void> = Promise.resolve();

  async load(): Promise<AppData> {
    try {
      const json = await AsyncStorage.getItem(STORAGE_KEY);
      if (!json) return cloneDefaults();
      return recoverAppData(JSON.parse(json) as unknown);
    } catch {
      return {
        ...cloneDefaults(),
        corruptionWarnings: ["Não foi possível ler os dados locais. Uma base segura foi carregada."],
      };
    }
  }

  async save(data: AppData): Promise<void> {
    const json = JSON.stringify({ ...data, storageVersion: STORAGE_VERSION });
    this.saveQueue = this.saveQueue.catch(() => undefined).then(() => AsyncStorage.setItem(STORAGE_KEY, json));
    return this.saveQueue;
  }

  async clearTemporary(): Promise<void> {
    await AsyncStorage.multiRemove(TEMP_STORAGE_KEYS);
  }

  async clearAll(): Promise<void> {
    await AsyncStorage.removeItem(STORAGE_KEY);
    await this.clearTemporary();
  }

  exportJson(data: AppData): string {
    return JSON.stringify({
      app: "Nexus AI",
      version: "2.0",
      exportedAt: new Date().toISOString(),
      data: { ...data, storageVersion: STORAGE_VERSION },
    }, null, 2);
  }

  importJson(json: string): AppData {
    if (json.length > 5_000_000) throw new Error("O backup ultrapassa o limite de 5 MB.");
    const parsed = JSON.parse(json) as unknown;
    const payload = parsed && typeof parsed === "object" && "data" in parsed ? (parsed as { data: unknown }).data : parsed;
    const recovered = recoverAppData(payload);
    if (!recovered.profile && recovered.onboardingCompleted) throw new Error("O backup não contém um perfil válido.");
    return recovered;
  }
}

export const nexusRepository: NexusRepository = new AsyncStorageRepository();
export { recoverAppData };
