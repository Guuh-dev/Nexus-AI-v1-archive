import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { Tabs, useLocalSearchParams } from "expo-router";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PixelMascot } from "@/components/PixelMascot";
import { ProgressRing } from "@/components/ProgressRing";
import { Card } from "@/components/ui/Card";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Field } from "@/components/ui/Field";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { FocusSession } from "@/types";
import { focusXpForSeconds } from "@/utils/levels";
import { createId } from "@/utils/ids";

export { RouteErrorBoundary as ErrorBoundary };

type TimerStatus = "idle" | "running" | "paused" | "completed";

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export default function FocusScreen() {
  const params = useLocalSearchParams<{ taskId?: string }>();
  const { data, colors, finishFocusSession } = useNexus();
  const tasks = useMemo(() => data.activePlan?.tasks ?? [], [data.activePlan?.tasks]);
  const initialId = typeof params.taskId === "string" ? params.taskId : undefined;
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>(initialId || tasks.find((task) => !task.completed)?.id);
  const [duration, setDuration] = useState(25);
  const [customDuration, setCustomDuration] = useState("25");
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [elapsedBase, setElapsedBase] = useState(0);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(Date.now());
  const [cancelOpen, setCancelOpen] = useState(false);
  const sessionStartedAt = useRef<string | null>(null);
  const saved = useRef(false);

  const active = status === "running" || status === "paused";
  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const totalSeconds = duration * 60;
  const elapsed = Math.min(totalSeconds, elapsedBase + (runStartedAt ? Math.floor((tick - runStartedAt) / 1000) : 0));
  const remaining = Math.max(0, totalSeconds - elapsed);

  useEffect(() => {
    if (status !== "running") return;
    const interval = setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    if (status === "running" && elapsed >= totalSeconds) {
      setElapsedBase(totalSeconds);
      setRunStartedAt(null);
      setStatus("completed");
    }
  }, [elapsed, status, totalSeconds]);

  useEffect(() => {
    if (!active) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setCancelOpen(true);
      return true;
    });
    return () => subscription.remove();
  }, [active]);

  const start = () => {
    const parsed = Math.max(5, Math.min(180, Number(customDuration) || duration));
    setDuration(parsed);
    setElapsedBase(0);
    setTick(Date.now());
    setRunStartedAt(Date.now());
    sessionStartedAt.current = new Date().toISOString();
    saved.current = false;
    setStatus("running");
  };

  const pause = () => {
    setElapsedBase(elapsed);
    setRunStartedAt(null);
    setStatus("paused");
  };

  const resume = () => {
    setTick(Date.now());
    setRunStartedAt(Date.now());
    setStatus("running");
  };

  const finish = () => {
    setElapsedBase(elapsed);
    setRunStartedAt(null);
    setStatus("completed");
  };

  const saveSession = (markTaskComplete: boolean) => {
    if (saved.current) return;
    saved.current = true;
    const session: FocusSession = {
      id: createId("focus"),
      ...(selectedTask ? { taskId: selectedTask.id } : {}),
      taskTitle: selectedTask?.title ?? "Sessão de foco livre",
      plannedMinutes: duration,
      elapsedSeconds: elapsedBase,
      xp: focusXpForSeconds(elapsedBase),
      status: "completed",
      startedAt: sessionStartedAt.current ?? new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    finishFocusSession(session, markTaskComplete);
    setStatus("idle");
    setElapsedBase(0);
    sessionStartedAt.current = null;
  };

  const cancel = () => {
    if (elapsed > 0) {
      const session: FocusSession = {
        id: createId("focus-cancelled"),
        ...(selectedTask ? { taskId: selectedTask.id } : {}),
        taskTitle: selectedTask?.title ?? "Sessão de foco livre",
        plannedMinutes: duration,
        elapsedSeconds: elapsed,
        xp: 0,
        status: "cancelled",
        startedAt: sessionStartedAt.current ?? new Date().toISOString(),
        completedAt: new Date().toISOString(),
      };
      finishFocusSession(session, false);
    }
    setCancelOpen(false);
    setStatus("idle");
    setElapsedBase(0);
    setRunStartedAt(null);
    sessionStartedAt.current = null;
  };

  const taskOptions = useMemo(() => tasks.filter((task) => !task.completed), [tasks]);

  return (
    <>
      <Tabs.Screen options={{ tabBarStyle: active ? { display: "none" } : {} }} />
      <Screen scroll={!active}>
        {status === "idle" ? (
          <View style={styles.setup}>
            <View style={styles.header}>
              <View>
                <NexusText variant="mono" color={colors.primarySoft}>MODO FOCO</NexusText>
                <NexusText variant="display">Trave no próximo bloco.</NexusText>
              </View>
              <PixelMascot state="idle" size={54} />
            </View>
            <NexusText secondary>Escolha uma tarefa. Durante a sessão, a navegação fica escondida para reduzir distrações.</NexusText>

            <View style={styles.section}>
              <NexusText variant="title">Tarefa selecionada</NexusText>
              <View style={styles.taskOptions}>
                {taskOptions.length ? taskOptions.map((task) => (
                  <Pressable
                    key={task.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: selectedTaskId === task.id }}
                    onPress={() => setSelectedTaskId(task.id)}
                    style={[styles.taskOption, { backgroundColor: selectedTaskId === task.id ? `${colors.primary}20` : colors.surface, borderColor: selectedTaskId === task.id ? colors.primary : colors.border }]}
                  >
                    <View style={[styles.radio, { borderColor: selectedTaskId === task.id ? colors.primary : colors.borderStrong }]}>{selectedTaskId === task.id ? <View style={[styles.radioFill, { backgroundColor: colors.primary }]} /> : null}</View>
                    <View style={styles.flex}><NexusText variant="subtitle">{task.title}</NexusText><NexusText variant="caption" secondary>{task.estimatedMinutes} min • {task.xp} XP</NexusText></View>
                  </Pressable>
                )) : (
                  <Card><NexusText secondary>Todas as tarefas foram concluídas. Você ainda pode iniciar uma sessão livre.</NexusText></Card>
                )}
                <ChoiceChip label="Sessão livre" selected={!selectedTaskId} onPress={() => setSelectedTaskId(undefined)} />
              </View>
            </View>

            <View style={styles.section}>
              <NexusText variant="title">Duração</NexusText>
              <View style={styles.chips}>{[15, 25, 45, 60].map((minutes) => <ChoiceChip key={minutes} label={`${minutes} min`} selected={duration === minutes} onPress={() => { setDuration(minutes); setCustomDuration(String(minutes)); }} />)}</View>
              <Field label="Duração personalizada" value={customDuration} onChangeText={setCustomDuration} keyboardType="number-pad" maxLength={3} hint="Entre 5 e 180 minutos." />
            </View>

            <Card style={[styles.readyCard, { backgroundColor: `${colors.primary}0F`, borderColor: `${colors.primary}40` }]}>
              <NexusText variant="mono" color={colors.primarySoft}>ALVO</NexusText>
              <NexusText variant="title">{selectedTask?.title ?? "Sessão de foco livre"}</NexusText>
              <NexusText secondary>{customDuration || duration} minutos. Uma coisa por vez.</NexusText>
            </Card>
            <NexusButton label="Iniciar foco" icon="◎" onPress={start} fullWidth />
          </View>
        ) : null}

        {active ? (
          <View style={styles.active}>
            <PixelMascot state={status === "paused" ? "sleeping" : "thinking"} size={58} />
            <NexusText variant="mono" color={status === "paused" ? colors.warning : colors.success}>{status === "paused" ? "FOCO PAUSADO" : "FOCO ATIVO"}</NexusText>
            <NexusText variant="title" style={styles.center} numberOfLines={2}>{selectedTask?.title ?? "Sessão de foco livre"}</NexusText>
            <ProgressRing progress={totalSeconds ? elapsed / totalSeconds : 0} size={220} strokeWidth={12} label={formatTime(remaining)} />
            <NexusText secondary>{Math.floor(elapsed / 60)} de {duration} minutos executados</NexusText>
            <View style={styles.timerActions}>
              {status === "running" ? <NexusButton label="Pausar" icon="Ⅱ" variant="secondary" onPress={pause} style={styles.flex} /> : <NexusButton label="Retomar" icon="▶" onPress={resume} style={styles.flex} />}
              <NexusButton label="Finalizar" icon="✓" variant="secondary" onPress={finish} style={styles.flex} />
            </View>
            <NexusButton label="Cancelar sessão" variant="ghost" onPress={() => setCancelOpen(true)} />
          </View>
        ) : null}

        {status === "completed" ? (
          <View style={styles.completed}>
            <View style={[styles.celebration, { backgroundColor: `${colors.success}16` }]}><PixelMascot state="celebrating" size={96} /></View>
            <NexusText variant="mono" color={colors.success}>SESSÃO CONCLUÍDA</NexusText>
            <NexusText variant="display" style={styles.center}>{formatTime(elapsedBase)} de execução.</NexusText>
            <NexusText secondary style={styles.center}>Você conquistou +{focusXpForSeconds(elapsedBase)} XP de foco.</NexusText>
            {selectedTask && !selectedTask.completed ? (
              <Card style={styles.completionCard}>
                <NexusText variant="subtitle">A tarefa também foi concluída?</NexusText>
                <NexusText variant="caption" secondary>{selectedTask.title}</NexusText>
                <View style={styles.timerActions}>
                  <NexusButton label="Ainda não" variant="ghost" onPress={() => saveSession(false)} style={styles.flex} />
                  <NexusButton label="Sim, concluir" onPress={() => saveSession(true)} style={styles.flex} />
                </View>
              </Card>
            ) : <NexusButton label="Salvar sessão" onPress={() => saveSession(false)} fullWidth />}
          </View>
        ) : null}
      </Screen>
      <ConfirmDialog visible={cancelOpen} title="Cancelar esta sessão?" message="O tempo executado será registrado sem XP. Sua tarefa não será alterada." confirmLabel="Cancelar sessão" destructive onCancel={() => setCancelOpen(false)} onConfirm={cancel} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  setup: { gap: 22 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 14 },
  section: { gap: 12 },
  taskOptions: { gap: 9 },
  taskOption: { minHeight: 72, padding: 13, borderRadius: 17, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioFill: { width: 10, height: 10, borderRadius: 5 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  readyCard: { gap: 8 },
  active: { flex: 1, minHeight: 670, alignItems: "center", justifyContent: "center", gap: 18 },
  center: { textAlign: "center" },
  timerActions: { width: "100%", flexDirection: "row", gap: 10 },
  completed: { flex: 1, minHeight: 650, alignItems: "center", justifyContent: "center", gap: 16 },
  celebration: { width: 160, height: 160, borderRadius: 80, alignItems: "center", justifyContent: "center" },
  completionCard: { width: "100%", gap: 13 },
});
