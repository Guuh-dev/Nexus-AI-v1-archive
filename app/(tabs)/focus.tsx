import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  Vibration,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { PixelMascot } from "@/components/PixelMascot";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { focusXpForSeconds } from "@/utils/levels";
import { createId } from "@/utils/ids";
import type { FocusMode, FocusRecovery } from "@/types";
import { radii } from "@/theme/theme";

export { RouteErrorBoundary as ErrorBoundary };

type TimerStatus = "idle" | "mode-select" | "running" | "break" | "paused" | "completed";

type FocusModeConfig = {
  id: FocusMode;
  label: string;
  description: string;
  workMinutes: number;
  breakMinutes: number;
  sessions?: number;
  icon: string;
};

const MODES: FocusModeConfig[] = [
  { id: "pomodoro_25_5", label: "Pomodoro", description: "25 min foco · 5 min pausa · clássico e comprovado", workMinutes: 25, breakMinutes: 5, sessions: 4, icon: "◉" },
  { id: "pomodoro_50_10", label: "Ultra Pomodoro", description: "50 min foco · 10 min pausa · para sessões profundas", workMinutes: 50, breakMinutes: 10, sessions: 2, icon: "◎" },
  { id: "flow", label: "Modo Flow", description: "Sessão aberta · sem interrupção · sem pausa forçada", workMinutes: 90, breakMinutes: 0, icon: "▶" },
  { id: "custom", label: "Personalizado", description: "Defina seu próprio tempo de foco", workMinutes: 45, breakMinutes: 10, icon: "⚙" },
];

function formatTime(secs: number): string {
  const m = Math.floor(Math.abs(secs) / 60).toString().padStart(2, "0");
  const s = (Math.abs(secs) % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function sessionTitle(mode: FocusModeConfig, pomodoroCount: number, sessionNumber: number): string {
  if (mode.id === "flow") return `Sessão Flow · ${pomodoroCount + 1}ª`;
  return `${mode.label} · ${pomodoroCount + 1}/${(mode.sessions ?? 1)}`;
}

export default function FocusScreen() {
  const params = useLocalSearchParams<{ taskId?: string }>();
  const { data, colors, finishFocusSession, saveFocusRecovery } = useNexus();
  const plan = data.activePlan;

  const [status, setStatus] = useState<TimerStatus>("idle");
  const [selectedMode, setSelectedMode] = useState<FocusModeConfig>(MODES[0]!);
  const [customMinutes, setCustomMinutes] = useState(45);
  const [customBreak, setCustomBreak] = useState(10);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>(params.taskId);
  const [intention, setIntention] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [breakElapsed, setBreakElapsed] = useState(0);
  const [pomodoroCount, setPomodoroCount] = useState(0);
  const [totalFocusSeconds, setTotalFocusSeconds] = useState(0);
  const [sessionId] = useState(() => createId("focus"));
  const [showTaskPicker, setShowTaskPicker] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [recoveryPrompt, setRecoveryPrompt] = useState<FocusRecovery | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<string>("");

  const modeConfig = selectedMode.id === "custom"
    ? { ...selectedMode, workMinutes: customMinutes, breakMinutes: customBreak }
    : selectedMode;

  const workSeconds = modeConfig.workMinutes * 60;
  const breakSeconds = modeConfig.breakMinutes * 60;
  const currentTarget = status === "break" ? breakSeconds : workSeconds;
  const currentElapsed = status === "break" ? breakElapsed : elapsed;
  const remaining = Math.max(0, currentTarget - currentElapsed);
  const progress = currentTarget > 0 ? Math.min(1, currentElapsed / currentTarget) : 0;

  const selectedTask = selectedTaskId ? plan?.tasks.find((t) => t.id === selectedTaskId) : undefined;

  // Check for recovery session on mount
  useEffect(() => {
    if (data.focusRecovery) setRecoveryPrompt(data.focusRecovery);
  }, [data.focusRecovery]);

  // Timer tick
  useEffect(() => {
    if (status !== "running" && status !== "break") {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      if (status === "running") {
        setElapsed((prev) => {
          const next = prev + 1;
          setTotalFocusSeconds((t) => t + 1);
          // Auto-transition to break when work session ends
          if (next >= workSeconds && modeConfig.id !== "flow" && breakSeconds > 0) {
            setStatus("break");
            setBreakElapsed(0);
            if (Platform.OS !== "web") Vibration.vibrate([0, 200, 100, 200]);
          }
          return next;
        });
      } else {
        setBreakElapsed((prev) => {
          const next = prev + 1;
          if (next >= breakSeconds) {
            setPomodoroCount((c) => c + 1);
            setElapsed(0);
            setBreakElapsed(0);
            setStatus("running");
            if (Platform.OS !== "web") Vibration.vibrate([0, 400]);
          }
          return next;
        });
      }
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [status, workSeconds, breakSeconds, modeConfig.id]);

  // BackHandler
  useEffect(() => {
    if (Platform.OS !== "android") return;
    if (status !== "running" && status !== "paused" && status !== "break") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handlePause();
      return true;
    });
    return () => sub.remove();
  }, [status]);

  // Save recovery when running
  useEffect(() => {
    if (status !== "running" && status !== "paused" && status !== "break") {
      saveFocusRecovery(undefined);
      return;
    }
    saveFocusRecovery({
      sessionId,
      taskId: selectedTaskId,
      taskTitle: selectedTask?.title ?? "Sessão de foco",
      mode: modeConfig.id,
      intention: intention || undefined,
      plannedMinutes: modeConfig.workMinutes,
      pomodoroCount,
      startedAt: startedAtRef.current,
      elapsedAtSave: elapsed,
      status: status === "break" ? "break" : status === "paused" ? "paused" : "running",
      breakElapsed,
      savedAt: new Date().toISOString(),
    });
  }, [status, elapsed, breakElapsed, pomodoroCount]);

  const handleStart = () => {
    startedAtRef.current = new Date().toISOString();
    setElapsed(0);
    setBreakElapsed(0);
    setPomodoroCount(0);
    setTotalFocusSeconds(0);
    setStatus("running");
  };

  const handlePause = () => setStatus((s) => s === "paused" ? "running" : "paused");

  const handleStop = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    const xp = focusXpForSeconds(totalFocusSeconds);
    const session = {
      id: sessionId,
      taskId: selectedTaskId,
      taskTitle: (selectedTask?.title ?? intention) || "Sessão de foco",
      plannedMinutes: modeConfig.workMinutes,
      elapsedSeconds: totalFocusSeconds,
      xp,
      status: "completed" as const,
      startedAt: startedAtRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    finishFocusSession(session, Boolean(selectedTaskId && selectedTask && !selectedTask.completed && totalFocusSeconds >= workSeconds * 0.8));
    setStatus("completed");
    saveFocusRecovery(undefined);
  };

  const handleRestart = () => {
    setStatus("idle");
    setElapsed(0);
    setBreakElapsed(0);
    setPomodoroCount(0);
    setTotalFocusSeconds(0);
  };

  const restoreSession = (recovery: FocusRecovery) => {
    setSelectedMode(MODES.find((m) => m.id === recovery.mode) ?? MODES[0]!);
    setSelectedTaskId(recovery.taskId);
    setIntention(recovery.intention ?? "");
    setPomodoroCount(recovery.pomodoroCount);
    setElapsed(recovery.elapsedAtSave);
    setBreakElapsed(recovery.breakElapsed);
    // Restore total accumulated focus time so XP and thresholds are correct
    setTotalFocusSeconds(recovery.elapsedAtSave);
    startedAtRef.current = recovery.startedAt;
    setStatus(recovery.status === "break" ? "break" : "paused");
    setRecoveryPrompt(null);
  };

  const totalFocusMinutesLogged = Math.floor(data.progress.focusSessions.filter((s) => s.status === "completed").reduce((sum, s) => sum + s.elapsedSeconds, 0) / 60);
  const todaySessions = data.progress.focusSessions.filter(
    (s) => s.status === "completed" && s.completedAt.slice(0, 10) === new Date().toISOString().slice(0, 10),
  );

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <NexusText variant="mono" color={colors.primarySoft}>FOCUS OS</NexusText>
        <NexusText variant="display">
          {status === "idle" || status === "mode-select"
            ? "Centro de foco"
            : status === "completed"
              ? "Sessão concluída"
              : status === "break"
                ? "Pausa ativa"
                : status === "paused"
                  ? "Sessão em pausa"
                  : sessionTitle(modeConfig, pomodoroCount, 1)}
        </NexusText>
      </View>

      {/* Recovery prompt */}
      {recoveryPrompt && status === "idle" ? (
        <Card style={[styles.recoveryCard, { borderColor: `${colors.warning}55` }]}>
          <NexusText variant="mono" color={colors.warning}>SESSÃO INTERROMPIDA DETECTADA</NexusText>
          <NexusText variant="subtitle">{recoveryPrompt.taskTitle}</NexusText>
          <NexusText secondary variant="caption">
            {recoveryPrompt.mode.replace(/_/g, " ")} · {formatTime(recoveryPrompt.elapsedAtSave)} registrados
          </NexusText>
          <View style={styles.recoveryActions}>
            <NexusButton label="Retomar sessão" onPress={() => restoreSession(recoveryPrompt)} style={styles.flex} />
            <NexusButton label="Descartar" variant="ghost" onPress={() => { setRecoveryPrompt(null); saveFocusRecovery(undefined); }} style={styles.flex} />
          </View>
        </Card>
      ) : null}

      {/* IDLE / MODE SELECT */}
      {(status === "idle" || status === "mode-select") ? (
        <>
          {/* Mode selection */}
          <View style={styles.section}>
            <NexusText variant="title">Escolha o modo</NexusText>
            <View style={styles.modeGrid}>
              {MODES.map((mode) => (
                <Pressable
                  key={mode.id}
                  onPress={() => { setSelectedMode(mode as FocusModeConfig); if (mode.id === "custom") setShowCustom(true); }}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: selectedMode.id === mode.id ? `${colors.primary}15` : colors.surface,
                      borderColor: selectedMode.id === mode.id ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View style={[styles.modeIcon, { backgroundColor: `${colors.primary}10` }]}>
                    <NexusText color={colors.primarySoft}>{mode.icon}</NexusText>
                  </View>
                  <NexusText variant="subtitle">{mode.label}</NexusText>
                  <NexusText variant="caption" secondary>{mode.description}</NexusText>
                  <NexusText variant="mono" color={colors.primarySoft}>{mode.workMinutes} min</NexusText>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Custom mode config */}
          {showCustom || selectedMode.id === "custom" ? (
            <Card style={styles.section}>
              <NexusText variant="title">Configurar modo personalizado</NexusText>
              <View style={styles.customRow}>
                <View style={styles.flex}>
                  <NexusText variant="caption" secondary>Tempo de foco (min)</NexusText>
                  <TextInput
                    keyboardType="number-pad"
                    value={String(customMinutes)}
                    onChangeText={(v) => setCustomMinutes(Math.min(240, Math.max(5, parseInt(v) || 5)))}
                    style={[styles.numInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                    maxLength={3}
                  />
                </View>
                <View style={styles.flex}>
                  <NexusText variant="caption" secondary>Pausa (min)</NexusText>
                  <TextInput
                    keyboardType="number-pad"
                    value={String(customBreak)}
                    onChangeText={(v) => setCustomBreak(Math.min(60, Math.max(0, parseInt(v) || 0)))}
                    style={[styles.numInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                    maxLength={2}
                  />
                </View>
              </View>
            </Card>
          ) : null}

          {/* Task picker */}
          <Card style={styles.section}>
            <View style={styles.taskRow}>
              <View style={styles.flex}>
                <NexusText variant="subtitle">Tarefa vinculada</NexusText>
                <NexusText variant="caption" secondary>
                  {selectedTask ? selectedTask.title : "Nenhuma — sessão livre"}
                </NexusText>
              </View>
              <NexusButton label={selectedTaskId ? "Trocar" : "Selecionar"} variant="secondary" compact onPress={() => setShowTaskPicker(true)} />
            </View>
          </Card>

          {/* Intention input */}
          <Card style={styles.section}>
            <NexusText variant="subtitle">Intenção da sessão</NexusText>
            <NexusText variant="caption" secondary>O que você vai concluir nesta sessão?</NexusText>
            <TextInput
              value={intention}
              onChangeText={setIntention}
              placeholder="Ex: Finalizar o relatório mensal..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.intentInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              maxLength={200}
            />
          </Card>

          <NexusButton label="▶  Iniciar sessão" onPress={handleStart} fullWidth style={styles.startBtn} />

          {/* Today's stats */}
          <Card style={styles.statsCard}>
            <NexusText variant="mono" color={colors.primarySoft}>HOJE</NexusText>
            <View style={styles.statsRow}>
              <Stat value={String(todaySessions.length)} label="Sessões" />
              <Stat value={`${Math.floor(todaySessions.reduce((s, sess) => s + sess.elapsedSeconds, 0) / 60)}m`} label="Foco" />
              <Stat value={String(todaySessions.reduce((s, sess) => s + sess.xp, 0))} label="XP" />
            </View>
            <NexusText variant="caption" secondary>Total acumulado: {totalFocusMinutesLogged} min</NexusText>
          </Card>

          {/* Session history */}
          {data.progress.focusSessions.length > 0 ? (
            <Card style={styles.section}>
              <NexusText variant="mono" color={colors.primarySoft}>HISTÓRICO RECENTE</NexusText>
              {data.progress.focusSessions.slice(-5).reverse().map((s) => (
                <View key={s.id} style={[styles.historyRow, { borderTopColor: colors.border }]}>
                  <View style={styles.flex}>
                    <NexusText variant="caption" numberOfLines={1}>{s.taskTitle}</NexusText>
                    <NexusText variant="caption" secondary>{new Date(s.completedAt).toLocaleDateString("pt-BR")}</NexusText>
                  </View>
                  <NexusText variant="caption" color={s.status === "completed" ? colors.success : colors.textSecondary}>
                    {Math.floor(s.elapsedSeconds / 60)}m · +{s.xp} XP
                  </NexusText>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      {/* RUNNING / PAUSED / BREAK */}
      {(status === "running" || status === "paused" || status === "break") ? (
        <View style={styles.timerSection}>
          <PixelMascot
            state={status === "paused" ? "warning" : status === "break" ? "celebrating" : "thinking"}
            size={88}
          />

          {status === "break" ? (
            <View style={[styles.breakBadge, { backgroundColor: `${colors.success}20`, borderColor: `${colors.success}44` }]}>
              <NexusText color={colors.success}>Pausa · {pomodoroCount + 1}ª pomodoro completo</NexusText>
            </View>
          ) : null}

          <NexusText variant="display" style={styles.timerDisplay} color={status === "break" ? colors.success : undefined}>
            {formatTime(remaining)}
          </NexusText>

          {intention ? (
            <NexusText secondary style={styles.center}>"{intention}"</NexusText>
          ) : null}

          {selectedTask ? (
            <View style={[styles.taskBadge, { backgroundColor: `${colors.primary}15` }]}>
              <NexusText variant="caption" color={colors.primarySoft} numberOfLines={1}>{selectedTask.title}</NexusText>
            </View>
          ) : null}

          <ProgressBar
            progress={progress}
            color={status === "break" ? colors.success : colors.primary}
            height={10}
            style={{ marginVertical: 10 }}
          />

          <View style={styles.timerActions}>
            <NexusButton
              label={status === "paused" ? "▶ Retomar" : "⏸ Pausar"}
              onPress={handlePause}
              variant="secondary"
              style={styles.flex}
            />
            <NexusButton label="■ Finalizar" onPress={handleStop} variant="danger" style={styles.flex} />
          </View>

          {/* Pomodoro progress dots */}
          {modeConfig.sessions && modeConfig.sessions > 1 ? (
            <View style={styles.pomoDots}>
              {Array.from({ length: modeConfig.sessions }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.pomoDot,
                    { backgroundColor: i < pomodoroCount ? colors.success : i === pomodoroCount ? colors.primary : colors.surfaceAlt },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* COMPLETED */}
      {status === "completed" ? (
        <View style={styles.completedSection}>
          <PixelMascot state="celebrating" size={96} />
          <NexusText variant="display" color={colors.success}>Sessão concluída</NexusText>
          <View style={[styles.summaryCard, { backgroundColor: `${colors.success}0E`, borderColor: `${colors.success}44` }]}>
            <NexusText variant="mono" color={colors.success}>RESUMO</NexusText>
            <View style={styles.statsRow}>
              <Stat value={formatTime(totalFocusSeconds)} label="Duração" />
              <Stat value={String(pomodoroCount + (elapsed > 0 ? 1 : 0))} label="Ciclos" />
              <Stat value={`+${focusXpForSeconds(totalFocusSeconds)}`} label="XP" />
            </View>
          </View>
          {intention ? (
            <NexusText secondary style={styles.center}>Intenção: "{intention}"</NexusText>
          ) : null}
          <View style={styles.completedActions}>
            <NexusButton label="Nova sessão" onPress={handleRestart} style={styles.flex} />
            <NexusButton label="Ir para hoje" variant="secondary" onPress={() => router.push("/(tabs)/today")} style={styles.flex} />
          </View>
        </View>
      ) : null}

      {/* Task picker modal */}
      <Modal visible={showTaskPicker} transparent animationType="slide" onRequestClose={() => setShowTaskPicker(false)}>
        <View style={styles.pickerOverlay}>
          <Pressable style={styles.pickerBackdrop} onPress={() => setShowTaskPicker(false)} />
          <View style={[styles.pickerSheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <NexusText variant="title">Vincular tarefa</NexusText>
            <Pressable
              onPress={() => { setSelectedTaskId(undefined); setShowTaskPicker(false); }}
              style={[styles.pickerItem, { borderColor: colors.border }]}
            >
              <NexusText secondary>Sessão livre (sem vínculo)</NexusText>
            </Pressable>
            {plan?.tasks.filter((t) => !t.completed).map((task) => (
              <Pressable
                key={task.id}
                onPress={() => { setSelectedTaskId(task.id); setShowTaskPicker(false); }}
                style={[styles.pickerItem, { borderColor: colors.border, backgroundColor: selectedTaskId === task.id ? `${colors.primary}10` : "transparent" }]}
              >
                <NexusText>{task.title}</NexusText>
                <NexusText variant="caption" secondary>{task.estimatedMinutes} min · +{task.xp} XP</NexusText>
              </Pressable>
            ))}
            <NexusButton label="Fechar" variant="ghost" onPress={() => setShowTaskPicker(false)} fullWidth />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useNexus();
  return (
    <View style={{ alignItems: "center", gap: 4 }}>
      <NexusText variant="title">{value}</NexusText>
      <NexusText variant="caption" secondary>{label}</NexusText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  header: { gap: 4, marginBottom: 20 },
  section: { marginBottom: 14 },
  modeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  modeCard: { width: "48%", flexGrow: 1, borderRadius: radii.large, borderWidth: 1, padding: 13, gap: 7 },
  modeIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  customRow: { flexDirection: "row", gap: 14, marginTop: 10 },
  numInput: { borderRadius: radii.medium, borderWidth: 1, padding: 12, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: 6 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  intentInput: { borderRadius: radii.medium, borderWidth: 1, padding: 12, fontSize: 15, marginTop: 8, minHeight: 60 },
  startBtn: { marginBottom: 14 },
  statsCard: { gap: 12, marginBottom: 14 },
  statsRow: { flexDirection: "row", justifyContent: "space-around", gap: 12 },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 10, marginTop: 10, borderTopWidth: 1 },
  timerSection: { flex: 1, alignItems: "center", gap: 20, paddingTop: 20 },
  breakBadge: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 7 },
  timerDisplay: { fontSize: 88, lineHeight: 96, fontWeight: "800", letterSpacing: -4, textAlign: "center" },
  taskBadge: { borderRadius: radii.pill, paddingHorizontal: 16, paddingVertical: 8, maxWidth: "90%" },
  timerActions: { flexDirection: "row", gap: 12, width: "100%", marginTop: 8 },
  pomoDots: { flexDirection: "row", gap: 10, marginTop: 4 },
  pomoDot: { width: 14, height: 14, borderRadius: 7 },
  completedSection: { flex: 1, alignItems: "center", gap: 20, paddingTop: 20 },
  summaryCard: { width: "100%", borderRadius: radii.large, borderWidth: 1, padding: 18, gap: 14 },
  completedActions: { flexDirection: "row", gap: 12, width: "100%", marginTop: 8 },
  pickerOverlay: { flex: 1, justifyContent: "flex-end" },
  pickerBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.6)" },
  pickerSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1, padding: 22, gap: 12, paddingBottom: 40 },
  pickerItem: { borderBottomWidth: 1, paddingVertical: 14, gap: 3 },
  recoveryCard: { marginBottom: 16, borderWidth: 1, gap: 10 },
  recoveryActions: { flexDirection: "row", gap: 10 },
});
