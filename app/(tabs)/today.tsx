import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MissionCard } from "@/components/MissionCard";
import { PixelMascot } from "@/components/PixelMascot";
import { TaskCard } from "@/components/TaskCard";
import { TaskEditor, type TaskEditorValue } from "@/components/TaskEditor";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { Task } from "@/types";
import { formatLongDate, localDateKey } from "@/utils/dates";

export { RouteErrorBoundary as ErrorBoundary };

export default function TodayScreen() {
  const {
    data,
    colors,
    toggleTask,
    toggleMission,
    addTask,
    updateTask,
    deleteTask,
    postponeTask,
    replanDay,
    dismissWarnings,
  } = useNexus();
  const plan = data.activePlan;
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [replanOpen, setReplanOpen] = useState(false);

  const stats = useMemo(() => {
    const total = plan?.tasks.length ?? 0;
    const completed = plan?.tasks.filter((task) => task.completed).length ?? 0;
    const xp = (plan?.tasks.filter((task) => task.completed).reduce((sum, task) => sum + task.xp, 0) ?? 0) + (plan?.mainMission.completed ? plan.mainMission.xp : 0);
    const focusSeconds = data.progress.focusSessions
      .filter((session) => localDateKey(new Date(session.completedAt), data.profile?.timezone) === plan?.date)
      .reduce((sum, session) => sum + session.elapsedSeconds, 0);
    return { total, completed, xp, focusMinutes: Math.floor(focusSeconds / 60), percentage: total ? Math.round((completed / total) * 100) : 0 };
  }, [data.profile?.timezone, data.progress.focusSessions, plan]);

  if (!plan || !data.profile) {
    return (
      <Screen scroll={false}>
        <View style={styles.empty}>
          <PixelMascot state="warning" size={72} />
          <NexusText variant="title">Nenhum plano ativo</NexusText>
          <NexusText secondary style={styles.center}>Seu perfil está seguro. Volte ao início para preparar a missão de hoje.</NexusText>
          <NexusButton label="Voltar ao início" onPress={() => router.replace("/")} />
        </View>
      </Screen>
    );
  }

  const saveTask = (value: TaskEditorValue) => {
    if (editingTask) updateTask(editingTask.id, value);
    else addTask(value);
  };

  return (
    <>
      <Screen>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <PixelMascot state={plan.source === "offline" ? "sleeping" : stats.percentage === 100 ? "celebrating" : "idle"} size={48} />
            <View style={styles.flex}>
              <View style={styles.onlineRow}>
                <View style={[styles.onlineDot, { backgroundColor: plan.source === "ai" ? colors.success : colors.warning }]} />
                <NexusText variant="mono" color={plan.source === "ai" ? colors.success : colors.warning}>{plan.source === "ai" ? "NEXUS ONLINE" : "PLANO OFFLINE"}</NexusText>
              </View>
              <NexusText variant="title">Fala, {data.profile.nickname}.</NexusText>
            </View>
            <View style={styles.streak}>
              <NexusText color={colors.warning}>♨</NexusText>
              <NexusText variant="subtitle">{data.progress.currentStreak}</NexusText>
            </View>
          </View>
          <NexusText variant="caption" secondary>{formatLongDate(plan.date)}</NexusText>
        </View>

        {data.corruptionWarnings.length > 0 ? (
          <Card style={[styles.warningCard, { borderColor: `${colors.warning}55` }]}>
            <View style={styles.warningText}>
              <NexusText variant="subtitle" color={colors.warning}>Recuperação concluída</NexusText>
              <NexusText variant="caption" secondary>{data.corruptionWarnings[0]}</NexusText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={dismissWarnings} style={styles.closeButton}><NexusText>×</NexusText></Pressable>
          </Card>
        ) : null}

        {plan.warning ? (
          <View style={[styles.sourceNotice, { backgroundColor: `${colors.warning}12`, borderColor: `${colors.warning}44` }]}>
            <NexusText variant="caption" color={colors.warning}>⚠ {plan.warning}</NexusText>
          </View>
        ) : null}

        <View style={styles.section}>
          <MissionCard mission={plan.mainMission} onToggle={toggleMission} />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <NexusText variant="title">Tarefas de hoje</NexusText>
              <NexusText variant="caption" secondary>{stats.completed} de {stats.total} concluídas</NexusText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Adicionar tarefa" accessibilityState={{ disabled: plan.tasks.length >= 5 }} disabled={plan.tasks.length >= 5} onPress={() => { setEditingTask(undefined); setEditorOpen(true); }} style={[styles.addButton, { backgroundColor: `${colors.primary}20`, borderColor: `${colors.primary}55`, opacity: plan.tasks.length >= 5 ? 0.35 : 1 }]}>
              <NexusText variant="title" color={colors.primarySoft}>＋</NexusText>
            </Pressable>
          </View>
          <View style={styles.taskList}>
            {plan.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onToggle={() => toggleTask(task.id)}
                onEdit={() => { setEditingTask(task); setEditorOpen(true); }}
                onPostpone={() => setPostponeTarget(task)}
                onDelete={() => setDeleteTarget(task)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <NexusText variant="title">Ações rápidas</NexusText>
          <View style={styles.quickGrid}>
            <QuickAction icon="◎" label="Iniciar foco" onPress={() => router.push({ pathname: "/(tabs)/focus", params: { taskId: plan.tasks.find((task) => !task.completed)?.id ?? "" } })} />
            <QuickAction icon="＋" label={plan.tasks.length >= 5 ? "Limite atingido" : "Adicionar tarefa"} disabled={plan.tasks.length >= 5} onPress={() => { setEditingTask(undefined); setEditorOpen(true); }} />
            <QuickAction icon="↻" label="Replanejar dia" onPress={() => setReplanOpen(true)} />
            <QuickAction icon="▥" label="Ver progresso" onPress={() => router.push("/(tabs)/progress")} />
          </View>
        </View>

        <View style={styles.section}>
          <Card style={styles.progressCard}>
            <View style={styles.sectionHeader}>
              <View>
                <NexusText variant="mono" color={colors.primarySoft}>EXECUÇÃO DIÁRIA</NexusText>
                <NexusText variant="display">{stats.percentage}%</NexusText>
              </View>
              <NexusText variant="caption" secondary>{plan.totalEstimatedMinutes} min planejados</NexusText>
            </View>
            <ProgressBar progress={stats.percentage / 100} color={stats.percentage >= 70 ? colors.success : colors.primary} height={9} />
            <View style={styles.metrics}>
              <Metric label="Concluídas" value={`${stats.completed}/${stats.total}`} />
              <Metric label="XP hoje" value={String(stats.xp)} />
              <Metric label="Foco" value={`${stats.focusMinutes}m`} />
            </View>
          </Card>
        </View>

        <Card style={[styles.focusMessage, { backgroundColor: `${colors.primary}0E` }]}>
          <NexusText variant="mono" color={colors.primarySoft}>ORDEM DO NEXUS</NexusText>
          <NexusText variant="subtitle">“{plan.focusMessage}”</NexusText>
          <NexusText variant="caption" secondary>Evite: {plan.avoidToday.join(" • ")}</NexusText>
        </Card>
      </Screen>

      <TaskEditor visible={editorOpen} task={editingTask} onSave={saveTask} onClose={() => setEditorOpen(false)} />
      <ConfirmDialog visible={Boolean(deleteTarget)} title="Excluir esta tarefa?" message="Se ela já estiver concluída, o XP concedido será removido." confirmLabel="Excluir" destructive onCancel={() => setDeleteTarget(null)} onConfirm={() => { if (deleteTarget) deleteTask(deleteTarget.id); setDeleteTarget(null); }} />
      <ConfirmDialog visible={Boolean(postponeTarget)} title="Deixar para o próximo plano?" message="A tarefa sairá de hoje e será carregada para o próximo planejamento sem duplicação." confirmLabel="Adiar tarefa" onCancel={() => setPostponeTarget(null)} onConfirm={() => { if (postponeTarget) postponeTask(postponeTarget.id); setPostponeTarget(null); }} />
      <ConfirmDialog visible={replanOpen} title="Substituir o plano atual?" message="As tarefas concluídas continuarão no histórico e o XP já conquistado será preservado." confirmLabel="Replanejar" onCancel={() => setReplanOpen(false)} onConfirm={() => { setReplanOpen(false); router.push("/loading-plan"); void replanDay(); }} />
    </>
  );
}

function QuickAction({ icon, label, onPress, disabled = false }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useNexus();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.quickAction, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.38 : pressed ? 0.72 : 1 }]}>
      <View style={[styles.quickIcon, { backgroundColor: `${colors.primary}18` }]}><NexusText variant="title" color={colors.primarySoft}>{icon}</NexusText></View>
      <NexusText variant="caption">{label}</NexusText>
    </Pressable>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><NexusText variant="title">{value}</NexusText><NexusText variant="caption" secondary>{label}</NexusText></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: 6, marginBottom: 8 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  onlineDot: { width: 7, height: 7, borderRadius: 4 },
  streak: { minWidth: 54, height: 42, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  warningCard: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  warningText: { flex: 1, gap: 3 },
  closeButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  sourceNotice: { marginTop: 12, borderRadius: 13, borderWidth: 1, padding: 11 },
  section: { marginTop: 25, gap: 13 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  addButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  taskList: { gap: 11 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickAction: { width: "48%", minHeight: 96, flexGrow: 1, borderRadius: 18, borderWidth: 1, padding: 13, justifyContent: "space-between", gap: 8 },
  quickIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  progressCard: { gap: 15 },
  metrics: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metric: { flex: 1, alignItems: "center", gap: 2 },
  focusMessage: { marginTop: 25, marginBottom: 8, gap: 10 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  center: { textAlign: "center" },
});
