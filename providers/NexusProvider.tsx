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
import { DEFAULT_APP_DATA, PRIORITY_XP } from "@/constants/defaults";
import { archivePlan, carryOverTasks, rolloverIfNeeded } from "@/features/planning/rollover";
import {
  applyReplanProposal as applyReplanLogic,
  buildBrainContext,
  buildProfessorRoadmapLocal,
  buildReplanProposalLocal,
  calculateAttributes,
  captureDraftToTask,
  createWeeklyReviewLocal,
  inferMemoriesFromMessage,
  parseQuickCaptureLocal,
  summarizeConversationLocal,
} from "@/features/evolution/evolution.logic";
import { addTask, deleteTask, postponeTask, toggleMainMission, toggleTaskCompletion, updateTask } from "@/features/tasks/task.logic";
import { profileSchema } from "@/schemas/profile.schema";
import { buildAiRequest, requestNexusAi, streamBrainResponse } from "@/services/nexus-ai.service";
import { generateLocalPlan, generatePlan } from "@/services/planning.service";
import { nexusRepository } from "@/services/storage.service";
import { consumeAndroidWidgetActions, updateAndroidWidget } from "@/services/widget.service";
import { getColors, type NexusColors } from "@/theme/theme";
import type {
  AppData,
  BrainConversation,
  BrainMemory,
  Category,
  CommandCenterPreferences,
  FeatureKey,
  FocusMode,
  FocusSession,
  Habit,
  OnboardingDraft,
  Operation,
  Preferences,
  Priority,
  Profile,
  ProfessorMode,
  QuickCaptureDraft,
  ReplanProposal,
  Task,
  WeeklyReview,
  WidgetInstancePreferences,
} from "@/types";
import { localDateKey } from "@/utils/dates";
import { createId } from "@/utils/ids";
import { normalizeHexColor, sanitizeText } from "@/utils/text";

const LOADING_STAGES = [
  "Entendendo sua missão...",
  "Organizando suas prioridades...",
  "Protegendo seu histórico...",
  "Preparando seu Command Center...",
] as const;

type TaskInput = { title: string; description?: string; category: Category; priority: Priority; estimatedMinutes: number; recurring: boolean };
type PreferencesPatch = Omit<Partial<Preferences>, "widget" | "featureFlags" | "commandCenter"> & {
  widget?: Partial<Preferences["widget"]>;
  featureFlags?: Partial<Preferences["featureFlags"]>;
  commandCenter?: Partial<CommandCenterPreferences>;
};

type NexusContextValue = {
  data: AppData;
  colors: NexusColors;
  ready: boolean;
  planGenerating: boolean;
  brainGenerating: boolean;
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
  scheduleTask: (taskId: string, date: string) => void;
  updateProfile: (patch: Partial<Profile>) => boolean;
  updatePreferences: (patch: PreferencesPatch) => void;
  updateCommandCenter: (patch: Partial<CommandCenterPreferences>) => void;
  toggleFeature: (key: FeatureKey, enabled: boolean) => void;
  upsertWidgetInstance: (instance: WidgetInstancePreferences) => void;
  deleteWidgetInstance: (id: string) => void;
  selectMascot: (id: string) => void;
  finishFocusSession: (session: FocusSession, markTaskComplete: boolean) => void;
  startFocus: (input: { taskId?: string; taskTitle: string; category?: Category; mode: FocusMode; durationMinutes: number; intention: string; measurableGoal: string }) => void;
  pauseFocus: () => void;
  resumeFocus: () => void;
  cancelFocus: () => void;
  completeActiveFocus: (markTaskComplete: boolean, reflection?: string) => void;
  createConversation: (title?: string) => string;
  selectConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  archiveConversation: (id: string, archived?: boolean) => void;
  deleteConversation: (id: string) => void;
  sendBrainMessage: (content: string, conversationId?: string) => Promise<void>;
  regenerateLastBrainAnswer: (conversationId?: string) => Promise<void>;
  cancelBrain: () => void;
  upsertMemory: (memory: BrainMemory) => void;
  deleteMemory: (id: string) => void;
  proposeReplan: (options: { remainingMinutes: number; energy: "baixa" | "media" | "alta"; reason?: string }) => Promise<ReplanProposal | null>;
  confirmReplan: (decisions: Record<string, "postpone" | "remove" | "keep">) => void;
  cancelReplan: () => void;
  parseQuickCapture: (text: string) => Promise<QuickCaptureDraft>;
  saveQuickCapture: (draft: QuickCaptureDraft) => void;
  deleteQuickCaptureDraft: (id: string) => void;
  generateWeeklyReview: () => Promise<WeeklyReview>;
  configureProfessor: (mode: ProfessorMode, learningGoal?: string) => Promise<void>;
  completeProfessorStep: (stepId: string, masteryScore: number) => void;
  upsertHabit: (habit: Habit) => void;
  deleteHabit: (id: string) => void;
  toggleHabitToday: (id: string) => void;
  upsertOperation: (operation: Operation) => void;
  deleteOperation: (id: string) => void;
  resetToday: () => void;
  resetAll: () => Promise<void>;
  clearTemporary: () => Promise<void>;
  importBackup: (json: string) => Promise<void>;
  exportBackup: () => string;
  createCheckpoint: (label: string) => Promise<void>;
  rollbackMigration: () => Promise<boolean>;
  dismissToast: () => void;
  dismissWarnings: () => void;
};

const NexusContext = createContext<NexusContextValue | null>(null);
function cloneDefaultData(): AppData { return { ...(JSON.parse(JSON.stringify(DEFAULT_APP_DATA)) as AppData), installationId: createId("install") }; }

function unlockAchievements(data: AppData): AppData {
  const existing = new Set(data.progress.achievements.map((item) => item.id));
  const todayKey = new Date().toISOString().slice(0, 10);
  const completedToday = data.activePlan?.tasks.filter((task) => task.completed).length ?? 0;
  const challengeCandidates = data.profile?.challengesEnabled && data.profile.gamificationIntensity !== "desativada" ? [
    { id: `daily-${todayKey}`, type: "diario" as const, title: "Trinca de execução", description: "Conclua três tarefas reais hoje.", target: 3, progress: completedToday, xpReward: 30 },
    { id: `focus-${todayKey}`, type: "diario" as const, title: "Bloco protegido", description: "Acumule 25 minutos de foco hoje.", target: 25, progress: Math.floor(data.progress.focusSessions.filter((session) => session.completedAt.slice(0, 10) === todayKey).reduce((sum, session) => sum + (session.totalFocusSeconds ?? session.elapsedSeconds), 0) / 60), xpReward: 25 },
    ...(data.profile.bossesEnabled && data.operations.some((operation) => operation.status === "ativa") ? [{ id: `boss-${todayKey}`, type: "boss" as const, title: "Chefe da Operação", description: "Conclua uma fase da operação ativa.", target: 1, progress: data.operations.some((operation) => operation.status === "ativa" && operation.phases.some((phase) => phase.completed)) ? 1 : 0, xpReward: 75 }] : []),
  ] : [];
  const oldChallenges = new Map(data.progress.challenges.map((challenge) => [challenge.id, challenge]));
  let challengeXp = 0;
  const challenges = challengeCandidates.map((candidate) => {
    const previous = oldChallenges.get(candidate.id);
    const completedNow = candidate.progress >= candidate.target;
    const completedAt = previous?.completedAt ?? (completedNow ? new Date().toISOString() : undefined);
    const rewardToken = `challenge:${candidate.id}`;
    if (completedNow && !previous?.completedAt && !data.processedActionIds.includes(rewardToken)) challengeXp += candidate.xpReward;
    return { ...candidate, ...(completedAt ? { completedAt } : {}) };
  });
  const challengeTokens = challengeCandidates.filter((item) => item.progress >= item.target).map((item) => `challenge:${item.id}`);
  const completedTasks = data.history.reduce((total, day) => total + day.completedTasks, 0) + (data.activePlan?.tasks.filter((task) => task.completed).length ?? 0);
  const focusMinutes = Math.floor(data.progress.focusSessions.reduce((sum, session) => sum + (session.totalFocusSeconds ?? session.elapsedSeconds), 0) / 60);
  const candidates = [
    completedTasks >= 1 ? { id: "first-task", title: "Primeiro movimento", description: "Concluiu a primeira tarefa.", icon: "◆" } : null,
    completedTasks >= 10 ? { id: "ten-tasks", title: "Executor em formação", description: "Concluiu 10 tarefas.", icon: "⚡" } : null,
    focusMinutes >= 25 ? { id: "focus-25", title: "Foco travado", description: "Completou 25 minutos de foco.", icon: "◉" } : null,
    data.progress.currentStreak >= 3 ? { id: "streak-3", title: "Sequência iniciada", description: "Manteve três dias produtivos.", icon: "♨" } : null,
    data.professor.masteryScore >= 50 ? { id: "professor-50", title: "Aprendiz deliberado", description: "Atingiu 50% de domínio numa trilha.", icon: "✦" } : null,
  ].filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate));
  const additions = candidates.filter((candidate) => !existing.has(candidate.id)).map((candidate) => ({ ...candidate, unlockedAt: new Date().toISOString() }));
  const attributes = calculateAttributes(data);
  const mascotLevel = Math.max(1, Math.floor((data.progress.totalXp + challengeXp) / 500) + 1);
  const challengesChanged = JSON.stringify(challenges) !== JSON.stringify(data.progress.challenges);
  if (!additions.length && challengeXp === 0 && !challengesChanged && JSON.stringify(attributes) === JSON.stringify(data.progress.attributes) && mascotLevel === data.progress.mascotLevel) return data;
  return { ...data, processedActionIds: [...new Set([...data.processedActionIds, ...challengeTokens])].slice(-5000), progress: { ...data.progress, totalXp: data.progress.totalXp + challengeXp, attributes, mascotLevel, challenges, achievements: [...data.progress.achievements, ...additions] } };
}

function snapshotFocus(data: AppData, now = Date.now()): AppData {
  const active = data.activeFocus;
  if (!active || active.status !== "running") return data;
  const anchor = Date.parse(active.resumedAt ?? active.startedAt);
  if (!Number.isFinite(anchor)) return data;
  const elapsed = Math.max(0, Math.floor((now - anchor) / 1000));
  if (elapsed <= 0) return data;
  return {
    ...data,
    activeFocus: {
      ...active,
      remainingSeconds: Math.max(0, active.remainingSeconds - elapsed),
      totalFocusSeconds: active.totalFocusSeconds + Math.min(elapsed, active.remainingSeconds),
      resumedAt: new Date(now).toISOString(),
      status: active.remainingSeconds - elapsed <= 0 ? "paused" : "running",
      ...(active.remainingSeconds - elapsed <= 0 ? { pausedAt: new Date(now).toISOString() } : {}),
    },
  };
}

function localBrainReply(data: AppData, message: string): string {
  const pending = data.activePlan?.tasks.filter((task) => !task.completed) ?? [];
  if (/cansad|energia baixa|sem energia/i.test(message)) {
    const essential = pending.sort((a, b) => (a.priority === "alta" ? -1 : b.priority === "alta" ? 1 : a.estimatedMinutes - b.estimatedMinutes))[0];
    return essential
      ? `Entendi. Hoje eu reduziria o campo de batalha para uma missão: **${essential.title}** por ${Math.min(essential.estimatedMinutes, 35)} minutos. Posso montar uma prévia de replanejamento sem tocar no seu XP nem no histórico.`
      : "Seu plano já está limpo. Minha sugestão é fazer uma sessão curta de recuperação e registrar como você está, sem inventar tarefas só para preencher a tela.";
  }
  if (/reorgan|replanej|plano/i.test(message)) return "Posso preparar uma prévia comparando o plano atual com uma versão mais leve. Nada será alterado até você confirmar o destino de cada pendência.";
  if (/progresso|como estou|desempenho/i.test(message)) return `Você está com ${data.progress.totalXp} XP, streak de ${data.progress.currentStreak} dia(s) e atributos atuais de Foco ${data.progress.attributes.foco}, Execução ${data.progress.attributes.execucao}, Consistência ${data.progress.attributes.consistencia} e Disciplina ${data.progress.attributes.disciplina}.`;
  return `Estou usando sua missão, plano atual, progresso e memórias ativas. O próximo movimento mais seguro é escolher uma entrega concreta ligada a “${data.profile?.mainGoal ?? "sua missão"}” e proteger um bloco sem distrações. Posso transformar isso em tarefa, sessão de foco ou proposta de plano.`;
}

export function NexusProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<AppData>(cloneDefaultData);
  const dataRef = useRef(data);
  const [ready, setReady] = useState(false);
  const [planGenerating, setPlanGenerating] = useState(false);
  const [brainGenerating, setBrainGenerating] = useState(false);
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const generationController = useRef<AbortController | null>(null);
  const brainController = useRef<AbortController | null>(null);
  const generationPromise = useRef<Promise<void> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message); toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const persist = useCallback((next: AppData) => {
    void nexusRepository.save(next).then(() => updateAndroidWidget(next)).catch(() => showToast("Não foi possível salvar agora. Tentaremos novamente na próxima alteração."));
  }, [showToast]);

  const replace = useCallback((next: AppData, message?: string) => {
    const evolved = unlockAchievements(next); dataRef.current = evolved; setData(evolved); persist(evolved); if (message) showToast(message);
  }, [persist, showToast]);

  const commit = useCallback((update: (current: AppData) => AppData, message?: string) => replace(update(dataRef.current), message), [replace]);

  useEffect(() => {
    let mounted = true;
    void nexusRepository.load().then(async (loaded) => {
      if (!mounted) return;
      const recoveredFocus = snapshotFocus(loaded);
      const rollover = rolloverIfNeeded(recoveredFocus);
      let next = unlockAchievements(rollover.data);
      const widgetActions = await consumeAndroidWidgetActions();
      for (const action of widgetActions) {
        if (next.processedActionIds.includes(action.id)) continue;
        if (action.type === "set_task_completed" && action.taskId && typeof action.completed === "boolean") {
          const task = next.activePlan?.tasks.find((item) => item.id === action.taskId);
          if (task && task.completed !== action.completed) next = toggleTaskCompletion(next, task.id);
        }
        next = { ...next, processedActionIds: [...next.processedActionIds, action.id].slice(-5000) };
      }
      if (widgetActions.length) next = unlockAchievements(next);
      dataRef.current = next; setData(next); setReady(true);
      if (widgetActions.length) persist(next);
      if (loaded.storageVersion === 2 && loaded.lastMigrationBackupAt && loaded.corruptionWarnings.length === 0) {
        const checkpoints = await nexusRepository.listCheckpoints();
        if (checkpoints.length === 0) await nexusRepository.createCheckpoint("Checkpoint automático após atualização v2", next);
      }
      if (rollover.rolledOver) { persist(next); showToast("Novo dia detectado. Sua missão foi preparada sem duplicar tarefas."); }
      if (next.activeFocus?.remainingSeconds === 0) showToast("Sua sessão terminou enquanto o app estava fechado. Revise e conclua quando estiver pronto.");
    });
    return () => { mounted = false; generationController.current?.abort(); brainController.current?.abort(); if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [persist, showToast]);

  useEffect(() => {
    if (!planGenerating) return;
    setLoadingStageIndex(0); const interval = setInterval(() => setLoadingStageIndex((current) => Math.min(3, current + 1)), 2300); return () => clearInterval(interval);
  }, [planGenerating]);

  const runGeneration = useCallback((profile: Profile, mode: "onboarding" | "replan" | "rollover"): Promise<void> => {
    if (generationPromise.current) return generationPromise.current;
    const controller = new AbortController(); generationController.current = controller; setPlanGenerating(true);
    const promise = (async () => {
      const date = localDateKey(new Date(), profile.timezone); const requestId = createId(mode); const currentData = dataRef.current;
      if (mode === "replan") await nexusRepository.createCheckpoint("Antes do replanejamento por IA", currentData);
      const response = await generatePlan({ profile, date, requestId, clientId: currentData.installationId, carryOver: mode === "replan" || mode === "rollover" ? carryOverTasks(currentData) : [] }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      const latest = dataRef.current;
      const history = mode === "replan" && latest.activePlan ? [...latest.history, archivePlan(latest, latest.activePlan)].slice(-3660) : latest.history;
      replace({ ...latest, profile, onboardingDraft: {}, onboardingCompleted: true, activePlan: response.plan, history, lastGeneratedDate: date, lastAiAttemptDate: date }, response.warning);
    })().catch(() => {
      if (controller.signal.aborted) return;
      const date = localDateKey(new Date(), profile.timezone);
      replace({ ...dataRef.current, profile, onboardingCompleted: true, onboardingDraft: {}, activePlan: generateLocalPlan({ profile, date, requestId: createId("safe"), clientId: dataRef.current.installationId }, "O Nexus ativou o modo local de segurança."), lastGeneratedDate: date, lastAiAttemptDate: date }, "O Nexus ativou o modo local de segurança.");
    }).finally(() => { generationPromise.current = null; generationController.current = null; setPlanGenerating(false); });
    generationPromise.current = promise; return promise;
  }, [replace]);

  const completeOnboarding = useCallback(async (profile: Profile) => { const parsed = profileSchema.safeParse(profile); if (!parsed.success) throw new Error("Perfil incompleto"); await runGeneration(parsed.data, "onboarding"); }, [runGeneration]);
  const replanDay = useCallback(async () => { if (dataRef.current.profile) await runGeneration(dataRef.current.profile, "replan"); }, [runGeneration]);

  const updatePreferences = useCallback((patch: PreferencesPatch) => {
    commit((current) => ({
      ...current,
      preferences: {
        ...current.preferences,
        ...patch,
        customAccent: patch.customAccent ? normalizeHexColor(patch.customAccent, current.preferences.customAccent) : current.preferences.customAccent,
        notificationTime: patch.notificationTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.notificationTime) ? patch.notificationTime : current.preferences.notificationTime,
        widget: { ...current.preferences.widget, ...(patch.widget ?? {}) },
        featureFlags: { ...current.preferences.featureFlags, ...(patch.featureFlags ?? {}) },
        commandCenter: { ...current.preferences.commandCenter, ...(patch.commandCenter ?? {}) },
      },
    }));
  }, [commit]);

  const finishFocusSession = useCallback((session: FocusSession, markTaskComplete: boolean) => {
    commit((current) => {
      let next: AppData = { ...current, progress: { ...current.progress, totalXp: current.progress.totalXp + session.xp, focusSessions: [...current.progress.focusSessions, session].slice(-10000) }, mascot: { ...current.mascot, mood: "celebrating" } };
      const task = session.taskId ? next.activePlan?.tasks.find((item) => item.id === session.taskId) : undefined;
      if (markTaskComplete && task && !task.completed) next = toggleTaskCompletion(next, task.id);
      return next;
    }, `Sessão salva. +${session.xp} XP de foco.`);
  }, [commit]);

  const createConversation = useCallback((title = "Nova conversa") => {
    const id = createId("chat"); const now = new Date().toISOString();
    commit((current) => ({ ...current, brainConversations: [{ id, title, messages: [], summary: "", archived: false, createdAt: now, updatedAt: now, tone: current.profile?.assistantTone ?? "parceiro", pinnedMemoryIds: [] }, ...current.brainConversations], activeConversationId: id }));
    return id;
  }, [commit]);

  const sendBrainMessage = useCallback(async (content: string, conversationId?: string) => {
    const clean = sanitizeText(content, 4000); if (!clean || brainGenerating) return;
    let id = conversationId ?? dataRef.current.activeConversationId;
    if (!id || !dataRef.current.brainConversations.some((conversation) => conversation.id === id)) id = createConversation(clean.slice(0, 45));
    const userId = createId("message"); const assistantId = createId("message"); const now = new Date().toISOString();
    commit((current) => ({
      ...current,
      activeConversationId: id,
      brainConversations: current.brainConversations.map((conversation) => conversation.id === id ? {
        ...conversation, title: conversation.messages.length === 0 ? clean.slice(0, 60) : conversation.title, updatedAt: now,
        messages: [...conversation.messages, { id: userId, role: "user", content: clean, createdAt: now, status: "complete" }, { id: assistantId, role: "assistant", content: "", createdAt: now, status: "streaming" }],
      } : conversation),
      brainMemories: [...current.brainMemories, ...inferMemoriesFromMessage(clean, id)].slice(-2000),
    }));
    const controller = new AbortController(); brainController.current = controller; setBrainGenerating(true);
    const current = dataRef.current; const conversation = current.brainConversations.find((item) => item.id === id); const context = buildBrainContext(current);
    const payload = { message: clean, summary: conversation?.summary ?? "", recentMessages: conversation?.messages.slice(-30) ?? [], tone: conversation?.tone ?? current.profile?.assistantTone ?? "parceiro" };
    let accumulated = "";
    try {
      await streamBrainResponse(buildAiRequest("brain", current.installationId, createId("brain"), payload, context.compact) as ReturnType<typeof buildAiRequest> & { kind: "brain" }, (delta) => {
        accumulated += delta;
        commit((state) => ({ ...state, brainConversations: state.brainConversations.map((chat) => chat.id === id ? { ...chat, messages: chat.messages.map((message) => message.id === assistantId ? { ...message, content: accumulated, status: "streaming" } : message) } : chat) }));
      }, { signal: controller.signal });
      if (!accumulated.trim()) throw new Error("EMPTY");
    } catch {
      if (controller.signal.aborted) accumulated = accumulated || "Resposta cancelada.";
      else accumulated = localBrainReply(dataRef.current, clean);
    } finally {
      commit((state) => ({ ...state, brainConversations: state.brainConversations.map((chat) => {
        if (chat.id !== id) return chat;
        const messages = chat.messages.map((message) => message.id === assistantId ? { ...message, content: accumulated, status: controller.signal.aborted ? "cancelled" as const : "complete" as const } : message);
        return { ...chat, messages, summary: messages.length >= 60 ? summarizeConversationLocal(messages) : chat.summary, updatedAt: new Date().toISOString() };
      }) }));
      brainController.current = null; setBrainGenerating(false);
    }
  }, [brainGenerating, commit, createConversation]);

  const regenerateLastBrainAnswer = useCallback(async (conversationId?: string) => {
    const id = conversationId ?? dataRef.current.activeConversationId; const conversation = dataRef.current.brainConversations.find((item) => item.id === id); if (!conversation) return;
    const lastUser = [...conversation.messages].reverse().find((message) => message.role === "user"); if (!lastUser) return;
    commit((current) => ({ ...current, brainConversations: current.brainConversations.map((chat) => chat.id === id ? { ...chat, messages: chat.messages.filter((message) => message.id !== [...chat.messages].reverse().find((item) => item.role === "assistant")?.id) } : chat) }));
    await sendBrainMessage(lastUser.content, id);
  }, [commit, sendBrainMessage]);

  const parseQuickCapture = useCallback(async (text: string): Promise<QuickCaptureDraft> => {
    const local = parseQuickCaptureLocal(text); const current = dataRef.current;
    try {
      const result = await requestNexusAi<Partial<QuickCaptureDraft>>(buildAiRequest("quick_capture", current.installationId, createId("capture-ai"), { text, date: localDateKey(new Date(), current.profile?.timezone) }, buildBrainContext(current).compact), { timeoutMs: 18000 });
      return { ...local, ...result, id: local.id, rawText: text, category: result.category ?? local.category, priority: result.priority ?? local.priority, xp: PRIORITY_XP[result.priority ?? local.priority], createdAt: local.createdAt };
    } catch { return local; }
  }, []);

  const generateWeeklyReview = useCallback(async (): Promise<WeeklyReview> => {
    const base = createWeeklyReviewLocal(dataRef.current);
    try {
      const current = dataRef.current;
      const result = await requestNexusAi<Partial<WeeklyReview>>(buildAiRequest("weekly_review", current.installationId, createId("review-ai"), base, buildBrainContext(current).compact), { timeoutMs: 30000 });
      const review = { ...base, ...result, id: base.id, source: "ai" as const, createdAt: base.createdAt };
      commit((state) => ({ ...state, weeklyReviews: [...state.weeklyReviews.filter((item) => item.weekStart !== review.weekStart), review].slice(-520) }), "Revisão semanal atualizada."); return review;
    } catch {
      commit((state) => ({ ...state, weeklyReviews: [...state.weeklyReviews.filter((item) => item.weekStart !== base.weekStart), base].slice(-520) }), "Revisão criada no modo local."); return base;
    }
  }, [commit]);

  const configureProfessor = useCallback(async (mode: ProfessorMode, learningGoal?: string) => {
    const current = dataRef.current; const goal = sanitizeText(learningGoal, 500);
    if (mode === "nao_agora") { commit((state) => ({ ...state, professor: { ...state.professor, enabled: false, mode, learningGoal: undefined, roadmap: [], updatedAt: new Date().toISOString() } }), "Professor disponível quando você quiser."); return; }
    const selectedGoal = goal || (mode === "variedade" ? "Evoluir em várias habilidades prioritárias" : current.profile?.mainGoal ?? "Nova habilidade");
    let roadmap = buildProfessorRoadmapLocal(selectedGoal, current.profile?.skillLevel ?? "iniciante", current.profile?.preferredSessionMinutes ?? 50); let targetDescription = `Dominar ${selectedGoal} por etapas, com prática, projetos e revisões.`;
    try {
      const ai = await requestNexusAi<{ targetDescription?: string; roadmap?: Array<Partial<(typeof roadmap)[number]>> }>(buildAiRequest("professor", current.installationId, createId("professor-ai"), { goal: selectedGoal, mode, profile: current.profile }, buildBrainContext(current).compact), { timeoutMs: 35000 });
      if (Array.isArray(ai.roadmap) && ai.roadmap.length) roadmap = ai.roadmap.slice(0, 20).map((step, index) => ({ ...roadmap[Math.min(index, roadmap.length - 1)]!, ...step, id: createId("roadmap"), order: index, status: index === 0 ? "disponivel" : "bloqueado", masteryScore: 0 }));
      targetDescription = sanitizeText(ai.targetDescription, 1000) || targetDescription;
    } catch { /* deterministic roadmap remains */ }
    const now = new Date().toISOString();
    commit((state) => ({ ...state, professor: { ...state.professor, enabled: true, mode, learningGoal: selectedGoal, currentLevel: state.profile?.skillLevel ?? "iniciante", targetDescription, roadmap, currentStepId: roadmap[0]?.id, masteryScore: 0, createdAt: state.professor.createdAt ?? now, updatedAt: now }, brainMemories: [...state.brainMemories, { id: createId("memory"), kind: "learning" as const, title: "Objetivo do Professor", content: selectedGoal, createdAt: now, updatedAt: now, enabled: true, explicit: true }].slice(-2000) }), "Professor Orbit preparou sua trilha.");
  }, [commit]);

  const value = useMemo<NexusContextValue>(() => ({
    data, colors: getColors(data.preferences), ready, planGenerating, brainGenerating, loadingStage: LOADING_STAGES[loadingStageIndex] ?? LOADING_STAGES[0], toast,
    updateOnboardingDraft: (patch) => commit((current) => ({ ...current, onboardingDraft: { ...current.onboardingDraft, ...patch } })),
    completeOnboarding,
    cancelPlanGeneration: () => generationController.current?.abort(),
    replanDay,
    toggleTask: (taskId) => { const completed = !dataRef.current.activePlan?.tasks.find((task) => task.id === taskId)?.completed; commit((current) => toggleTaskCompletion(current, taskId), completed ? "Tarefa concluída. XP garantido." : "Tarefa reaberta e XP ajustado."); if (data.preferences.haptics) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined); },
    toggleMission: () => commit(toggleMainMission, "Missão atualizada."),
    addTask: (input) => commit((current) => addTask(current, input), "Tarefa adicionada."),
    updateTask: (taskId, patch) => commit((current) => updateTask(current, taskId, patch), "Tarefa atualizada."),
    deleteTask: (taskId) => commit((current) => deleteTask(current, taskId), "Tarefa removida."),
    postponeTask: (taskId) => commit((current) => postponeTask(current, taskId), "Tarefa movida para o próximo planejamento."),
    scheduleTask: (taskId, date) => commit((current) => {
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : current.activePlan?.date;
      if (!validDate) return current;
      const updateList = (tasks: Task[]) => tasks.map((task) => task.id === taskId ? { ...task, scheduledDate: validDate } : task);
      return { ...current, activePlan: current.activePlan ? { ...current.activePlan, tasks: updateList(current.activePlan.tasks) } : current.activePlan, recurringTasks: updateList(current.recurringTasks) };
    }, "Tarefa movida com segurança."),
    updateProfile: (patch) => { const profile = dataRef.current.profile; if (!profile) return false; const parsed = profileSchema.safeParse({ ...profile, ...patch, updatedAt: new Date().toISOString() }); if (!parsed.success) return false; commit((current) => ({ ...current, profile: parsed.data }), "Perfil atualizado."); return true; },
    updatePreferences,
    updateCommandCenter: (patch) => updatePreferences({ commandCenter: patch }),
    toggleFeature: (key, enabled) => updatePreferences({ featureFlags: { [key]: enabled } }),
    upsertWidgetInstance: (instance) => updatePreferences({ widget: { instances: [...dataRef.current.preferences.widget.instances.filter((item) => item.id !== instance.id), instance].slice(-50) } }),
    deleteWidgetInstance: (id) => updatePreferences({ widget: { instances: dataRef.current.preferences.widget.instances.filter((item) => item.id !== id) } }),
    selectMascot: (id) => commit((current) => current.mascot.unlockedMascotIds.includes(id) ? { ...current, mascot: { ...current.mascot, activeMascotId: id } } : current, "Mascote selecionado."),
    finishFocusSession,
    startFocus: (input) => { const now = new Date().toISOString(); commit((current) => ({ ...current, activeFocus: { sessionId: createId("focus"), taskId: input.taskId, taskTitle: input.taskTitle, category: input.category, mode: input.mode, intention: sanitizeText(input.intention, 500), measurableGoal: sanitizeText(input.measurableGoal, 500), durationSeconds: input.durationMinutes * 60, remainingSeconds: input.durationMinutes * 60, totalFocusSeconds: 0, pausedSeconds: 0, interruptions: 0, status: "running", startedAt: now, resumedAt: now }, mascot: { ...current.mascot, mood: "focused" } }), "Sessão de foco iniciada." ); },
    pauseFocus: () => commit((current) => { const next = snapshotFocus(current); return next.activeFocus ? { ...next, activeFocus: { ...next.activeFocus, status: "paused", pausedAt: new Date().toISOString(), interruptions: next.activeFocus.interruptions + 1 } } : next; }),
    resumeFocus: () => commit((current) => {
      if (!current.activeFocus) return current;
      const now = new Date(); const pausedAt = current.activeFocus.pausedAt ? Date.parse(current.activeFocus.pausedAt) : NaN;
      const pausedDelta = Number.isFinite(pausedAt) ? Math.max(0, Math.floor((now.getTime() - pausedAt) / 1000)) : 0;
      return { ...current, activeFocus: { ...current.activeFocus, status: "running", resumedAt: now.toISOString(), pausedAt: undefined, pausedSeconds: current.activeFocus.pausedSeconds + pausedDelta } };
    }),
    cancelFocus: () => commit((current) => ({ ...snapshotFocus(current), activeFocus: undefined, mascot: { ...current.mascot, mood: "idle" } }), "Sessão cancelada sem apagar o histórico anterior."),
    completeActiveFocus: (markTaskComplete, reflection) => { const current = snapshotFocus(dataRef.current); const active = current.activeFocus; if (!active) return; replace({ ...current, activeFocus: undefined, mascot: { ...current.mascot, mood: "celebrating" } }); finishFocusSession({ id: active.sessionId, taskId: active.taskId, taskTitle: active.taskTitle, category: active.category, mode: active.mode, intention: active.intention, measurableGoal: active.measurableGoal, plannedMinutes: Math.ceil(active.durationSeconds / 60), elapsedSeconds: active.totalFocusSeconds, totalFocusSeconds: active.totalFocusSeconds, pausedSeconds: active.pausedSeconds, interruptions: active.interruptions, xp: Math.max(5, Math.floor(active.totalFocusSeconds / 300) * 5), status: "completed", startedAt: active.startedAt, completedAt: new Date().toISOString(), recovered: Boolean(active.resumedAt && active.resumedAt !== active.startedAt), reflection: sanitizeText(reflection, 1000) }, markTaskComplete); },
    createConversation,
    selectConversation: (id) => commit((current) => ({ ...current, activeConversationId: id })),
    renameConversation: (id, title) => commit((current) => ({ ...current, brainConversations: current.brainConversations.map((chat) => chat.id === id ? { ...chat, title: sanitizeText(title, 120) || chat.title, updatedAt: new Date().toISOString() } : chat) })),
    archiveConversation: (id, archived = true) => commit((current) => ({ ...current, brainConversations: current.brainConversations.map((chat) => chat.id === id ? { ...chat, archived, updatedAt: new Date().toISOString() } : chat), activeConversationId: current.activeConversationId === id && archived ? undefined : current.activeConversationId })),
    deleteConversation: (id) => commit((current) => ({ ...current, brainConversations: current.brainConversations.filter((chat) => chat.id !== id), activeConversationId: current.activeConversationId === id ? undefined : current.activeConversationId })),
    sendBrainMessage,
    regenerateLastBrainAnswer,
    cancelBrain: () => brainController.current?.abort(),
    upsertMemory: (memory) => commit((current) => ({ ...current, brainMemories: [...current.brainMemories.filter((item) => item.id !== memory.id), { ...memory, updatedAt: new Date().toISOString() }].slice(-2000) })),
    deleteMemory: (id) => commit((current) => ({ ...current, brainMemories: current.brainMemories.filter((memory) => memory.id !== id) })),
    proposeReplan: async (options) => { const proposal = buildReplanProposalLocal(dataRef.current, options); if (!proposal) return null; commit((current) => ({ ...current, pendingReplan: proposal })); return proposal; },
    confirmReplan: (decisions) => { const proposal = dataRef.current.pendingReplan; if (!proposal) return; void nexusRepository.createCheckpoint("Antes de confirmar replanejamento", dataRef.current); commit((current) => applyReplanLogic(current, proposal, decisions), "Plano reorganizado sem apagar XP ou tarefas concluídas."); },
    cancelReplan: () => commit((current) => ({ ...current, pendingReplan: current.pendingReplan ? { ...current.pendingReplan, status: "cancelled" } : undefined })),
    parseQuickCapture,
    saveQuickCapture: (draft) => commit((current) => { const task = captureDraftToTask(draft); if (!current.activePlan || (draft.scheduledDate && draft.scheduledDate !== current.activePlan.date)) return { ...current, recurringTasks: [...current.recurringTasks, task], quickCaptureDrafts: current.quickCaptureDrafts.filter((item) => item.id !== draft.id) }; const tasks = [...current.activePlan.tasks, task].slice(0, 20); return { ...current, activePlan: { ...current.activePlan, tasks, totalEstimatedMinutes: current.activePlan.mainMission.estimatedMinutes + tasks.reduce((sum, item) => sum + item.estimatedMinutes, 0) }, quickCaptureDrafts: current.quickCaptureDrafts.filter((item) => item.id !== draft.id) }; }, "Captura transformada em tarefa."),
    deleteQuickCaptureDraft: (id) => commit((current) => ({ ...current, quickCaptureDrafts: current.quickCaptureDrafts.filter((item) => item.id !== id) })),
    generateWeeklyReview,
    configureProfessor,
    completeProfessorStep: (stepId, masteryScore) => commit((current) => { const roadmap = current.professor.roadmap.map((step, index, all) => step.id === stepId ? { ...step, status: "concluido" as const, masteryScore: Math.max(0, Math.min(100, masteryScore)) } : index > 0 && all[index - 1]?.id === stepId ? { ...step, status: "disponivel" as const } : step); const average = roadmap.length ? roadmap.reduce((sum, step) => sum + step.masteryScore, 0) / roadmap.length : 0; return { ...current, professor: { ...current.professor, roadmap, masteryScore: Math.round(average), currentStepId: roadmap.find((step) => step.status === "disponivel" || step.status === "em_progresso")?.id, updatedAt: new Date().toISOString() } }; }, "Etapa registrada. O roadmap foi adaptado."),
    upsertHabit: (habit) => commit((current) => ({ ...current, habits: [...current.habits.filter((item) => item.id !== habit.id), habit].slice(-500) })),
    deleteHabit: (id) => commit((current) => ({ ...current, habits: current.habits.filter((habit) => habit.id !== id) })),
    toggleHabitToday: (id) => commit((current) => {
      const today = localDateKey(new Date(), current.profile?.timezone);
      return { ...current, habits: current.habits.map((habit) => {
        if (habit.id !== id) return habit;
        const existing = habit.history.find((entry) => entry.date === today);
        const completed = !existing?.completed;
        const history = [...habit.history.filter((entry) => entry.date !== today), { date: today, completed }].slice(-730);
        return { ...habit, history, currentWeekCount: Math.max(0, habit.currentWeekCount + (completed ? 1 : existing?.completed ? -1 : 0)), streak: Math.max(0, habit.streak + (completed ? 1 : existing?.completed ? -1 : 0)), bestStreak: Math.max(habit.bestStreak, completed ? habit.streak + 1 : habit.bestStreak) };
      }) };
    }, "Hábito atualizado."),
    upsertOperation: (operation) => commit((current) => ({ ...current, operations: [...current.operations.filter((item) => item.id !== operation.id), operation].slice(-500) })),
    deleteOperation: (id) => commit((current) => ({ ...current, operations: current.operations.filter((operation) => operation.id !== id) })),
    resetToday: () => { const profile = dataRef.current.profile; if (!profile) return; const date = localDateKey(new Date(), profile.timezone); commit((current) => ({ ...current, history: current.activePlan ? [...current.history, archivePlan(current, current.activePlan)].slice(-3660) : current.history, activePlan: generateLocalPlan({ profile, date, requestId: createId("reset"), clientId: current.installationId }, "Plano de hoje reiniciado localmente."), lastGeneratedDate: date }), "Plano de hoje reiniciado."); },
    resetAll: async () => { generationController.current?.abort(); brainController.current?.abort(); await nexusRepository.clearAll(); const next = cloneDefaultData(); dataRef.current = next; setData(next); setToast(null); await updateAndroidWidget(next); },
    clearTemporary: async () => { await nexusRepository.clearTemporary(); showToast("Somente os dados temporários foram limpos."); },
    importBackup: async (json) => { const imported = nexusRepository.importJson(json); replace(imported, "Backup importado com sucesso."); },
    exportBackup: () => nexusRepository.exportJson(data),
    createCheckpoint: async (label) => { await nexusRepository.createCheckpoint(label, dataRef.current); showToast("Checkpoint seguro criado."); },
    rollbackMigration: async () => { const restored = await nexusRepository.rollbackMigration(); if (!restored) return false; replace(restored, "Backup anterior restaurado com segurança."); return true; },
    dismissToast: () => setToast(null),
    dismissWarnings: () => commit((current) => ({ ...current, corruptionWarnings: [] })),
  }), [brainGenerating, commit, completeOnboarding, configureProfessor, createConversation, data, finishFocusSession, generateWeeklyReview, loadingStageIndex, parseQuickCapture, planGenerating, ready, regenerateLastBrainAnswer, replace, replanDay, sendBrainMessage, showToast, toast, updatePreferences]);

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
}

export function useNexus(): NexusContextValue {
  const context = useContext(NexusContext); if (!context) throw new Error("useNexus deve ser usado dentro de NexusProvider"); return context;
}
