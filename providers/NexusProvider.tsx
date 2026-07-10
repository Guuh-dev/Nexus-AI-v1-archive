import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import * as Haptics from "expo-haptics";
import { DEFAULT_APP_DATA } from "@/constants/defaults";
import { archivePlan, carryOverTasks, rolloverIfNeeded } from "@/features/planning/rollover";
import { addTask, deleteTask, postponeTask, toggleMainMission, toggleTaskCompletion, updateTask } from "@/features/tasks/task.logic";
import { profileSchema } from "@/schemas/profile.schema";
import { generateLocalPlan, generatePlan } from "@/services/planning.service";
import { nexusRepository } from "@/services/storage.service";
import { updateAndroidWidget } from "@/services/widget.service";
import { getColors, type NexusColors } from "@/theme/theme";
import type {
  AppData,
  Category,
  FocusSession,
  OnboardingDraft,
  Preferences,
  Priority,
  Profile,
  Task,
} from "@/types";
import { localDateKey } from "@/utils/dates";
import { createId } from "@/utils/ids";
import { normalizeHexColor } from "@/utils/text";

const LOADING_STAGES = [
  "Entendendo sua missão...",
  "Organizando suas prioridades...",
  "Montando um plano realista...",
  "Preparando seu painel...",
] as const;

type TaskInput = {
  title: string;
  description?: string;
  category: Category;
  priority: Priority;
  estimatedMinutes: number;
  recurring: boolean;
};

type NexusContextValue = {
  data: AppData;
  colors: NexusColors;
  ready: boolean;
  planGenerating: boolean;
  loadingStage: string;
  toast: string | null;
  updateOnboardingDraft: (patch: OnboardingDraft) => void;
  completeOnboarding: (profile: Profile) => Promise<void>;
  cancelPlanGeneration: () => void;
  replanDay: () => Promise<void>;
  toggleTask: (taskId: string) => void;
  toggleMission: () => void;
  addTask: (input: TaskInput) => void;
  updateTask: (taskId: string, patch: Partial<TaskInput>) => void;
  deleteTask: (taskId: string) => void;
  postponeTask: (taskId: string) => void;
  updateProfile: (patch: Partial<Profile>) => boolean;
  updatePreferences: (patch: Omit<Partial<Preferences>, "widget"> & { widget?: Partial<Preferences["widget"]> }) => void;
  finishFocusSession: (session: FocusSession, markTaskComplete: boolean) => void;
  resetToday: () => void;
  resetAll: () => Promise<void>;
  clearTemporary: () => Promise<void>;
  importBackup: (json: string) => Promise<void>;
  exportBackup: () => string;
  dismissToast: () => void;
  dismissWarnings: () => void;
};

const NexusContext = createContext<NexusContextValue | null>(null);

function cloneDefaultData(): AppData {
  return { ...(JSON.parse(JSON.stringify(DEFAULT_APP_DATA)) as AppData), installationId: createId("install") };
}

function unlockAchievements(data: AppData): AppData {
  const existing = new Set(data.progress.achievements.map((item) => item.id));
  const completedTasks =
    data.history.reduce((total, day) => total + day.completedTasks, 0) +
    (data.activePlan?.tasks.filter((task) => task.completed).length ?? 0);
  const focusMinutes = Math.floor(data.progress.focusSessions.reduce((sum, session) => sum + session.elapsedSeconds, 0) / 60);
  const candidates = [
    completedTasks >= 1 ? { id: "first-task", title: "Primeiro movimento", description: "Concluiu a primeira tarefa.", icon: "◆" } : null,
    completedTasks >= 10 ? { id: "ten-tasks", title: "Executor em formação", description: "Concluiu 10 tarefas.", icon: "⚡" } : null,
    focusMinutes >= 25 ? { id: "focus-25", title: "Foco travado", description: "Completou 25 minutos de foco.", icon: "◉" } : null,
    data.progress.currentStreak >= 3 ? { id: "streak-3", title: "Sequência iniciada", description: "Manteve três dias produtivos.", icon: "♨" } : null,
  ].filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate));
  const additions = candidates
    .filter((candidate) => !existing.has(candidate.id))
    .map((candidate) => ({ ...candidate, unlockedAt: new Date().toISOString() }));
  if (additions.length === 0) return data;
  return { ...data, progress: { ...data.progress, achievements: [...data.progress.achievements, ...additions] } };
}

export function NexusProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<AppData>(cloneDefaultData);
  const dataRef = useRef(data);
  const [ready, setReady] = useState(false);
  const [planGenerating, setPlanGenerating] = useState(false);
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const generationController = useRef<AbortController | null>(null);
  const generationPromise = useRef<Promise<void> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const persist = useCallback((next: AppData) => {
    void nexusRepository
      .save(next)
      .then(() => updateAndroidWidget(next))
      .catch(() => showToast("Não foi possível salvar agora. Tentaremos novamente na próxima alteração."));
  }, [showToast]);

  const commit = useCallback((update: (current: AppData) => AppData, message?: string) => {
    const next = unlockAchievements(update(dataRef.current));
    dataRef.current = next;
    setData(next);
    persist(next);
    if (message) showToast(message);
  }, [persist, showToast]);

  useEffect(() => {
    let mounted = true;
    void nexusRepository.load().then((loaded) => {
      if (!mounted) return;
      const rollover = rolloverIfNeeded(loaded);
      dataRef.current = rollover.data;
      setData(rollover.data);
      setReady(true);
      if (rollover.rolledOver) {
        persist(rollover.data);
        showToast("Novo dia detectado. Sua missão foi preparada sem duplicar tarefas.");
      }
    });
    return () => {
      mounted = false;
      generationController.current?.abort();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [persist, showToast]);

  useEffect(() => {
    if (!planGenerating) return;
    setLoadingStageIndex(0);
    const interval = setInterval(() => setLoadingStageIndex((current) => Math.min(3, current + 1)), 2300);
    return () => clearInterval(interval);
  }, [planGenerating]);

  const runGeneration = useCallback((profile: Profile, mode: "onboarding" | "replan" | "rollover"): Promise<void> => {
    if (generationPromise.current) return generationPromise.current;
    const controller = new AbortController();
    generationController.current = controller;
    setPlanGenerating(true);

    const promise = (async () => {
      const date = localDateKey(new Date(), profile.timezone);
      const requestId = createId(mode);
      const currentData = dataRef.current;
      const rolloverSnapshot = mode === "rollover"
        ? JSON.stringify({ plan: currentData.activePlan ?? null, profile: currentData.profile ?? null })
        : null;
      const base: AppData = {
        ...currentData,
        profile,
        onboardingDraft: profile,
        onboardingCompleted: mode === "onboarding" ? false : currentData.onboardingCompleted,
        lastAiAttemptDate: date,
      };
      persist(base);
      const response = await generatePlan(
        {
          profile,
          date,
          requestId,
          clientId: currentData.installationId,
          carryOver: mode === "replan" || mode === "rollover" ? carryOverTasks(currentData) : [],
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const latest = dataRef.current;
      if (mode === "rollover" && rolloverSnapshot !== JSON.stringify({ plan: latest.activePlan ?? null, profile: latest.profile ?? null })) {
        const preserved = { ...latest, lastAiAttemptDate: date };
        dataRef.current = preserved;
        setData(preserved);
        persist(preserved);
        showToast("Mantivemos seu plano local porque você já começou a editar ou executar o dia.");
        return;
      }
      const history =
        mode === "replan" && latest.activePlan
          ? [...latest.history, archivePlan(latest, latest.activePlan)].slice(-3660)
          : latest.history;
      const next: AppData = {
          ...latest,
          profile,
          onboardingDraft: {},
          onboardingCompleted: true,
          activePlan: response.plan,
          history,
          lastGeneratedDate: date,
          lastAiAttemptDate: date,
      };
      dataRef.current = next;
      setData(next);
      persist(next);
      if (response.warning) showToast(response.warning);
    })()
      .catch(() => {
        if (controller.signal.aborted) return;
        const date = localDateKey(new Date(), profile.timezone);
        commit(
          (current) => ({
            ...current,
            profile,
            onboardingCompleted: true,
            onboardingDraft: {},
            activePlan: generateLocalPlan({ profile, date, requestId: createId("safe"), clientId: current.installationId }, "O Nexus ativou o modo local de segurança."),
            lastGeneratedDate: date,
            lastAiAttemptDate: date,
          }),
          "O Nexus ativou o modo local de segurança.",
        );
      })
      .finally(() => {
        generationPromise.current = null;
        generationController.current = null;
        setPlanGenerating(false);
      });
    generationPromise.current = promise;
    return promise;
  }, [commit, persist, showToast]);

  useEffect(() => {
    if (!ready || planGenerating) return;
    const current = dataRef.current;
    if (!current.profile || !current.onboardingCompleted || !current.activePlan) return;
    const today = localDateKey(new Date(), current.profile.timezone);
    const isFreshLocalRollover =
      current.activePlan.date === today &&
      current.activePlan.source === "offline" &&
      current.activePlan.requestId.startsWith("rollover-") &&
      current.lastAiAttemptDate !== today;
    if (!isFreshLocalRollover || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    void runGeneration(current.profile, "rollover");
  }, [planGenerating, ready, runGeneration]);

  const completeOnboarding = useCallback(async (profile: Profile) => {
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) throw new Error("Perfil incompleto");
    await runGeneration(parsed.data, "onboarding");
  }, [runGeneration]);

  const cancelPlanGeneration = useCallback(() => {
    generationController.current?.abort();
  }, []);

  const replanDay = useCallback(async () => {
    if (!data.profile) return;
    await runGeneration(data.profile, "replan");
  }, [data.profile, runGeneration]);

  const updateOnboardingDraft = useCallback((patch: OnboardingDraft) => {
    commit((current) => ({ ...current, onboardingDraft: { ...current.onboardingDraft, ...patch } }));
  }, [commit]);

  const handleTaskToggle = useCallback((taskId: string) => {
    const completed = !dataRef.current.activePlan?.tasks.find((task) => task.id === taskId)?.completed;
    commit((current) => toggleTaskCompletion(current, taskId), completed ? "Tarefa concluída. XP garantido." : "Tarefa reaberta e XP ajustado.");
    if (data.preferences.haptics) {
      void Haptics.impactAsync(completed ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
  }, [commit, data.preferences.haptics]);

  const handleMissionToggle = useCallback(() => {
    const completed = !dataRef.current.activePlan?.mainMission.completed;
    commit(toggleMainMission, completed ? "Missão principal concluída. +75 XP." : "Missão principal reaberta.");
    if (data.preferences.haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [commit, data.preferences.haptics]);

  const updateProfile = useCallback((patch: Partial<Profile>): boolean => {
    const currentProfile = dataRef.current.profile;
    if (!currentProfile) return false;
    const candidate = { ...currentProfile, ...patch, updatedAt: new Date().toISOString() };
    const parsed = profileSchema.safeParse(candidate);
    if (!parsed.success) return false;
    commit((current) => ({ ...current, profile: parsed.data }), "Perfil atualizado.");
    return true;
  }, [commit]);

  const updatePreferences = useCallback((patch: Omit<Partial<Preferences>, "widget"> & { widget?: Partial<Preferences["widget"]> }) => {
    commit((current) => {
      const notificationTime = patch.notificationTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.notificationTime)
        ? patch.notificationTime
        : current.preferences.notificationTime;
      return {
        ...current,
        preferences: {
          ...current.preferences,
          ...patch,
          notificationTime,
          customAccent: patch.customAccent
            ? normalizeHexColor(patch.customAccent, current.preferences.customAccent)
            : current.preferences.customAccent,
          widget: { ...current.preferences.widget, ...(patch.widget ?? {}) },
        },
      };
    });
  }, [commit]);

  const finishFocusSession = useCallback((session: FocusSession, markTaskComplete: boolean) => {
    commit((current) => {
      let next: AppData = {
        ...current,
        progress: {
          ...current.progress,
          totalXp: current.progress.totalXp + session.xp,
          focusSessions: [...current.progress.focusSessions, session].slice(-10_000),
        },
      };
      const task = session.taskId ? next.activePlan?.tasks.find((item) => item.id === session.taskId) : undefined;
      if (markTaskComplete && task && !task.completed) next = toggleTaskCompletion(next, task.id);
      return next;
    }, `Sessão salva. +${session.xp} XP de foco.`);
  }, [commit]);

  const resetToday = useCallback(() => {
    if (!data.profile) return;
    const date = localDateKey(new Date(), data.profile.timezone);
    commit((current) => ({
      ...current,
      history: current.activePlan
        ? [...current.history, archivePlan(current, current.activePlan)].slice(-3660)
        : current.history,
      activePlan: generateLocalPlan({ profile: data.profile!, date, requestId: createId("reset"), clientId: current.installationId }, "Plano de hoje reiniciado localmente."),
      lastGeneratedDate: date,
    }), "Plano de hoje reiniciado.");
  }, [commit, data.profile]);

  const resetAll = useCallback(async () => {
    generationController.current?.abort();
    await nexusRepository.clearAll();
    const next = cloneDefaultData();
    dataRef.current = next;
    setData(next);
    setToast(null);
    await updateAndroidWidget(next);
  }, []);

  const clearTemporary = useCallback(async () => {
    await nexusRepository.clearTemporary();
    showToast("Somente os dados temporários foram limpos.");
  }, [showToast]);

  const importBackup = useCallback(async (json: string) => {
    const imported = nexusRepository.importJson(json);
    dataRef.current = imported;
    setData(imported);
    await nexusRepository.save(imported);
    await updateAndroidWidget(imported);
    showToast("Backup importado com sucesso.");
  }, [showToast]);

  const value = useMemo<NexusContextValue>(() => ({
    data,
    colors: getColors(data.preferences),
    ready,
    planGenerating,
    loadingStage: LOADING_STAGES[loadingStageIndex] ?? LOADING_STAGES[0],
    toast,
    updateOnboardingDraft,
    completeOnboarding,
    cancelPlanGeneration,
    replanDay,
    toggleTask: handleTaskToggle,
    toggleMission: handleMissionToggle,
    addTask: (input) => commit((current) => addTask(current, input), "Tarefa adicionada."),
    updateTask: (taskId, patch) => commit((current) => updateTask(current, taskId, patch), "Tarefa atualizada."),
    deleteTask: (taskId) => commit((current) => deleteTask(current, taskId), "Tarefa removida."),
    postponeTask: (taskId) => commit((current) => postponeTask(current, taskId), "Tarefa movida para o próximo planejamento."),
    updateProfile,
    updatePreferences,
    finishFocusSession,
    resetToday,
    resetAll,
    clearTemporary,
    importBackup,
    exportBackup: () => nexusRepository.exportJson(data),
    dismissToast: () => setToast(null),
    dismissWarnings: () => commit((current) => ({ ...current, corruptionWarnings: [] })),
  }), [
    cancelPlanGeneration,
    clearTemporary,
    commit,
    completeOnboarding,
    data,
    finishFocusSession,
    handleMissionToggle,
    handleTaskToggle,
    importBackup,
    loadingStageIndex,
    planGenerating,
    ready,
    replanDay,
    resetAll,
    resetToday,
    toast,
    updateOnboardingDraft,
    updatePreferences,
    updateProfile,
  ]);

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
}

export function useNexus(): NexusContextValue {
  const context = useContext(NexusContext);
  if (!context) throw new Error("useNexus deve ser usado dentro de NexusProvider");
  return context;
}
