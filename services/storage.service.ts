import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_APP_DATA, DEFAULT_PREFERENCES, STORAGE_KEY, STORAGE_VERSION, TEMP_STORAGE_KEYS } from "@/constants/defaults";
import { dailyPlanSchema, storedTaskSchema } from "@/schemas/daily-plan.schema";
import { onboardingDraftSchema, profileSchema } from "@/schemas/profile.schema";
import { historySchema, preferencesSchema, progressSchema } from "@/schemas/storage.schema";
import type { AppData } from "@/types";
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

function migrate(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  const version = typeof data.storageVersion === "number" ? data.storageVersion : 1;
  if (version === STORAGE_VERSION) return data;
  return { ...data, storageVersion: STORAGE_VERSION };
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
    warnings.push(`A seção “${name}” estava corrompida e foi restaurada.`);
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
    preferences: section(
      "preferences",
      { safeParse: (value) => preferencesSchema.safeParse(value) },
      { ...DEFAULT_PREFERENCES },
    ),
    progress: section("progress", { safeParse: (value) => progressSchema.safeParse(value) }, defaults.progress),
    ...(lastGeneratedDate ? { lastGeneratedDate } : {}),
    ...(lastAiAttemptDate ? { lastAiAttemptDate } : {}),
    corruptionWarnings: [
      ...(Array.isArray(source.corruptionWarnings)
        ? source.corruptionWarnings.filter((item): item is string => typeof item === "string").slice(-10)
        : []),
      ...warnings,
    ].slice(-20),
  };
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
