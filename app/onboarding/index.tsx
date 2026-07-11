import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Field } from "@/components/ui/Field";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { PixelMascot } from "@/components/PixelMascot";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { createProfileDefaults } from "@/constants/defaults";
import { profileSchema } from "@/schemas/profile.schema";
import { useNexus } from "@/providers/NexusProvider";
import {
  CATEGORIES,
  type AmbientSoundId,
  type Category,
  type GamificationIntensity,
  type Profile,
  type Weekday,
} from "@/types";

export { RouteErrorBoundary as ErrorBoundary };

// ── Constants ─────────────────────────────────────────────────────────────────

const DAY_LABELS: { value: Weekday; label: string }[] = [
  { value: 0, label: "D" },
  { value: 1, label: "S" },
  { value: 2, label: "T" },
  { value: 3, label: "Q" },
  { value: 4, label: "Q" },
  { value: 5, label: "S" },
  { value: 6, label: "S" },
];

const CATEGORY_LABELS: Record<Category, string> = {
  desenvolvimento: "Desenvolvimento",
  estudos: "Estudos",
  dinheiro: "Dinheiro",
  saude: "Saúde",
  organizacao: "Organização",
  pessoal: "Pessoal",
};

const AMBIENT_SOUNDS: { id: AmbientSoundId | "none"; label: string; emoji: string; description: string }[] = [
  { id: "none", label: "Nenhum", emoji: "🔇", description: "Silêncio total" },
  { id: "rain", label: "Chuva", emoji: "🌧️", description: "Chuva suave" },
  { id: "forest", label: "Floresta", emoji: "🌳", description: "Sons da natureza" },
  { id: "cafe", label: "Café", emoji: "☕", description: "Burburinho de café" },
  { id: "brown_noise", label: "Ruído Marrom", emoji: "🟫", description: "Ruído grave e profundo" },
  { id: "lofi", label: "Lo-Fi", emoji: "🎵", description: "Música lo-fi relaxante" },
  { id: "ocean", label: "Oceano", emoji: "🌊", description: "Ondas do mar" },
];

const GAMIFICATION_OPTIONS: { value: GamificationIntensity; label: string; description: string }[] = [
  { value: "off", label: "Desativado", description: "Apenas o essencial" },
  { value: "subtle", label: "Sutil", description: "XP discreto" },
  { value: "balanced", label: "Equilibrado", description: "Recomendado" },
  { value: "gamer", label: "Gamer", description: "Níveis e desafios completos" },
  { value: "boss_mode", label: "Boss Mode", description: "Chefes e pressão máxima" },
];

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

const TOTAL_STEPS = 10;

// ── Form State ────────────────────────────────────────────────────────────────

export type OnboardingFormState = {
  // Step 0
  name: string;
  nickname: string;
  timezone: string;
  // Step 1
  mainGoal: string;
  goalReason: string;
  deadline: string;
  // Step 2
  availableMinutes: string;
  activeDays: Weekday[];
  schedule: string;
  // Step 3
  focusPeriod: Profile["focusPeriod"];
  energyLevel: Profile["energyLevel"];
  skillLevel: Profile["skillLevel"];
  learningStyle: NonNullable<Profile["learningStyle"]>;
  // Step 4
  priorities: Category[];
  maxDailyTasks: number;
  intensity: Profile["intensity"];
  // Step 5
  biggestChallenge: string;
  lifeContext: string;
  motivation: string;
  // Step 6
  assistantTone: Profile["assistantTone"];
  weeklyReviewDay: Weekday;
  weeklyReviewTime: string;
  // Step 7
  gamificationIntensity: GamificationIntensity;
  wantsChallenges: boolean;
  wantsBossMode: boolean;
  // Step 8
  ambientSoundPreference: AmbientSoundId | "none";
  // Step 9
  wantsRoadmap: boolean;
  roadmapSubject: string;
};

// ── Step metadata ─────────────────────────────────────────────────────────────

const STEP_TITLES = [
  "Quem está no comando?",
  "Sua grande missão",
  "Sua realidade diária",
  "Seu ritmo e energia",
  "O que você quer priorizar?",
  "Sua maior dificuldade",
  "Tom e modo Nexus",
  "Modo de gamificação",
  "Foco e sons",
  "Pronto para a missão",
];

const STEP_DESCRIPTIONS = [
  "Esses dados ficam no seu dispositivo.",
  "Seja específico. Metas vagas geram planos vagos.",
  "O Nexus precisa caber na sua vida real.",
  "Seus melhores momentos merecem suas melhores tarefas.",
  "Foco em menos gera mais resultado.",
  "Honestidade aqui vale mais que qualquer resposta perfeita.",
  "O Nexus vai falar com você do jeito que você preferir.",
  "Qual nível de gamificação você quer?",
  "Sons de ambiente durante o foco aumentam a concentração.",
  "O Professor Nexus vai criar um caminho de aprendizado completo para você.",
];

// ── Component ─────────────────────────────────────────────────────────────────

export default function Onboarding() {
  const { data, colors, updateOnboardingDraft, completeOnboarding, planGenerating } = useNexus();
  const defaults = useMemo(() => createProfileDefaults(), []);
  const draft = data.onboardingDraft;

  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const [form, setForm] = useState<OnboardingFormState>({
    name: draft.name ?? "",
    nickname: draft.nickname ?? "",
    timezone: draft.timezone ?? defaults.timezone ?? "America/Sao_Paulo",
    mainGoal: draft.mainGoal ?? "",
    goalReason: draft.goalReason ?? "",
    deadline: draft.deadline ?? "",
    availableMinutes: String(draft.availableMinutes ?? defaults.availableMinutes ?? 120),
    activeDays: draft.activeDays ?? defaults.activeDays ?? [1, 2, 3, 4, 5],
    schedule: draft.schedule ?? "",
    focusPeriod: draft.focusPeriod ?? defaults.focusPeriod ?? "tarde",
    energyLevel: draft.energyLevel ?? defaults.energyLevel ?? "media",
    skillLevel: draft.skillLevel ?? defaults.skillLevel ?? "iniciante",
    learningStyle: draft.learningStyle ?? "pratico",
    priorities: draft.priorities ?? defaults.priorities ?? ["dinheiro", "desenvolvimento", "estudos"],
    maxDailyTasks: draft.maxDailyTasks ?? defaults.maxDailyTasks ?? 4,
    intensity: draft.intensity ?? defaults.intensity ?? "equilibrado",
    biggestChallenge: draft.biggestChallenge ?? "",
    lifeContext: draft.lifeContext ?? "",
    motivation: draft.motivation ?? "",
    assistantTone: draft.assistantTone ?? defaults.assistantTone ?? "treinador",
    weeklyReviewDay: (draft.weeklyReviewDay ?? 0) as Weekday,
    weeklyReviewTime: draft.weeklyReviewTime ?? "19:00",
    gamificationIntensity: draft.gamificationIntensity ?? "balanced",
    wantsChallenges: draft.wantsChallenges ?? true,
    wantsBossMode: draft.wantsBossMode ?? false,
    ambientSoundPreference: draft.ambientSoundPreference ?? "none",
    wantsRoadmap: draft.wantsRoadmap ?? false,
    roadmapSubject: draft.roadmapSubject ?? "",
  });

  const patch = <K extends keyof OnboardingFormState>(key: K, value: OnboardingFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    const draftValue = key === "availableMinutes" ? Number(value) || undefined : value;
    updateOnboardingDraft({ [key]: draftValue } as Partial<Profile>);
    setError("");
  };

  const animateTransition = (callback: () => void) => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      callback();
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  };

  const validateStep = (): boolean => {
    if (step === 0) {
      if (form.name.trim().length < 2 || form.nickname.trim().length < 1) {
        setError("Preencha seu nome e como o Nexus deve chamar você.");
        return false;
      }
    }
    if (step === 1) {
      if (form.mainGoal.trim().length < 10 || form.goalReason.trim().length < 3) {
        setError("Explique sua missão com pelo menos 10 caracteres e diga por que ela importa.");
        return false;
      }
      if (form.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(form.deadline)) {
        setError("Use a data no formato AAAA-MM-DD.");
        return false;
      }
    }
    if (step === 2) {
      const minutes = Number(form.availableMinutes);
      if (!Number.isFinite(minutes) || minutes < 15 || minutes > 720) {
        setError("Informe entre 15 e 720 minutos disponíveis por dia.");
        return false;
      }
      if (form.activeDays.length === 0) {
        setError("Selecione ao menos um dia ativo.");
        return false;
      }
    }
    if (step === 4 && form.priorities.length === 0) {
      setError("Escolha pelo menos uma prioridade.");
      return false;
    }
    if (step === 9 && form.wantsRoadmap && form.roadmapSubject.trim().length < 5) {
      setError("Descreva o que você quer dominar com pelo menos 5 caracteres.");
      return false;
    }
    return true;
  };

  const buildProfile = (): Profile | null => {
    const now = new Date().toISOString();
    const candidate = {
      name: form.name.trim(),
      nickname: form.nickname.trim(),
      timezone: form.timezone,
      mainGoal: form.mainGoal.trim(),
      goalReason: form.goalReason.trim(),
      ...(form.deadline ? { deadline: form.deadline } : {}),
      availableMinutes: Number(form.availableMinutes),
      activeDays: form.activeDays,
      schedule: form.schedule.trim(),
      focusPeriod: form.focusPeriod,
      skillLevel: form.skillLevel,
      energyLevel: form.energyLevel,
      priorities: form.priorities,
      maxDailyTasks: form.maxDailyTasks,
      intensity: form.intensity,
      assistantTone: form.assistantTone,
      // Extended fields (optional — schema will be updated separately)
      ...(form.lifeContext.trim() ? { lifeContext: form.lifeContext.trim() } : {}),
      ...(form.biggestChallenge.trim() ? { biggestChallenge: form.biggestChallenge.trim() } : {}),
      ...(form.motivation.trim() ? { motivation: form.motivation.trim() } : {}),
      learningStyle: form.learningStyle,
      wantsChallenges: form.wantsChallenges,
      wantsBossMode: form.wantsBossMode,
      gamificationIntensity: form.gamificationIntensity,
      wantsRoadmap: form.wantsRoadmap,
      ...(form.wantsRoadmap && form.roadmapSubject.trim() ? { roadmapSubject: form.roadmapSubject.trim() } : {}),
      ambientSoundPreference: form.ambientSoundPreference,
      weeklyReviewDay: form.weeklyReviewDay,
      weeklyReviewTime: form.weeklyReviewTime,
      createdAt: data.profile?.createdAt ?? now,
      updatedAt: now,
    };
    // Parse only the core required fields — extended optional fields are passed through
    const coreCandidate = {
      name: candidate.name,
      nickname: candidate.nickname,
      timezone: candidate.timezone,
      mainGoal: candidate.mainGoal,
      goalReason: candidate.goalReason,
      ...(candidate.deadline ? { deadline: candidate.deadline } : {}),
      availableMinutes: candidate.availableMinutes,
      activeDays: candidate.activeDays,
      schedule: candidate.schedule,
      focusPeriod: candidate.focusPeriod,
      skillLevel: candidate.skillLevel,
      energyLevel: candidate.energyLevel,
      priorities: candidate.priorities,
      maxDailyTasks: candidate.maxDailyTasks,
      intensity: candidate.intensity,
      assistantTone: candidate.assistantTone,
      createdAt: candidate.createdAt,
      updatedAt: candidate.updatedAt,
    };
    const parsed = profileSchema.safeParse(coreCandidate);
    if (!parsed.success) {
      setError("Revise os campos antes de gerar o plano.");
      return null;
    }
    // Merge extended optional fields into the validated profile
    return { ...parsed.data, ...candidate } as Profile;
  };

  const next = () => {
    if (!validateStep()) return;
    if (step < TOTAL_STEPS - 1) {
      animateTransition(() => setStep((current) => current + 1));
      return;
    }
    const profile = buildProfile();
    if (!profile || planGenerating) return;
    router.push("/loading-plan");
    void completeOnboarding(profile);
  };

  const back = () => {
    setError("");
    animateTransition(() => setStep((current) => current - 1));
  };

  const mascotState = step === 9 ? "celebrating" : step === 5 ? "thinking" : "idle";

  const top3Priorities = form.priorities.slice(0, 3).map((p) => CATEGORY_LABELS[p]).join(", ");

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>

          {/* Header */}
          <View style={styles.header}>
            <PixelMascot state={mascotState} size={54} />
            <View style={styles.headerText}>
              <NexusText variant="mono" color={colors.primarySoft}>
                PASSO {step + 1}/{TOTAL_STEPS}
              </NexusText>
              <NexusText variant="title">{STEP_TITLES[step]}</NexusText>
            </View>
          </View>

          <ProgressBar progress={(step + 1) / TOTAL_STEPS} />

          {/* Intro */}
          <Animated.View style={[styles.intro, { opacity: fadeAnim }]}>
            <NexusText variant="display">{STEP_TITLES[step]}</NexusText>
            <NexusText secondary>{STEP_DESCRIPTIONS[step]}</NexusText>
          </Animated.View>

          {/* Form */}
          <Animated.View style={[styles.form, { opacity: fadeAnim }]}>

            {/* ── STEP 0: Identity ─────────────────────────────────────────── */}
            {step === 0 ? (
              <>
                <Field
                  label="Seu nome"
                  value={form.name}
                  onChangeText={(v) => patch("name", v)}
                  placeholder="Gustavo Araújo"
                  maxLength={80}
                  autoComplete="name"
                />
                <Field
                  label="Como o Nexus te chama?"
                  value={form.nickname}
                  onChangeText={(v) => patch("nickname", v)}
                  placeholder="Gusta"
                  maxLength={40}
                />
                <Field
                  label="Fuso horário detectado"
                  value={form.timezone}
                  onChangeText={(v) => patch("timezone", v)}
                  editable={false}
                  hint="Usado para trocar o plano no momento certo."
                />
                <NexusText variant="caption" secondary>Esses dados ficam no seu dispositivo.</NexusText>
              </>
            ) : null}

            {/* ── STEP 1: Mission ───────────────────────────────────────────── */}
            {step === 1 ? (
              <>
                <Field
                  label="Qual é sua meta principal?"
                  value={form.mainGoal}
                  onChangeText={(v) => patch("mainGoal", v)}
                  multiline
                  maxLength={600}
                  placeholder="Conseguir meu primeiro cliente como dev freelancer..."
                />
                <Field
                  label="Por que isso importa pra você?"
                  value={form.goalReason}
                  onChangeText={(v) => patch("goalReason", v)}
                  multiline
                  maxLength={600}
                  placeholder="Porque quero liberdade e renda no que amo..."
                />
                <Field
                  label="Prazo opcional"
                  value={form.deadline}
                  onChangeText={(v) => patch("deadline", v)}
                  placeholder="2026-12-31"
                  maxLength={10}
                  hint="AAAA-MM-DD"
                />
                <NexusText variant="caption" secondary>Seja específico. Metas vagas geram planos vagos.</NexusText>
              </>
            ) : null}

            {/* ── STEP 2: Daily Reality ─────────────────────────────────────── */}
            {step === 2 ? (
              <>
                <Field
                  label="Minutos disponíveis por dia"
                  value={form.availableMinutes}
                  onChangeText={(v) => patch("availableMinutes", v)}
                  keyboardType="number-pad"
                  maxLength={3}
                  hint="Entre 15 e 720 minutos"
                />
                <View style={styles.group}>
                  <NexusText variant="caption" secondary>Dias ativos</NexusText>
                  <View style={styles.dayRow}>
                    {DAY_LABELS.map((day) => {
                      const selected = form.activeDays.includes(day.value);
                      return (
                        <Pressable
                          key={day.value}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected }}
                          onPress={() =>
                            patch(
                              "activeDays",
                              selected
                                ? form.activeDays.filter((item) => item !== day.value)
                                : ([...form.activeDays, day.value].sort() as Weekday[]),
                            )
                          }
                          style={[
                            styles.day,
                            {
                              backgroundColor: selected ? colors.primary : colors.surface,
                              borderColor: selected ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <NexusText variant="caption" color={selected ? "#FFFFFF" : colors.text}>
                            {day.label}
                          </NexusText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <Field
                  label="Sua rotina atual"
                  value={form.schedule}
                  onChangeText={(v) => patch("schedule", v)}
                  multiline
                  maxLength={600}
                  placeholder="Trabalho das 9h às 18h, estudo à noite..."
                />
                <NexusText variant="caption" secondary>O Nexus precisa caber na sua vida real.</NexusText>
              </>
            ) : null}

            {/* ── STEP 3: Rhythm & Energy ───────────────────────────────────── */}
            {step === 3 ? (
              <>
                <ChoiceGroup
                  title="Melhor período do dia"
                  options={[
                    ["manha", "Manhã"],
                    ["tarde", "Tarde"],
                    ["noite", "Noite"],
                    ["flexivel", "Flexível"],
                  ]}
                  value={form.focusPeriod}
                  onChange={(v) => patch("focusPeriod", v as Profile["focusPeriod"])}
                />
                <ChoiceGroup
                  title="Nível de energia comum"
                  options={[
                    ["baixa", "Baixa"],
                    ["media", "Média"],
                    ["alta", "Alta"],
                  ]}
                  value={form.energyLevel}
                  onChange={(v) => patch("energyLevel", v as Profile["energyLevel"])}
                />
                <ChoiceGroup
                  title="Nível de habilidade"
                  options={[
                    ["iniciante", "Iniciante"],
                    ["intermediario", "Intermediário"],
                    ["avancado", "Avançado"],
                  ]}
                  value={form.skillLevel}
                  onChange={(v) => patch("skillLevel", v as Profile["skillLevel"])}
                />
                <ChoiceGroup
                  title="Estilo de aprendizado"
                  options={[
                    ["pratico", "Prático"],
                    ["teorico", "Teórico"],
                    ["visual", "Visual"],
                    ["auditivo", "Auditivo"],
                  ]}
                  value={form.learningStyle}
                  onChange={(v) => patch("learningStyle", v as NonNullable<Profile["learningStyle"]>)}
                />
                <NexusText variant="caption" secondary>Seus melhores momentos merecem suas melhores tarefas.</NexusText>
              </>
            ) : null}

            {/* ── STEP 4: Priorities ────────────────────────────────────────── */}
            {step === 4 ? (
              <>
                <View style={styles.group}>
                  <NexusText variant="caption" secondary>Áreas prioritárias</NexusText>
                  <View style={styles.chips}>
                    {CATEGORIES.map((category) => {
                      const selected = form.priorities.includes(category);
                      return (
                        <ChoiceChip
                          key={category}
                          label={CATEGORY_LABELS[category]}
                          selected={selected}
                          onPress={() =>
                            patch(
                              "priorities",
                              selected
                                ? form.priorities.filter((item) => item !== category)
                                : [...form.priorities, category],
                            )
                          }
                        />
                      );
                    })}
                  </View>
                </View>
                <ChoiceGroup
                  title="Máximo de tarefas por dia"
                  options={[
                    [2, "2"],
                    [3, "3"],
                    [4, "4"],
                    [5, "5"],
                  ]}
                  value={form.maxDailyTasks}
                  onChange={(v) => patch("maxDailyTasks", Number(v))}
                />
                <ChoiceGroup
                  title="Intensidade do plano"
                  options={[
                    ["leve", "Leve"],
                    ["equilibrado", "Equilibrado"],
                    ["intenso", "Intenso"],
                  ]}
                  value={form.intensity}
                  onChange={(v) => patch("intensity", v as Profile["intensity"])}
                />
                <NexusText variant="caption" secondary>Foco em menos gera mais resultado.</NexusText>
              </>
            ) : null}

            {/* ── STEP 5: Biggest Challenge ─────────────────────────────────── */}
            {step === 5 ? (
              <>
                <Field
                  label="O que mais te trava hoje?"
                  value={form.biggestChallenge}
                  onChangeText={(v) => patch("biggestChallenge", v)}
                  multiline
                  maxLength={600}
                  placeholder="Procrastino muito, começo mas não termino, não consigo ser constante..."
                />
                <Field
                  label="Contexto atual"
                  value={form.lifeContext}
                  onChangeText={(v) => patch("lifeContext", v)}
                  multiline
                  maxLength={600}
                  placeholder="Desempregado, estudante, trabalhando em empresa, freelancer iniciante..."
                />
                <Field
                  label="O que te move?"
                  value={form.motivation}
                  onChangeText={(v) => patch("motivation", v)}
                  multiline
                  maxLength={600}
                  placeholder="Família, liberdade, dinheiro, impacto, reconhecimento..."
                />
                <NexusText variant="caption" secondary>Honestidade aqui vale mais que qualquer resposta perfeita.</NexusText>
              </>
            ) : null}

            {/* ── STEP 6: Tone & Mode ───────────────────────────────────────── */}
            {step === 6 ? (
              <>
                <ChoiceGroup
                  title="Tom do assistente"
                  options={[
                    ["direto", "Direto"],
                    ["parceiro", "Parceiro"],
                    ["treinador", "Treinador"],
                  ]}
                  value={form.assistantTone}
                  onChange={(v) => patch("assistantTone", v as Profile["assistantTone"])}
                />
                <View style={styles.group}>
                  <NexusText variant="caption" secondary>Dia da revisão semanal</NexusText>
                  <View style={styles.chips}>
                    {WEEKDAY_SHORT.map((label, index) => (
                      <ChoiceChip
                        key={index}
                        label={label}
                        selected={form.weeklyReviewDay === index}
                        onPress={() => patch("weeklyReviewDay", index as Weekday)}
                      />
                    ))}
                  </View>
                </View>
                <ChoiceGroup
                  title="Horário da revisão"
                  options={[
                    ["07:00", "07:00"],
                    ["12:00", "12:00"],
                    ["19:00", "19:00"],
                    ["21:00", "21:00"],
                  ]}
                  value={form.weeklyReviewTime}
                  onChange={(v) => patch("weeklyReviewTime", v as string)}
                />
                <NexusText variant="caption" secondary>O Nexus vai falar com você do jeito que você preferir.</NexusText>
              </>
            ) : null}

            {/* ── STEP 7: Gamification ──────────────────────────────────────── */}
            {step === 7 ? (
              <>
                <View style={styles.group}>
                  <NexusText variant="caption" secondary>Intensidade da gamificação</NexusText>
                  <View style={styles.chips}>
                    {GAMIFICATION_OPTIONS.map((opt) => (
                      <ChoiceChip
                        key={opt.value}
                        label={opt.label}
                        selected={form.gamificationIntensity === opt.value}
                        onPress={() => patch("gamificationIntensity", opt.value)}
                      />
                    ))}
                  </View>
                  <NexusText variant="caption" secondary>
                    {GAMIFICATION_OPTIONS.find((o) => o.value === form.gamificationIntensity)?.description ?? ""}
                  </NexusText>
                </View>
                <View style={styles.toggleRow}>
                  <ChoiceChip
                    label={form.wantsChallenges ? "✓ Quero desafios diários" : "Quero desafios diários"}
                    selected={form.wantsChallenges}
                    onPress={() => patch("wantsChallenges", !form.wantsChallenges)}
                  />
                </View>
                {form.gamificationIntensity !== "off" ? (
                  <View style={styles.toggleRow}>
                    <ChoiceChip
                      label={form.wantsBossMode ? "✓ Quero batalhas contra chefes simbólicos" : "Quero batalhas contra chefes simbólicos"}
                      selected={form.wantsBossMode}
                      onPress={() => patch("wantsBossMode", !form.wantsBossMode)}
                    />
                  </View>
                ) : null}
                <NexusText variant="caption" secondary>Você pode mudar isso a qualquer momento.</NexusText>
              </>
            ) : null}

            {/* ── STEP 8: Ambient Sounds ────────────────────────────────────── */}
            {step === 8 ? (
              <>
                <View style={styles.group}>
                  <NexusText variant="caption" secondary>Som de fundo preferido</NexusText>
                  <View style={styles.chips}>
                    {AMBIENT_SOUNDS.map((sound) => (
                      <ChoiceChip
                        key={sound.id}
                        label={`${sound.emoji} ${sound.label}`}
                        selected={form.ambientSoundPreference === sound.id}
                        onPress={() => patch("ambientSoundPreference", sound.id)}
                      />
                    ))}
                  </View>
                  <NexusText variant="caption" secondary>
                    {AMBIENT_SOUNDS.find((s) => s.id === form.ambientSoundPreference)?.description ?? ""}
                  </NexusText>
                </View>
                <NexusText variant="caption" secondary>Sons de ambiente durante o foco aumentam a concentração.</NexusText>
              </>
            ) : null}

            {/* ── STEP 9: Summary & Confirmation ───────────────────────────── */}
            {step === 9 ? (
              <>
                {/* Summary card */}
                <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <NexusText variant="caption" color={colors.primarySoft}>RESUMO DO PERFIL</NexusText>
                  <View style={styles.summaryRow}>
                    <NexusText variant="caption" secondary>Nome</NexusText>
                    <NexusText>{form.name} ({form.nickname})</NexusText>
                  </View>
                  <View style={styles.summaryRow}>
                    <NexusText variant="caption" secondary>Meta principal</NexusText>
                    <NexusText>{form.mainGoal.trim() || "—"}</NexusText>
                  </View>
                  <View style={styles.summaryRow}>
                    <NexusText variant="caption" secondary>Disponibilidade</NexusText>
                    <NexusText>{form.availableMinutes} min/dia</NexusText>
                  </View>
                  {form.priorities.length > 0 ? (
                    <View style={styles.summaryRow}>
                      <NexusText variant="caption" secondary>Prioridades</NexusText>
                      <NexusText>{top3Priorities}{form.priorities.length > 3 ? "..." : ""}</NexusText>
                    </View>
                  ) : null}
                </View>

                {/* Roadmap toggle */}
                <View style={styles.toggleRow}>
                  <ChoiceChip
                    label={form.wantsRoadmap ? "✓ Quero que o Professor me crie um roadmap personalizado" : "Quero que o Professor me crie um roadmap personalizado"}
                    selected={form.wantsRoadmap}
                    onPress={() => patch("wantsRoadmap", !form.wantsRoadmap)}
                  />
                </View>

                {form.wantsRoadmap ? (
                  <Field
                    label="O que você quer dominar?"
                    value={form.roadmapSubject}
                    onChangeText={(v) => patch("roadmapSubject", v)}
                    multiline
                    maxLength={300}
                    placeholder="Desenvolvimento web com React, Python para dados, design gráfico..."
                  />
                ) : null}

                <NexusText variant="caption" secondary>
                  O Professor Nexus vai criar um caminho de aprendizado completo para você.
                </NexusText>
              </>
            ) : null}

            {/* Error display */}
            {error ? (
              <NexusText color={colors.danger} variant="caption">
                {error}
              </NexusText>
            ) : null}
          </Animated.View>

          {/* Footer */}
          <View style={styles.footer}>
            {step > 0 ? (
              <NexusButton
                label="Voltar"
                variant="ghost"
                onPress={back}
                style={styles.secondaryButton}
              />
            ) : null}
            <NexusButton
              label={step === TOTAL_STEPS - 1 ? "Iniciar minha jornada →" : "Continuar"}
              onPress={next}
              loading={step === TOTAL_STEPS - 1 && planGenerating}
              style={styles.primaryButton}
            />
          </View>

        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

// ── Local helper ──────────────────────────────────────────────────────────────

function ChoiceGroup({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: (readonly [string | number, string])[];
  value: string | number;
  onChange: (value: string | number) => void;
}) {
  return (
    <View style={styles.group}>
      <NexusText variant="caption" secondary>
        {title}
      </NexusText>
      <View style={styles.chips}>
        {options.map(([optionValue, label]) => (
          <ChoiceChip
            key={String(optionValue)}
            label={label}
            selected={value === optionValue}
            onPress={() => onChange(optionValue)}
          />
        ))}
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 14 },
  headerText: { flex: 1, gap: 2 },
  intro: { gap: 10, marginTop: 28, marginBottom: 24 },
  form: { gap: 18 },
  group: { gap: 9 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dayRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  day: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  summaryRow: { gap: 2 },
  footer: { flexDirection: "row", gap: 10, marginTop: 30 },
  secondaryButton: { flex: 0.7 },
  primaryButton: { flex: 1.5 },
});
