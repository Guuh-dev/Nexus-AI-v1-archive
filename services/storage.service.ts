import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CHECKPOINTS_KEY,
  DEFAULT_APP_DATA,
  DEFAULT_COMMAND_CENTER,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_PREFERENCES,
  DEFAULT_WIDGET_INSTANCE,
  MIGRATION_BACKUP_KEY,
  STORAGE_KEY,
  STORAGE_VERSION,
  TEMP_STORAGE_KEYS,
} from "@/constants/defaults";
import { appDataSchema, preferencesSchema, progressSchema } from "@/schemas/storage.schema";
import type { AppData, Preferences, Profile, ProgressState } from "@/types";
import { createId } from "@/utils/ids";

export type NexusCheckpoint = { id: string; label: string; createdAt: string; data: AppData };

export interface NexusRepository {
  load(): Promise<AppData>;
  save(data: AppData): Promise<void>;
  clearTemporary(): Promise<void>;
  clearAll(): Promise<void>;
  exportJson(data: AppData): string;
  importJson(json: string): AppData;
  createCheckpoint(label: string, data: AppData): Promise<NexusCheckpoint>;
  listCheckpoints(): Promise<NexusCheckpoint[]>;
  restoreCheckpoint(id: string): Promise<AppData>;
  rollbackMigration(): Promise<AppData | null>;
}

function deepClone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
function cloneDefaults(): AppData { return { ...deepClone(DEFAULT_APP_DATA), installationId: createId("install") }; }

function migrateProfile(profile: unknown): Profile | undefined {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return undefined;
  const source = profile as Partial<Profile>;
  return {
    ...source,
    learningStyle: source.learningStyle ?? "mista",
    preferredSessionMinutes: source.preferredSessionMinutes ?? 50,
    procrastinationTriggers: source.procrastinationTriggers ?? [],
    strongestMotivators: source.strongestMotivators ?? [],
    availableResources: source.availableResources ?? [],
    accessibilityNeeds: source.accessibilityNeeds ?? [],
    gamificationIntensity: source.gamificationIntensity ?? "equilibrada",
    challengesEnabled: source.challengesEnabled ?? true,
    bossesEnabled: source.bossesEnabled ?? false,
    weeklyReviewDay: source.weeklyReviewDay ?? 0,
    weeklyReviewTime: source.weeklyReviewTime ?? "19:00",
    professorMode: source.professorMode ?? "nao_agora",
  } as Profile;
}

export function migrateAppData(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const source = raw as Record<string, unknown>;
  const version = typeof source.storageVersion === "number" ? source.storageVersion : 1;
  if (version >= STORAGE_VERSION) return source;

  const oldPreferences = source.preferences && typeof source.preferences === "object" ? source.preferences as Record<string, unknown> : {};
  const oldWidget = oldPreferences.widget && typeof oldPreferences.widget === "object" ? oldPreferences.widget as Record<string, unknown> : {};
  const oldProgress = source.progress && typeof source.progress === "object" ? source.progress as Record<string, unknown> : {};
  const now = new Date().toISOString();

  return {
    ...source,
    storageVersion: STORAGE_VERSION,
    profile: migrateProfile(source.profile),
    preferences: {
      ...deepClone(DEFAULT_PREFERENCES),
      ...oldPreferences,
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...(oldPreferences.featureFlags as object | undefined) },
      commandCenter: { ...deepClone(DEFAULT_COMMAND_CENTER), ...(oldPreferences.commandCenter as object | undefined) },
      ambientSoundsEnabled: Boolean(oldPreferences.ambientSoundsEnabled ?? false),
      widget: {
        ...deepClone(DEFAULT_PREFERENCES.widget),
        ...oldWidget,
        instances: Array.isArray(oldWidget.instances) && oldWidget.instances.length > 0
          ? oldWidget.instances
          : [{ ...deepClone(DEFAULT_WIDGET_INSTANCE), updatedAt: now }],
      },
    },
    progress: {
      ...deepClone(DEFAULT_APP_DATA.progress),
      ...oldProgress,
      attributes: { ...DEFAULT_APP_DATA.progress.attributes, ...(oldProgress.attributes as object | undefined) },
      challenges: Array.isArray(oldProgress.challenges) ? oldProgress.challenges : [],
      cosmetics: Array.isArray(oldProgress.cosmetics) ? oldProgress.cosmetics : [],
      mascotLevel: typeof oldProgress.mascotLevel === "number" ? oldProgress.mascotLevel : 1,
    },
    brainConversations: Array.isArray(source.brainConversations) ? source.brainConversations : [],
    brainMemories: Array.isArray(source.brainMemories) ? source.brainMemories : [],
    quickCaptureDrafts: Array.isArray(source.quickCaptureDrafts) ? source.quickCaptureDrafts : [],
    weeklyReviews: Array.isArray(source.weeklyReviews) ? source.weeklyReviews : [],
    habits: Array.isArray(source.habits) ? source.habits : [],
    operations: Array.isArray(source.operations) ? source.operations : [],
    professor: source.professor ?? deepClone(DEFAULT_APP_DATA.professor),
    mascot: source.mascot ?? deepClone(DEFAULT_APP_DATA.mascot),
    processedActionIds: Array.isArray(source.processedActionIds) ? source.processedActionIds : [],
    lastMigrationBackupAt: now,
  };
}

function recoverAppData(raw: unknown): AppData {
  const defaults = cloneDefaults();
  const migrated = migrateAppData(raw);
  const parsed = appDataSchema.safeParse(migrated);
  if (parsed.success) return parsed.data;

  const source = migrated && typeof migrated === "object" && !Array.isArray(migrated) ? migrated as Partial<AppData> : {};
  const merged: AppData = {
    ...defaults,
    ...source,
    installationId: typeof source.installationId === "string" && source.installationId.length >= 8 ? source.installationId.slice(0, 160) : defaults.installationId,
    profile: migrateProfile(source.profile),
    onboardingCompleted: Boolean(source.onboardingCompleted && migrateProfile(source.profile)),
    onboardingDraft: source.onboardingDraft ?? {},
    history: Array.isArray(source.history) ? source.history : [],
    recurringTasks: Array.isArray(source.recurringTasks) ? source.recurringTasks : [],
    preferences: (() => {
      const candidate = {
        ...deepClone(DEFAULT_PREFERENCES),
        ...(source.preferences ?? {}),
        widget: {
          ...deepClone(DEFAULT_PREFERENCES.widget),
          ...(source.preferences?.widget ?? {}),
        },
        featureFlags: {
          ...deepClone(DEFAULT_FEATURE_FLAGS),
          ...(source.preferences?.featureFlags ?? {}),
        },
        commandCenter: {
          ...deepClone(DEFAULT_COMMAND_CENTER),
          ...(source.preferences?.commandCenter ?? {}),
        },
      };
      const parsedPreferences = preferencesSchema.safeParse(candidate);
      return parsedPreferences.success
        ? parsedPreferences.data as Preferences
        : deepClone(DEFAULT_PREFERENCES);
    })(),
    progress: (() => {
      const candidate = {
        ...deepClone(DEFAULT_APP_DATA.progress),
        ...(source.progress ?? {}),
        attributes: {
          ...deepClone(DEFAULT_APP_DATA.progress.attributes),
          ...(source.progress?.attributes ?? {}),
        },
      };
      const parsedProgress = progressSchema.safeParse(candidate);
      return parsedProgress.success
        ? parsedProgress.data as ProgressState
        : deepClone(DEFAULT_APP_DATA.progress);
    })(),
    brainConversations: Array.isArray(source.brainConversations) ? source.brainConversations : [],
    brainMemories: Array.isArray(source.brainMemories) ? source.brainMemories : [],
    quickCaptureDrafts: Array.isArray(source.quickCaptureDrafts) ? source.quickCaptureDrafts : [],
    weeklyReviews: Array.isArray(source.weeklyReviews) ? source.weeklyReviews : [],
    habits: Array.isArray(source.habits) ? source.habits : [],
    operations: Array.isArray(source.operations) ? source.operations : [],
    professor: source.professor ?? deepClone(DEFAULT_APP_DATA.professor),
    mascot: source.mascot ?? deepClone(DEFAULT_APP_DATA.mascot),
    processedActionIds: Array.isArray(source.processedActionIds) ? source.processedActionIds.slice(-5000) : [],
    corruptionWarnings: [
      ...(Array.isArray(source.corruptionWarnings) ? source.corruptionWarnings.filter((x): x is string => typeof x === "string") : []),
      "Algumas seções da atualização foram recuperadas com valores seguros. Seus dados principais foram preservados.",
    ].slice(-50),
    storageVersion: STORAGE_VERSION,
  };
  const retry = appDataSchema.safeParse(merged);
  return retry.success ? retry.data as AppData : defaults;
}

class AsyncStorageRepository implements NexusRepository {
  private saveQueue: Promise<void> = Promise.resolve();

  async load(): Promise<AppData> {
    try {
      const json = await AsyncStorage.getItem(STORAGE_KEY);
      if (!json) return cloneDefaults();
      const raw = JSON.parse(json) as unknown;
      const version = raw && typeof raw === "object" && "storageVersion" in raw ? Number((raw as { storageVersion?: unknown }).storageVersion ?? 1) : 1;
      if (version < STORAGE_VERSION && !(await AsyncStorage.getItem(MIGRATION_BACKUP_KEY))) {
        await AsyncStorage.setItem(MIGRATION_BACKUP_KEY, json);
      }
      const recovered = recoverAppData(raw);
      if (version < STORAGE_VERSION) await this.save(recovered);
      return recovered;
    } catch {
      return { ...cloneDefaults(), corruptionWarnings: ["Não foi possível ler os dados locais. Uma base segura foi carregada."] };
    }
  }

  async save(data: AppData): Promise<void> {
    const validated = recoverAppData({ ...data, storageVersion: STORAGE_VERSION });
    const json = JSON.stringify(validated);
    this.saveQueue = this.saveQueue.catch(() => undefined).then(() => AsyncStorage.setItem(STORAGE_KEY, json));
    return this.saveQueue;
  }

  async clearTemporary(): Promise<void> { await AsyncStorage.multiRemove(TEMP_STORAGE_KEYS); }
  async clearAll(): Promise<void> { await AsyncStorage.multiRemove([STORAGE_KEY, MIGRATION_BACKUP_KEY, CHECKPOINTS_KEY, ...TEMP_STORAGE_KEYS]); }

  exportJson(data: AppData): string {
    return JSON.stringify({ app: "Nexus AI", formatVersion: 2, exportedAt: new Date().toISOString(), data: recoverAppData(data) }, null, 2);
  }

  importJson(json: string): AppData {
    if (json.length > 10_000_000) throw new Error("O backup ultrapassa o limite de 10 MB.");
    const parsed = JSON.parse(json) as unknown;
    const payload = parsed && typeof parsed === "object" && "data" in parsed ? (parsed as { data: unknown }).data : parsed;
    return recoverAppData(payload);
  }

  async createCheckpoint(label: string, data: AppData): Promise<NexusCheckpoint> {
    const checkpoints = await this.listCheckpoints();
    const checkpoint = { id: createId("checkpoint"), label: label.slice(0, 100), createdAt: new Date().toISOString(), data: recoverAppData(data) };
    await AsyncStorage.setItem(CHECKPOINTS_KEY, JSON.stringify([...checkpoints, checkpoint].slice(-5)));
    return checkpoint;
  }

  async listCheckpoints(): Promise<NexusCheckpoint[]> {
    try { const raw = await AsyncStorage.getItem(CHECKPOINTS_KEY); return raw ? (JSON.parse(raw) as NexusCheckpoint[]) : []; } catch { return []; }
  }

  async restoreCheckpoint(id: string): Promise<AppData> {
    const checkpoint = (await this.listCheckpoints()).find((item) => item.id === id);
    if (!checkpoint) throw new Error("Checkpoint não encontrado.");
    const restored = recoverAppData(checkpoint.data); await this.save(restored); return restored;
  }

  async rollbackMigration(): Promise<AppData | null> {
    const raw = await AsyncStorage.getItem(MIGRATION_BACKUP_KEY);
    if (!raw) return null;
    const restored = recoverAppData(JSON.parse(raw)); await this.save(restored); return restored;
  }
}

export const nexusRepository: NexusRepository = new AsyncStorageRepository();
export { recoverAppData };
