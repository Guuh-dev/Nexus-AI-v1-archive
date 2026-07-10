import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from "react-native";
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
import { CATEGORIES, type Category, type Profile, type Weekday } from "@/types";

export { RouteErrorBoundary as ErrorBoundary };

const DAY_LABELS: { value: Weekday; label: string }[] = [
  { value: 0, label: "D" }, { value: 1, label: "S" }, { value: 2, label: "T" }, { value: 3, label: "Q" },
  { value: 4, label: "Q" }, { value: 5, label: "S" }, { value: 6, label: "S" },
];

const CATEGORY_LABELS: Record<Category, string> = {
  desenvolvimento: "Desenvolvimento",
  estudos: "Estudos",
  dinheiro: "Dinheiro",
  saude: "Saúde",
  organizacao: "Organização",
  pessoal: "Pessoal",
};

type FormState = {
  name: string;
  nickname: string;
  timezone: string;
  mainGoal: string;
  goalReason: string;
  deadline: string;
  availableMinutes: string;
  activeDays: Weekday[];
  schedule: string;
  focusPeriod: Profile["focusPeriod"];
  skillLevel: Profile["skillLevel"];
  energyLevel: Profile["energyLevel"];
  priorities: Category[];
  maxDailyTasks: number;
  intensity: Profile["intensity"];
  assistantTone: Profile["assistantTone"];
};

export default function Onboarding() {
  const { data, colors, updateOnboardingDraft, completeOnboarding, planGenerating } = useNexus();
  const defaults = useMemo(() => createProfileDefaults(), []);
  const draft = data.onboardingDraft;
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>({
    name: draft.name ?? "",
    nickname: draft.nickname ?? "",
    timezone: draft.timezone ?? defaults.timezone ?? "America/Sao_Paulo",
    mainGoal: draft.mainGoal ?? "",
    goalReason: draft.goalReason ?? "",
    deadline: draft.deadline ?? "",
    availableMinutes: String(draft.availableMinutes ?? defaults.availableMinutes ?? 120),
    activeDays: draft.activeDays ?? defaults.activeDays ?? [1, 2, 3, 4, 5, 6],
    schedule: draft.schedule ?? "",
    focusPeriod: draft.focusPeriod ?? defaults.focusPeriod ?? "tarde",
    skillLevel: draft.skillLevel ?? defaults.skillLevel ?? "iniciante",
    energyLevel: draft.energyLevel ?? defaults.energyLevel ?? "media",
    priorities: draft.priorities ?? defaults.priorities ?? ["dinheiro", "desenvolvimento", "estudos"],
    maxDailyTasks: draft.maxDailyTasks ?? defaults.maxDailyTasks ?? 4,
    intensity: draft.intensity ?? defaults.intensity ?? "equilibrado",
    assistantTone: draft.assistantTone ?? defaults.assistantTone ?? "treinador",
  });

  const patch = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    const draftValue = key === "availableMinutes" ? Number(value) || undefined : value;
    updateOnboardingDraft({ [key]: draftValue } as Partial<Profile>);
    setError("");
  };

  const validateStep = (): boolean => {
    if (step === 0 && (form.name.trim().length < 2 || form.nickname.trim().length < 1)) {
      setError("Preencha seu nome e como o Nexus deve chamar você.");
      return false;
    }
    if (step === 1 && (form.mainGoal.trim().length < 10 || form.goalReason.trim().length < 3)) {
      setError("Explique sua missão com pelo menos 10 caracteres e diga por que ela importa.");
      return false;
    }
    if (step === 1 && form.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(form.deadline)) {
      setError("Use a data no formato AAAA-MM-DD.");
      return false;
    }
    const minutes = Number(form.availableMinutes);
    if (step === 2 && (!Number.isFinite(minutes) || minutes < 15 || minutes > 720 || form.activeDays.length === 0)) {
      setError("Informe entre 15 e 720 minutos e selecione ao menos um dia.");
      return false;
    }
    if (step === 3 && form.priorities.length === 0) {
      setError("Escolha pelo menos uma prioridade.");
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
      createdAt: data.profile?.createdAt ?? now,
      updatedAt: now,
    };
    const parsed = profileSchema.safeParse(candidate);
    if (!parsed.success) {
      setError("Revise os campos destacados antes de gerar o plano.");
      return null;
    }
    return parsed.data;
  };

  const next = () => {
    if (!validateStep()) return;
    if (step < 3) return setStep((current) => current + 1);
    const profile = buildProfile();
    if (!profile || planGenerating) return;
    router.push("/loading-plan");
    void completeOnboarding(profile);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <View style={styles.header}>
          <PixelMascot state={step === 3 ? "celebrating" : "idle"} size={54} />
          <View style={styles.headerText}>
            <NexusText variant="mono" color={colors.primarySoft}>CONFIGURAÇÃO {step + 1}/4</NexusText>
            <NexusText variant="title">{["Sua identidade", "Sua grande missão", "Sua realidade", "Prioridades de execução"][step]}</NexusText>
          </View>
        </View>
        <ProgressBar progress={(step + 1) / 4} />
        <View style={styles.intro}>
          <NexusText variant="display">{["Quem está no comando?", "O que vai mudar seu jogo?", "Sem fantasia. Como é seu dia?", "Configure seu modo Nexus."][step]}</NexusText>
          <NexusText secondary>{[
            "Esses dados ficam no seu dispositivo e personalizam todas as missões.",
            "Quanto mais concreta a meta, mais útil será a missão criada para hoje.",
            "O Nexus precisa caber na vida real para não virar mais uma lista abandonada.",
            "Você poderá alterar tudo depois no perfil.",
          ][step]}</NexusText>
        </View>

        <View style={styles.form}>
          {step === 0 ? (
            <>
              <Field label="Nome" value={form.name} onChangeText={(value) => patch("name", value)} placeholder="Gustavo Araújo" maxLength={80} autoComplete="name" />
              <Field label="Como quer ser chamado?" value={form.nickname} onChangeText={(value) => patch("nickname", value)} placeholder="Gusta" maxLength={40} />
              <Field label="Fuso horário detectado" value={form.timezone} onChangeText={(value) => patch("timezone", value)} editable={false} hint="Usado para trocar o plano no momento certo." />
            </>
          ) : null}

          {step === 1 ? (
            <>
              <Field label="Grande missão" value={form.mainGoal} onChangeText={(value) => patch("mainGoal", value)} multiline maxLength={600} placeholder="Conseguir meu primeiro freelance, sair da limitação do celular e escalar..." />
              <Field label="Por que isso importa?" value={form.goalReason} onChangeText={(value) => patch("goalReason", value)} multiline maxLength={600} placeholder="O que muda quando você conseguir?" />
              <Field label="Prazo opcional" value={form.deadline} onChangeText={(value) => patch("deadline", value)} placeholder="2026-12-31" maxLength={10} hint="Formato: AAAA-MM-DD" />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Field label="Minutos disponíveis por dia" value={form.availableMinutes} onChangeText={(value) => patch("availableMinutes", value)} keyboardType="number-pad" maxLength={3} />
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
                        onPress={() => patch("activeDays", selected ? form.activeDays.filter((item) => item !== day.value) : [...form.activeDays, day.value].sort())}
                        style={[styles.day, { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.border }]}
                      >
                        <NexusText variant="caption" color={selected ? "#FFFFFF" : colors.text}>{day.label}</NexusText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <Field label="Escola, trabalho ou rotina" value={form.schedule} onChangeText={(value) => patch("schedule", value)} multiline maxLength={600} placeholder="Estudo das 7h às 12h30; curso quinta..." />
              <ChoiceGroup title="Melhor período" options={[['manha','Manhã'],['tarde','Tarde'],['noite','Noite'],['flexivel','Flexível']]} value={form.focusPeriod} onChange={(value) => patch("focusPeriod", value as Profile["focusPeriod"])} />
              <ChoiceGroup title="Nível atual" options={[['iniciante','Iniciante'],['intermediario','Intermediário'],['avancado','Avançado']]} value={form.skillLevel} onChange={(value) => patch("skillLevel", value as Profile["skillLevel"])} />
              <ChoiceGroup title="Energia comum" options={[['baixa','Baixa'],['media','Média'],['alta','Alta']]} value={form.energyLevel} onChange={(value) => patch("energyLevel", value as Profile["energyLevel"])} />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <View style={styles.group}>
                <NexusText variant="caption" secondary>Áreas prioritárias</NexusText>
                <View style={styles.chips}>
                  {CATEGORIES.map((category) => {
                    const selected = form.priorities.includes(category);
                    return <ChoiceChip key={category} label={CATEGORY_LABELS[category]} selected={selected} onPress={() => patch("priorities", selected ? form.priorities.filter((item) => item !== category) : [...form.priorities, category])} />;
                  })}
                </View>
              </View>
              <ChoiceGroup title="Máximo de tarefas" options={[[2,'2'],[3,'3'],[4,'4'],[5,'5']]} value={form.maxDailyTasks} onChange={(value) => patch("maxDailyTasks", Number(value))} />
              <ChoiceGroup title="Intensidade" options={[['leve','Leve'],['equilibrado','Equilibrado'],['intenso','Intenso']]} value={form.intensity} onChange={(value) => patch("intensity", value as Profile["intensity"])} />
              <ChoiceGroup title="Tom do Nexus" options={[['direto','Direto'],['parceiro','Parceiro'],['treinador','Treinador']]} value={form.assistantTone} onChange={(value) => patch("assistantTone", value as Profile["assistantTone"])} />
            </>
          ) : null}

          {error ? <NexusText color={colors.danger} variant="caption">{error}</NexusText> : null}
        </View>

        <View style={styles.footer}>
          {step > 0 ? <NexusButton label="Voltar" variant="ghost" onPress={() => { setError(""); setStep((current) => current - 1); }} style={styles.secondaryButton} /> : null}
          <NexusButton label={step === 3 ? "Gerar meu primeiro plano" : "Continuar"} onPress={next} loading={planGenerating} style={styles.primaryButton} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function ChoiceGroup({ title, options, value, onChange }: { title: string; options: (readonly [string | number, string])[]; value: string | number; onChange: (value: string | number) => void }) {
  return (
    <View style={styles.group}>
      <NexusText variant="caption" secondary>{title}</NexusText>
      <View style={styles.chips}>{options.map(([optionValue, label]) => <ChoiceChip key={String(optionValue)} label={label} selected={value === optionValue} onPress={() => onChange(optionValue)} />)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 14 },
  headerText: { flex: 1, gap: 2 },
  intro: { gap: 10, marginTop: 28, marginBottom: 24 },
  form: { gap: 18 },
  group: { gap: 9 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dayRow: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  day: { width: 42, height: 42, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  footer: { flexDirection: "row", gap: 10, marginTop: 30 },
  secondaryButton: { flex: 0.7 },
  primaryButton: { flex: 1.5 },
});
