import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MissionCard } from "@/components/MissionCard";
import { PixelMascot } from "@/components/PixelMascot";
import { TaskCard } from "@/components/TaskCard";
import { TaskEditor, type TaskEditorValue } from "@/components/TaskEditor";
import { QuickCaptureSheet } from "@/components/evolution/QuickCaptureSheet";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { DashboardCardId, Task } from "@/types";
import { formatLongDate, localDateKey } from "@/utils/dates";

export { RouteErrorBoundary as ErrorBoundary };

export default function TodayScreen() {
  const { data, colors, toggleTask, toggleMission, addTask, updateTask, deleteTask, postponeTask, proposeReplan, confirmReplan, cancelReplan, dismissWarnings } = useNexus();
  const plan = data.activePlan;
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [replanOpen, setReplanOpen] = useState(false);
  const [replanLoading, setReplanLoading] = useState(false);
  const [replanDecisions, setReplanDecisions] = useState<Record<string, "keep" | "postpone" | "remove">>({});
  const cardConfig = data.preferences.commandCenter.cards;
  const visible = (id: DashboardCardId) => cardConfig.find((card) => card.id === id)?.visible ?? true;
  const ordered = [...cardConfig].filter((item) => item.visible);

  const stats = useMemo(() => {
    const total = plan?.tasks.length ?? 0;
    const completed = plan?.tasks.filter((task) => task.completed).length ?? 0;
    const xp = (plan?.tasks.filter((task) => task.completed).reduce((sum, task) => sum + task.xp, 0) ?? 0) + (plan?.mainMission.completed ? plan.mainMission.xp : 0);
    const focusSeconds = data.progress.focusSessions.filter((session) => localDateKey(new Date(session.completedAt), data.profile?.timezone) === plan?.date).reduce((sum, session) => sum + (session.totalFocusSeconds ?? session.elapsedSeconds), 0);
    return { total, completed, xp, focusMinutes: Math.floor(focusSeconds / 60), percentage: total ? Math.round((completed / total) * 100) : 0 };
  }, [data.profile?.timezone, data.progress.focusSessions, plan]);

  if (!plan || !data.profile) return <Screen scroll={false}><View style={styles.empty}><PixelMascot state="warning" size={72} /><NexusText variant="title">Nenhum plano ativo</NexusText><NexusText secondary style={styles.center}>Seu perfil está seguro. Volte ao início para preparar a missão.</NexusText><NexusButton label="Voltar ao início" onPress={() => router.replace("/")} /></View></Screen>;

  const saveTask = (value: TaskEditorValue) => editingTask ? updateTask(editingTask.id, value) : addTask(value);
  const openReplan = async () => { setReplanLoading(true); const proposal = await proposeReplan({ energy: data.profile?.energyLevel ?? "media", remainingMinutes: Math.max(20, data.profile?.availableMinutes ?? 60) }); setReplanLoading(false); if (proposal) { setReplanDecisions(Object.fromEntries(proposal.pendingTaskIds.map((id) => [id, "keep"]))); setReplanOpen(true); } };

  const renderCard = (id: DashboardCardId) => {
    if (id === "mission") return <MissionCard key={id} mission={plan.mainMission} onToggle={toggleMission} />;
    if (id === "tasks") return <View key={id} style={styles.section}><View style={styles.sectionHeader}><View><NexusText variant="title">Tarefas de hoje</NexusText><NexusText variant="caption" secondary>{stats.completed} de {stats.total} concluídas</NexusText></View><Pressable onPress={() => { setEditingTask(undefined); setEditorOpen(true); }} style={[styles.addButton, { borderColor: `${colors.primary}55`, backgroundColor: `${colors.primary}18` }]}><NexusText variant="title" color={colors.primarySoft}>＋</NexusText></Pressable></View><View style={styles.taskList}>{plan.tasks.map((task) => <TaskCard key={task.id} task={task} onToggle={() => toggleTask(task.id)} onEdit={() => { setEditingTask(task); setEditorOpen(true); }} onPostpone={() => setPostponeTarget(task)} onDelete={() => setDeleteTarget(task)} />)}</View></View>;
    if (id === "progress") return <Card key={id} style={styles.progressCard}><View style={styles.sectionHeader}><View><NexusText variant="mono" color={colors.primarySoft}>EXECUÇÃO DIÁRIA</NexusText><NexusText variant="display">{stats.percentage}%</NexusText></View><NexusText variant="caption" secondary>{plan.totalEstimatedMinutes} min planejados</NexusText></View><ProgressBar progress={stats.percentage / 100} color={stats.percentage >= 70 ? colors.success : colors.primary} height={9} /><View style={styles.metrics}><Metric label="Concluídas" value={`${stats.completed}/${stats.total}`} /><Metric label="XP hoje" value={String(stats.xp)} /><Metric label="Foco" value={`${stats.focusMinutes}m`} /></View></Card>;
    if (id === "focus") return <ActionCard key={id} title="Focus OS" subtitle={data.activeFocus ? `${Math.ceil(data.activeFocus.remainingSeconds / 60)} min restantes` : "Proteja um bloco de execução"} icon="◎" onPress={() => router.push("/(tabs)/focus")} />;
    if (id === "operation") { const operation = data.operations.find((item) => item.status === "ativa"); return <ActionCard key={id} title={operation ? `OPERAÇÃO: ${operation.title}` : "Modo Operação"} subtitle={operation ? `${operation.progress}% • risco ${operation.risk}` : "Transforme uma meta em campanha"} icon="◈" onPress={() => router.push("/operations")} />; }
    if (id === "professor") return <ActionCard key={id} title="Professor Nexus" subtitle={data.professor.enabled ? `${data.professor.masteryScore}% de domínio • ${data.professor.learningGoal ?? "trilha ativa"}` : "Crie uma trilha para dominar um assunto"} icon="✦" onPress={() => router.push("/professor")} />;
    if (id === "weekly") return <ActionCard key={id} title="Planejamento semanal" subtitle="Capacidade, prazos e sobrecarga em sete dias" icon="▦" onPress={() => router.push("/weekly-planner")} />;
    if (id === "quickCapture") return <ActionCard key={id} title="Captura rápida" subtitle="Escreva do seu jeito. O Nexus organiza antes de salvar." icon="＋" onPress={() => setCaptureOpen(true)} />;
    if (id === "mascot") return <Card key={id} style={styles.mascotCard}><PixelMascot state={stats.percentage === 100 ? "celebrating" : plan.source === "offline" ? "sleeping" : "idle"} size={62} /><View style={styles.flex}><NexusText variant="title">Mascote nível {data.progress.mascotLevel}</NexusText><NexusText secondary>{stats.percentage === 100 ? "O dia foi amassado com elegância." : plan.source === "offline" ? "Modo offline. A cobrinha está de plantão mesmo sonolenta." : "Pronto para o próximo bloco."}</NexusText></View></Card>;
    return null;
  };

  return (
    <>
      <Screen>
        <View style={styles.header}>
          <View style={styles.brandRow}><PixelMascot state={stats.percentage === 100 ? "celebrating" : plan.source === "offline" ? "sleeping" : "idle"} size={48} /><View style={styles.flex}><View style={styles.onlineRow}><View style={[styles.onlineDot, { backgroundColor: plan.source === "ai" ? colors.success : colors.warning }]} /><NexusText variant="mono" color={plan.source === "ai" ? colors.success : colors.warning}>{plan.source === "ai" ? "NEXUS ONLINE" : "MODO LOCAL"}</NexusText></View><NexusText variant="title">Fala, {data.profile.nickname}.</NexusText></View><Pressable onPress={() => router.push("/command-center")} style={[styles.commandButton, { borderColor: colors.border }]}><NexusText color={colors.primarySoft}>⚙</NexusText></Pressable></View>
          <NexusText variant="caption" secondary>{formatLongDate(plan.date)} • {data.preferences.commandCenter.preset.replaceAll("-", " ")}</NexusText>
        </View>

        {data.corruptionWarnings.length ? <Card style={[styles.warningCard, { borderColor: `${colors.warning}55` }]}><View style={styles.flex}><NexusText variant="subtitle" color={colors.warning}>Recuperação concluída</NexusText><NexusText variant="caption" secondary>{data.corruptionWarnings[0]}</NexusText></View><Pressable onPress={dismissWarnings} style={styles.commandButton}><NexusText>×</NexusText></Pressable></Card> : null}
        {plan.warning ? <View style={[styles.notice, { borderColor: `${colors.warning}44`, backgroundColor: `${colors.warning}10` }]}><NexusText variant="caption" color={colors.warning}>⚠ {plan.warning}</NexusText></View> : null}

        <View style={[styles.commandGrid, data.preferences.commandCenter.density === "compacta" && styles.compactGrid]}>{ordered.map((card) => renderCard(card.id))}</View>

        <View style={styles.quickDock}>
          <NexusButton label="Capturar" icon="＋" variant="secondary" compact onPress={() => setCaptureOpen(true)} />
          <NexusButton label="Foco" icon="◎" variant="secondary" compact onPress={() => router.push("/(tabs)/focus")} />
          <NexusButton label="Nexus" icon="✦" variant="secondary" compact onPress={() => router.push("/(tabs)/brain")} />
          <NexusButton label="Replanejar" icon="↻" compact loading={replanLoading} onPress={() => void openReplan()} />
        </View>
      </Screen>

      <TaskEditor visible={editorOpen} task={editingTask} onSave={saveTask} onClose={() => setEditorOpen(false)} />
      <QuickCaptureSheet visible={captureOpen} onClose={() => setCaptureOpen(false)} />
      <ConfirmDialog visible={Boolean(deleteTarget)} title="Excluir esta tarefa?" message="Se ela já estiver concluída, o XP concedido será removido." confirmLabel="Excluir" destructive onCancel={() => setDeleteTarget(null)} onConfirm={() => { if (deleteTarget) deleteTask(deleteTarget.id); setDeleteTarget(null); }} />
      <ConfirmDialog visible={Boolean(postponeTarget)} title="Deixar para o próximo plano?" message="A tarefa sairá de hoje e será carregada para o próximo planejamento sem duplicação." confirmLabel="Adiar tarefa" onCancel={() => setPostponeTarget(null)} onConfirm={() => { if (postponeTarget) postponeTask(postponeTarget.id); setPostponeTarget(null); }} />
      <Modal visible={replanOpen && Boolean(data.pendingReplan)} transparent animationType="fade" onRequestClose={() => { cancelReplan(); setReplanOpen(false); }}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}><Card elevated style={styles.replanCard}><NexusText variant="mono" color={colors.primarySoft}>PRÉVIA SEGURA</NexusText><NexusText variant="title">Um dia mais executável</NexusText><NexusText secondary>{data.pendingReplan?.reason}</NexusText><View style={styles.replanMetrics}><Metric label="Antes" value={`${data.pendingReplan?.previousMinutes ?? 0}m`} /><Metric label="Depois" value={`${data.pendingReplan?.proposedMinutes ?? 0}m`} /><Metric label="Preservadas" value={String(data.pendingReplan?.preservedTaskIds.length ?? 0)} /></View><Card style={{ gap: 8 }}><NexusText variant="subtitle">Nova missão essencial</NexusText><NexusText>{data.pendingReplan?.newMainMission.title}</NexusText><NexusText variant="caption" secondary>{data.pendingReplan?.impact}</NexusText></Card><NexusText variant="caption" secondary>Tarefas concluídas, XP e histórico ficam intactos. Escolha o destino de cada pendência.</NexusText>
          <View style={styles.pendingList}>{data.pendingReplan?.pendingTaskIds.map((taskId) => { const task = plan.tasks.find((item) => item.id === taskId); if (!task) return null; const decision = replanDecisions[taskId] ?? "keep"; return <Card key={taskId} style={styles.pendingCard}><NexusText variant="subtitle">{task.title}</NexusText><View style={styles.decisionRow}>{([ ["keep","Manter"], ["postpone","Adiar"], ["remove","Remover"] ] as const).map(([value,label]) => <Pressable key={value} onPress={() => setReplanDecisions((current) => ({ ...current, [taskId]: value }))} style={[styles.decision, { borderColor: decision === value ? colors.primary : colors.border, backgroundColor: decision === value ? `${colors.primary}18` : colors.surfaceAlt }]}><NexusText variant="caption" color={value === "remove" ? colors.danger : colors.text}>{label}</NexusText></Pressable>)}</View></Card>; })}</View>
          <View style={styles.modalActions}><NexusButton label="Cancelar" variant="ghost" onPress={() => { cancelReplan(); setReplanOpen(false); }} style={styles.flex} /><NexusButton label="Confirmar plano" onPress={() => { confirmReplan(replanDecisions); setReplanOpen(false); }} style={styles.flex} /></View></Card></View>
      </Modal>
    </>
  );
}

function ActionCard({ title, subtitle, icon, onPress }: { title: string; subtitle: string; icon: string; onPress: () => void }) { const { colors } = useNexus(); return <Pressable onPress={onPress} style={({ pressed }) => [styles.actionCard, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.72 : 1 }]}><View style={[styles.actionIcon, { backgroundColor: `${colors.primary}18` }]}><NexusText variant="title" color={colors.primarySoft}>{icon}</NexusText></View><View style={styles.flex}><NexusText variant="subtitle">{title}</NexusText><NexusText variant="caption" secondary>{subtitle}</NexusText></View><NexusText secondary>›</NexusText></Pressable>; }
function Metric({ label, value }: { label: string; value: string }) { return <View style={styles.metric}><NexusText variant="title">{value}</NexusText><NexusText variant="caption" secondary>{label}</NexusText></View>; }

const styles = StyleSheet.create({
  flex: { flex: 1 }, header: { gap: 6, marginBottom: 8 }, brandRow: { flexDirection: "row", alignItems: "center", gap: 12 }, onlineRow: { flexDirection: "row", alignItems: "center", gap: 7 }, onlineDot: { width: 7, height: 7, borderRadius: 4 }, commandButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 14, alignItems: "center", justifyContent: "center" }, warningCard: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 10 }, notice: { marginTop: 12, borderRadius: 13, borderWidth: 1, padding: 11 }, commandGrid: { marginTop: 20, gap: 15 }, compactGrid: { gap: 9 }, section: { gap: 12 }, sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, addButton: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: "center", justifyContent: "center" }, taskList: { gap: 11 }, progressCard: { gap: 15 }, metrics: { flexDirection: "row", justifyContent: "space-between", gap: 8 }, metric: { flex: 1, alignItems: "center", gap: 2 }, actionCard: { minHeight: 88, borderRadius: 20, borderWidth: 1, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }, actionIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" }, mascotCard: { flexDirection: "row", alignItems: "center", gap: 14 }, quickDock: { marginTop: 22, marginBottom: 8, flexDirection: "row", flexWrap: "wrap", gap: 8 }, empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }, center: { textAlign: "center" }, overlay: { flex: 1, justifyContent: "center", padding: 14 }, replanCard: { width: "100%", maxWidth: 640, alignSelf: "center", gap: 14 }, replanMetrics: { flexDirection: "row", gap: 8 }, pendingList: { gap: 8 }, pendingCard: { gap: 9 }, decisionRow: { flexDirection: "row", gap: 7 }, decision: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" }, modalActions: { flexDirection: "row", gap: 10 },
});
