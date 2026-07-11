import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MissionCard } from "@/components/MissionCard";
import { PixelMascot } from "@/components/PixelMascot";
import { QuickCapture } from "@/components/QuickCapture";
import { TaskCard } from "@/components/TaskCard";
import { TaskEditor, type TaskEditorValue } from "@/components/TaskEditor";
import { AttributeBar } from "@/components/AttributeBar";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { DEFAULT_COMMAND_CENTER } from "@/constants/defaults";
import type { DashboardCard, DashboardDensity, DashboardMode, Task } from "@/types";
import { deepTitle } from "@/utils/attributes";
import { calculateLevel } from "@/utils/levels";
import { formatLongDate, localDateKey } from "@/utils/dates";
import { radii } from "@/theme/theme";

export { RouteErrorBoundary as ErrorBoundary };

// Card spacing by density
const DENSITY_GAP: Record<DashboardDensity, number> = {
  compact: 10,
  normal: 18,
  comfortable: 26,
};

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
  const cc = data.commandCenter ?? DEFAULT_COMMAND_CENTER;
  const [editorOpen, setEditorOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<Task | null>(null);
  const [replanOpen, setReplanOpen] = useState(false);
  const [ccEditorOpen, setCcEditorOpen] = useState(false);

  const stats = useMemo(() => {
    const total = plan?.tasks.length ?? 0;
    const completed = plan?.tasks.filter((task) => task.completed).length ?? 0;
    const xp = (plan?.tasks.filter((task) => task.completed).reduce((sum, task) => sum + task.xp, 0) ?? 0) +
      (plan?.mainMission.completed ? plan.mainMission.xp : 0);
    const focusSeconds = data.progress.focusSessions
      .filter((session) => localDateKey(new Date(session.completedAt), data.profile?.timezone) === plan?.date)
      .reduce((sum, session) => sum + session.elapsedSeconds, 0);
    return { total, completed, xp, focusMinutes: Math.floor(focusSeconds / 60), percentage: total ? Math.round((completed / total) * 100) : 0 };
  }, [data.profile?.timezone, data.progress.focusSessions, plan]);

  const level = calculateLevel(data.progress.totalXp);
  const title = deepTitle(data.progress.totalXp, data.progress.currentStreak);

  const gap = DENSITY_GAP[cc.density];
  const isGamer = cc.mode === "gamer";
  const isMinimalist = cc.mode === "minimalist";

  const isHidden = (card: DashboardCard) => cc.hiddenCards.includes(card);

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

  const handleCapture = (result: import("@/types").QuickCaptureResult) => {
    addTask({
      title: result.title,
      description: result.description,
      category: result.category,
      priority: result.priority,
      estimatedMinutes: result.estimatedMinutes,
      recurring: false,
    });
  };

  // Render each card by type
  const renderCard = (card: DashboardCard) => {
    if (isHidden(card)) return null;

    switch (card) {
      case "mission":
        return (
          <View key="mission" style={{ marginTop: gap }}>
            <MissionCard mission={plan.mainMission} onToggle={toggleMission} />
          </View>
        );

      case "tasks":
        return (
          <View key="tasks" style={{ marginTop: gap, gap: 13 }}>
            <View style={styles.sectionHeader}>
              <View>
                <NexusText variant="title">Tarefas de hoje</NexusText>
                <NexusText variant="caption" secondary>{stats.completed} de {stats.total} concluídas</NexusText>
              </View>
              <View style={styles.taskActions}>
                {/* Quick Capture button */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Captura rápida"
                  onPress={() => setCaptureOpen(true)}
                  style={[styles.iconBtn, { backgroundColor: `${colors.warning}15`, borderColor: `${colors.warning}40` }]}
                >
                  <NexusText color={colors.warning}>✦</NexusText>
                </Pressable>
                {/* Add task button */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar tarefa"
                  accessibilityState={{ disabled: plan.tasks.length >= 5 }}
                  disabled={plan.tasks.length >= 5}
                  onPress={() => { setEditingTask(undefined); setEditorOpen(true); }}
                  style={[styles.iconBtn, { backgroundColor: `${colors.primary}20`, borderColor: `${colors.primary}55`, opacity: plan.tasks.length >= 5 ? 0.35 : 1 }]}
                >
                  <NexusText variant="title" color={colors.primarySoft}>＋</NexusText>
                </Pressable>
              </View>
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
        );

      case "progress":
        return (
          <Card key="progress" style={[styles.progressCard, { marginTop: gap }]}>
            <View style={styles.sectionHeader}>
              <View>
                <NexusText variant="mono" color={isGamer ? colors.success : colors.primarySoft}>
                  {isGamer ? "// EXECUÇÃO DIÁRIA" : "EXECUÇÃO DIÁRIA"}
                </NexusText>
                <NexusText variant="display">{stats.percentage}%</NexusText>
              </View>
              <NexusText variant="caption" secondary>{plan.totalEstimatedMinutes} min planejados</NexusText>
            </View>
            <ProgressBar
              progress={stats.percentage / 100}
              color={stats.percentage >= 70 ? colors.success : colors.primary}
              height={9}
            />
            <View style={styles.metrics}>
              <Metric label="Concluídas" value={`${stats.completed}/${stats.total}`} />
              <Metric label="XP hoje" value={String(stats.xp)} />
              <Metric label="Foco" value={`${stats.focusMinutes}m`} />
            </View>
          </Card>
        );

      case "streak":
        if (isMinimalist) return null;
        return (
          <Card key="streak" style={[styles.streakCard, { marginTop: gap }]}>
            <View style={styles.streakRow}>
              <View>
                <NexusText color={colors.warning} variant="display">♨ {data.progress.currentStreak}</NexusText>
                <NexusText variant="caption" secondary>Sequência atual</NexusText>
              </View>
              <View>
                <NexusText variant="title" color={colors.primarySoft}>Nv. {level.level}</NexusText>
                <NexusText variant="caption" secondary color={colors.textSecondary}>{title}</NexusText>
              </View>
              <View>
                <NexusText variant="title">{data.progress.totalXp}</NexusText>
                <NexusText variant="caption" secondary>XP total</NexusText>
              </View>
            </View>
          </Card>
        );

      case "attributes":
        if (isMinimalist) return null;
        const topAttrs = [...(data.progress.attributes ?? [])].sort((a, b) => b.value - a.value).slice(0, 2);
        return (
          <Card key="attributes" style={{ marginTop: gap, gap: 12 }}>
            <NexusText variant="mono" color={colors.primarySoft}>ATRIBUTOS</NexusText>
            {topAttrs.map((attr) => (
              <AttributeBar key={attr.type} attribute={attr} compact />
            ))}
          </Card>
        );

      case "quickActions":
        return (
          <View key="quickActions" style={{ marginTop: gap, gap: 13 }}>
            {!isMinimalist ? <NexusText variant="title">Ações rápidas</NexusText> : null}
            <View style={styles.quickGrid}>
              <QuickAction
                icon="◎"
                label="Iniciar foco"
                onPress={() => router.push({ pathname: "/(tabs)/focus", params: { taskId: plan.tasks.find((task) => !task.completed)?.id ?? "" } })}
              />
              <QuickAction
                icon="✦"
                label="Captura rápida"
                onPress={() => setCaptureOpen(true)}
              />
              <QuickAction
                icon="↻"
                label="Replanejar"
                onPress={() => setReplanOpen(true)}
              />
              <QuickAction
                icon="⬡"
                label="Nexus Brain"
                onPress={() => router.push("/(tabs)/nexus")}
              />
            </View>
          </View>
        );

      case "focusMessage":
        if (isMinimalist) return null;
        return (
          <Card
            key="focusMessage"
            style={[styles.focusMessage, { backgroundColor: `${colors.primary}0E`, marginTop: gap }]}
          >
            <NexusText variant="mono" color={colors.primarySoft}>ORDEM DO NEXUS</NexusText>
            <NexusText variant="subtitle">"{plan.focusMessage}"</NexusText>
            <NexusText variant="caption" secondary>Evite: {plan.avoidToday.join(" • ")}</NexusText>
          </Card>
        );

      case "brain":
        return null; // Brain is a separate tab

      default:
        return null;
    }
  };

  // Get ordered cards (use defaults if not set)
  const orderedCards: DashboardCard[] = cc.cardOrder.length > 0
    ? cc.cardOrder
    : DEFAULT_COMMAND_CENTER.cardOrder;

  return (
    <>
      <Screen>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <PixelMascot
              state={plan.source === "offline" ? "sleeping" : stats.percentage === 100 ? "celebrating" : "idle"}
              size={48}
            />
            <View style={styles.flex}>
              <View style={styles.onlineRow}>
                <View style={[styles.onlineDot, { backgroundColor: plan.source === "ai" ? colors.success : colors.warning }]} />
                <NexusText variant="mono" color={plan.source === "ai" ? colors.success : colors.warning}>
                  {plan.source === "ai" ? "NEXUS ONLINE" : "PLANO OFFLINE"}
                </NexusText>
              </View>
              <NexusText variant="title">Fala, {data.profile.nickname}.</NexusText>
            </View>
            <View style={styles.rightActions}>
              {/* Command Center toggle */}
              <Pressable
                onPress={() => setCcEditorOpen(!ccEditorOpen)}
                accessibilityRole="button"
                accessibilityLabel="Configurar painel"
                style={[styles.ccBtn, { backgroundColor: ccEditorOpen ? `${colors.primary}25` : colors.surfaceAlt, borderColor: colors.border }]}
              >
                <NexusText variant="caption" color={ccEditorOpen ? colors.primarySoft : colors.textSecondary}>⚙</NexusText>
              </Pressable>
              <View style={[styles.streak, { backgroundColor: colors.surfaceAlt }]}>
                <NexusText color={colors.warning}>♨</NexusText>
                <NexusText variant="subtitle">{data.progress.currentStreak}</NexusText>
              </View>
            </View>
          </View>
          <NexusText variant="caption" secondary>{formatLongDate(plan.date)}</NexusText>
        </View>

        {/* Command Center Editor (inline) */}
        {ccEditorOpen ? (
          <CommandCenterEditor onClose={() => setCcEditorOpen(false)} />
        ) : null}

        {/* Corruption warnings */}
        {data.corruptionWarnings.length > 0 ? (
          <Card style={[styles.warningCard, { borderColor: `${colors.warning}55`, marginTop: 14 }]}>
            <View style={styles.warningText}>
              <NexusText variant="subtitle" color={colors.warning}>Recuperação concluída</NexusText>
              <NexusText variant="caption" secondary>{data.corruptionWarnings[0]}</NexusText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={dismissWarnings} style={styles.closeButton}>
              <NexusText>×</NexusText>
            </Pressable>
          </Card>
        ) : null}

        {/* Plan warning */}
        {plan.warning ? (
          <View style={[styles.sourceNotice, { backgroundColor: `${colors.warning}12`, borderColor: `${colors.warning}44` }]}>
            <NexusText variant="caption" color={colors.warning}>⚠ {plan.warning}</NexusText>
          </View>
        ) : null}

        {/* Render cards in order */}
        {orderedCards.map(renderCard)}

        {/* Spacer */}
        <View style={{ height: 8 }} />
      </Screen>

      <TaskEditor visible={editorOpen} task={editingTask} onSave={saveTask} onClose={() => setEditorOpen(false)} />
      <QuickCapture visible={captureOpen} onClose={() => setCaptureOpen(false)} onAdd={handleCapture} />
      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Excluir esta tarefa?"
        message="Se ela já estiver concluída, o XP concedido será removido."
        confirmLabel="Excluir"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => { if (deleteTarget) deleteTask(deleteTarget.id); setDeleteTarget(null); }}
      />
      <ConfirmDialog
        visible={Boolean(postponeTarget)}
        title="Deixar para o próximo plano?"
        message="A tarefa sairá de hoje e será carregada para o próximo planejamento sem duplicação."
        confirmLabel="Adiar tarefa"
        onCancel={() => setPostponeTarget(null)}
        onConfirm={() => { if (postponeTarget) postponeTask(postponeTarget.id); setPostponeTarget(null); }}
      />
      <ConfirmDialog
        visible={replanOpen}
        title="Substituir o plano atual?"
        message="As tarefas concluídas continuarão no histórico e o XP já conquistado será preservado."
        confirmLabel="Replanejar"
        onCancel={() => setReplanOpen(false)}
        onConfirm={() => { setReplanOpen(false); router.push("/loading-plan"); void replanDay(); }}
      />
    </>
  );
}

// ── Command Center Editor ────────────────────────────────────────────────────
function CommandCenterEditor({ onClose }: { onClose: () => void }) {
  const { data, colors, updateCommandCenter } = useNexus();
  const cc = data.commandCenter ?? DEFAULT_COMMAND_CENTER;

  return (
    <Card style={[styles.ccEditor, { borderColor: `${colors.primary}40` }]}>
      <View style={styles.sectionHeader}>
        <NexusText variant="mono" color={colors.primarySoft}>COMMAND CENTER</NexusText>
        <Pressable onPress={onClose} style={styles.ccClose}><NexusText color={colors.textSecondary}>✕</NexusText></Pressable>
      </View>

      <View style={styles.ccRow}>
        <NexusText variant="caption" secondary>Modo</NexusText>
        <View style={styles.ccChips}>
          {(["default", "minimalist", "gamer", "productivity"] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => updateCommandCenter({ mode: m })}
              style={[styles.ccChip, { backgroundColor: cc.mode === m ? `${colors.primary}20` : colors.surfaceAlt, borderColor: cc.mode === m ? colors.primary : colors.border }]}
            >
              <NexusText variant="caption" color={cc.mode === m ? colors.primarySoft : colors.textSecondary}>
                {{ default: "Padrão", minimalist: "Minimalista", gamer: "Gamer", productivity: "Produtiv." }[m]}
              </NexusText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.ccRow}>
        <NexusText variant="caption" secondary>Densidade</NexusText>
        <View style={styles.ccChips}>
          {(["compact", "normal", "comfortable"] as const).map((d) => (
            <Pressable
              key={d}
              onPress={() => updateCommandCenter({ density: d })}
              style={[styles.ccChip, { backgroundColor: cc.density === d ? `${colors.primary}20` : colors.surfaceAlt, borderColor: cc.density === d ? colors.primary : colors.border }]}
            >
              <NexusText variant="caption" color={cc.density === d ? colors.primarySoft : colors.textSecondary}>
                {{ compact: "Compacto", normal: "Normal", comfortable: "Espaçoso" }[d]}
              </NexusText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.ccRow}>
        <NexusText variant="caption" secondary>Cards visíveis</NexusText>
        <View style={styles.ccChips}>
          {(["streak", "attributes", "focusMessage", "quickActions"] as const).map((card) => {
            const hidden = cc.hiddenCards.includes(card);
            const toggle = () => updateCommandCenter({
              hiddenCards: hidden
                ? cc.hiddenCards.filter((c) => c !== card)
                : [...cc.hiddenCards, card],
            });
            return (
              <Pressable key={card} onPress={toggle} style={[styles.ccChip, { backgroundColor: !hidden ? `${colors.primary}20` : colors.surfaceAlt, borderColor: !hidden ? colors.primary : colors.border }]}>
                <NexusText variant="caption" color={!hidden ? colors.primarySoft : colors.textSecondary}>
                  {{ streak: "Streak", attributes: "Atributos", focusMessage: "Mensagem", quickActions: "Ações" }[card]}
                </NexusText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Card>
  );
}

function QuickAction({ icon, label, onPress, disabled = false }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useNexus();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quickAction, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.38 : pressed ? 0.72 : 1 }]}
    >
      <View style={[styles.quickIcon, { backgroundColor: `${colors.primary}18` }]}>
        <NexusText variant="title" color={colors.primarySoft}>{icon}</NexusText>
      </View>
      <NexusText variant="caption">{label}</NexusText>
    </Pressable>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <NexusText variant="title">{value}</NexusText>
      <NexusText variant="caption" secondary>{label}</NexusText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: 6, marginBottom: 4 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  onlineRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  onlineDot: { width: 7, height: 7, borderRadius: 4 },
  rightActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  streak: { minWidth: 54, height: 42, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  ccBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  warningCard: { flexDirection: "row", alignItems: "center", gap: 10 },
  warningText: { flex: 1, gap: 3 },
  closeButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  sourceNotice: { marginTop: 12, borderRadius: 13, borderWidth: 1, padding: 11 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  taskActions: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 46, height: 46, borderRadius: 15, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  taskList: { gap: 11 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickAction: { width: "48%", minHeight: 90, flexGrow: 1, borderRadius: 18, borderWidth: 1, padding: 13, justifyContent: "space-between", gap: 8 },
  quickIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  progressCard: { gap: 15 },
  metrics: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metric: { flex: 1, alignItems: "center", gap: 2 },
  streakCard: { gap: 4 },
  streakRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  focusMessage: { marginBottom: 8, gap: 10 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  center: { textAlign: "center" },
  // Command Center Editor
  ccEditor: { marginTop: 12, gap: 14, borderWidth: 1 },
  ccRow: { gap: 8 },
  ccChips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  ccChip: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5 },
  ccClose: { width: 30, height: 30, alignItems: "center", justifyContent: "center" },
});
