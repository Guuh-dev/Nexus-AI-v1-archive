import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { FocusMode } from "@/types";

export { RouteErrorBoundary as ErrorBoundary };

const MODES: Array<{ id: FocusMode; label: string; minutes: number; description: string }> = [
  { id: "pomodoro", label: "Pomodoro 25/5", minutes: 25, description: "Ritmo clássico e leve" },
  { id: "profundo", label: "Profundo 50/10", minutes: 50, description: "Trabalho sério sem maratona" },
  { id: "fluxo", label: "Fluxo livre", minutes: 90, description: "Sem interrupção obrigatória" },
  { id: "sprint", label: "Sprint curto", minutes: 12, description: "Para furar a inércia" },
  { id: "personalizado", label: "Personalizado", minutes: 35, description: "Você define o bloco" },
];
const SOUNDS = ["Nenhum", "Chuva", "Floresta", "Cafeteria", "Ruído marrom", "Ruído branco", "Minimalista"];

export default function FocusScreen() {
  const { data, colors, startFocus, pauseFocus, resumeFocus, cancelFocus, completeActiveFocus, updatePreferences } = useNexus();
  const [mode, setMode] = useState<FocusMode>("profundo");
  const [customMinutes, setCustomMinutes] = useState("35");
  const [taskId, setTaskId] = useState(data.activePlan?.tasks.find((task) => !task.completed)?.id ?? "");
  const [intention, setIntention] = useState("");
  const [goal, setGoal] = useState("");
  const [sound, setSound] = useState("Nenhum");
  const [reflection, setReflection] = useState("");
  const [markTask, setMarkTask] = useState(true);
  const [now, setNow] = useState(Date.now());

  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const selectedMode = MODES.find((item) => item.id === mode) ?? MODES[1]!;
  const selectedTask = data.activePlan?.tasks.find((task) => task.id === taskId);
  const active = data.activeFocus;
  const displayRemaining = useMemo(() => {
    if (!active) return 0;
    if (active.status === "paused") return active.remainingSeconds;
    const anchor = Date.parse(active.resumedAt ?? active.startedAt);
    const elapsed = Number.isFinite(anchor) ? Math.max(0, Math.floor((now - anchor) / 1000)) : 0;
    return Math.max(0, active.remainingSeconds - elapsed);
  }, [active, now]);
  const finished = Boolean(active && displayRemaining === 0);
  const format = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const begin = () => {
    const minutes = mode === "personalizado" ? Math.max(5, Math.min(240, Number(customMinutes) || 35)) : selectedMode.minutes;
    const title = selectedTask?.title ?? "Sessão livre";
    startFocus({ taskId: selectedTask?.id, taskTitle: title, category: selectedTask?.category, mode, intention: intention || `Avançar em ${title}`, measurableGoal: goal || "Terminar um resultado verificável", durationMinutes: minutes });
  };

  if (active) {
    const progress = active.durationSeconds ? 1 - displayRemaining / active.durationSeconds : 0;
    return (
      <Screen scroll={false}>
        <View style={styles.activeWrap}>
          <NexusText variant="mono" color={colors.primarySoft}>FOCUS OS • {active.mode.toUpperCase()}</NexusText>
          <NexusText variant="display" style={styles.timer}>{format(displayRemaining)}</NexusText>
          <ProgressBar progress={progress} height={10} color={finished ? colors.success : colors.primary} />
          <Card style={styles.sessionCard}>
            <NexusText variant="title">{active.taskTitle}</NexusText>
            <NexusText secondary>Intenção: {active.intention}</NexusText>
            <NexusText variant="caption" secondary>Meta: {active.measurableGoal}</NexusText>
            <View style={styles.metrics}><Metric label="Foco real" value={`${Math.floor((active.totalFocusSeconds + Math.max(0, active.remainingSeconds - displayRemaining)) / 60)}m`} /><Metric label="Interrupções" value={String(active.interruptions)} /><Metric label="Som" value={sound} /></View>
          </Card>
          {finished ? (
            <Card elevated style={styles.finishCard}>
              <NexusText variant="title">Bloco encerrado. O que aconteceu?</NexusText>
              <TextInput value={reflection} onChangeText={setReflection} multiline placeholder="Registre o resultado, dificuldade ou próximo passo" placeholderTextColor={colors.textSecondary} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
              <Pressable onPress={() => setMarkTask((value) => !value)} style={[styles.checkRow, { borderColor: colors.border }]}><View style={[styles.checkbox, { borderColor: markTask ? colors.success : colors.borderStrong, backgroundColor: markTask ? colors.success : "transparent" }]}><NexusText color={markTask ? "#07120B" : colors.text}>{markTask ? "✓" : ""}</NexusText></View><NexusText>Concluir a tarefa associada</NexusText></Pressable>
              <NexusButton label="Salvar sessão" onPress={() => completeActiveFocus(markTask, reflection)} />
            </Card>
          ) : (
            <View style={styles.controls}>
              {active.status === "running" ? <NexusButton label="Pausar" icon="Ⅱ" variant="secondary" onPress={pauseFocus} style={styles.flex} /> : <NexusButton label="Retomar" icon="▶" onPress={resumeFocus} style={styles.flex} />}
              <NexusButton label="Encerrar" variant="danger" onPress={cancelFocus} style={styles.flex} />
            </View>
          )}
          <NexusText variant="caption" secondary style={styles.center}>O timer usa o relógio real e se recupera ao reabrir o app.</NexusText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}><NexusText variant="mono" color={colors.primarySoft}>FOCUS OS</NexusText><NexusText variant="display">Entre com intenção. Saia com prova.</NexusText><NexusText secondary>Escolha o ritmo, ligue a sessão a uma tarefa e defina o resultado antes de começar.</NexusText></View>
      <View style={styles.section}><NexusText variant="title">Modo</NexusText><View style={styles.modeGrid}>{MODES.map((item) => <Pressable key={item.id} onPress={() => setMode(item.id)} style={[styles.modeCard, { backgroundColor: mode === item.id ? `${colors.primary}20` : colors.surface, borderColor: mode === item.id ? colors.primary : colors.border }]}><NexusText variant="subtitle">{item.label}</NexusText><NexusText variant="caption" secondary>{item.description}</NexusText></Pressable>)}</View></View>
      {mode === "personalizado" ? <Card><NexusText variant="caption" secondary>Duração em minutos</NexusText><TextInput value={customMinutes} onChangeText={setCustomMinutes} keyboardType="number-pad" maxLength={3} style={[styles.singleInput, { color: colors.text, borderColor: colors.border }]} /></Card> : null}
      <View style={styles.section}><NexusText variant="title">Associar à tarefa</NexusText><View style={styles.chips}><ChoiceChip label="Sessão livre" selected={!taskId} onPress={() => setTaskId("")} />{data.activePlan?.tasks.filter((task) => !task.completed).map((task) => <ChoiceChip key={task.id} label={task.title} selected={taskId === task.id} onPress={() => setTaskId(task.id)} />)}</View></View>
      <Card style={styles.form}><NexusText variant="caption" secondary>Intenção da sessão</NexusText><TextInput value={intention} onChangeText={setIntention} placeholder="Ex.: terminar a página inicial" placeholderTextColor={colors.textSecondary} style={[styles.singleInput, { color: colors.text, borderColor: colors.border }]} /><NexusText variant="caption" secondary>Objetivo mensurável</NexusText><TextInput value={goal} onChangeText={setGoal} placeholder="Ex.: publicar e testar em 2 telas" placeholderTextColor={colors.textSecondary} style={[styles.singleInput, { color: colors.text, borderColor: colors.border }]} /></Card>
      <View style={styles.section}><View style={styles.rowBetween}><NexusText variant="title">Ambiente</NexusText><Pressable onPress={() => updatePreferences({ ambientSoundsEnabled: !data.preferences.ambientSoundsEnabled })}><NexusText color={data.preferences.ambientSoundsEnabled ? colors.success : colors.textSecondary}>{data.preferences.ambientSoundsEnabled ? "Biblioteca ligada" : "Biblioteca desligada"}</NexusText></Pressable></View>{data.preferences.ambientSoundsEnabled ? <View style={styles.chips}>{SOUNDS.map((item) => <ChoiceChip key={item} label={item} selected={sound === item} onPress={() => setSound(item)} />)}</View> : <NexusText variant="caption" secondary>Os sons são opcionais e ficam isolados do funcionamento principal.</NexusText>}</View>
      <NexusButton label={`Começar ${mode === "personalizado" ? customMinutes : selectedMode.minutes} min`} icon="◎" onPress={begin} fullWidth />
      <View style={styles.section}><NexusText variant="title">Histórico recente</NexusText>{data.progress.focusSessions.slice(-5).reverse().map((session) => <Card key={session.id} style={styles.historyRow}><View style={styles.flex}><NexusText variant="subtitle">{session.taskTitle}</NexusText><NexusText variant="caption" secondary>{Math.floor((session.totalFocusSeconds ?? session.elapsedSeconds) / 60)} min • {session.mode ?? "foco"}</NexusText></View><NexusText color={colors.primarySoft}>+{session.xp} XP</NexusText></Card>)}</View>
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) { return <View style={styles.metric}><NexusText variant="subtitle">{value}</NexusText><NexusText variant="caption" secondary>{label}</NexusText></View>; }
const styles = StyleSheet.create({ flex: { flex: 1 }, header: { gap: 9 }, section: { marginTop: 24, gap: 12 }, modeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, modeCard: { width: "48%", minHeight: 92, flexGrow: 1, borderWidth: 1, borderRadius: 18, padding: 13, gap: 6 }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, form: { gap: 10 }, singleInput: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, fontSize: 16 }, activeWrap: { flex: 1, justifyContent: "center", gap: 20 }, timer: { fontSize: 74, lineHeight: 82, textAlign: "center", fontVariant: ["tabular-nums"] }, sessionCard: { gap: 10 }, metrics: { flexDirection: "row", gap: 8 }, metric: { flex: 1, alignItems: "center", gap: 3 }, controls: { flexDirection: "row", gap: 10 }, center: { textAlign: "center" }, finishCard: { gap: 12 }, input: { minHeight: 100, borderWidth: 1, borderRadius: 14, padding: 12, textAlignVertical: "top" }, checkRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 }, checkbox: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center" }, rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }, historyRow: { flexDirection: "row", alignItems: "center", gap: 12 } });
