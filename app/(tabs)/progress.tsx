import { StyleSheet, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { PixelMascot } from "@/components/PixelMascot";
import { ProgressRing } from "@/components/ProgressRing";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { categoryDistribution, weeklyStats } from "@/features/progress/stats";
import { useNexus } from "@/providers/NexusProvider";
import { formatShortDate } from "@/utils/dates";
import { calculateLevel } from "@/utils/levels";

export { RouteErrorBoundary as ErrorBoundary };

const CATEGORY_LABELS = { desenvolvimento: "Desenvolvimento", estudos: "Estudos", dinheiro: "Dinheiro", saude: "Saúde", organizacao: "Organização", pessoal: "Pessoal" } as const;

export default function ProgressScreen() {
  const { data, colors } = useNexus();
  const weekly = weeklyStats(data);
  const level = calculateLevel(data.progress.totalXp);
  const categories = categoryDistribution(data);
  const completedMissions = data.history.filter((day) => day.plan.mainMission.completed).slice(-5).reverse();

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.flex}>
          <NexusText variant="mono" color={colors.primarySoft}>TELEMETRIA</NexusText>
          <NexusText variant="display">Seu progresso real.</NexusText>
          <NexusText secondary>Número bonito sem execução é decoração. Aqui entra o que foi concluído.</NexusText>
        </View>
        <PixelMascot state={weekly.completion >= 70 ? "celebrating" : "idle"} size={58} />
      </View>

      <Card style={styles.levelCard}>
        <ProgressRing progress={level.progress} size={138} label={String(level.level)} />
        <View style={styles.levelInfo}>
          <NexusText variant="mono" color={colors.primarySoft}>NÍVEL {level.level}</NexusText>
          <NexusText variant="title">{level.title}</NexusText>
          <NexusText secondary>{data.progress.totalXp} XP total</NexusText>
          <ProgressBar progress={level.progress} />
          <NexusText variant="caption" secondary>{level.nextLevelXp - data.progress.totalXp} XP para o próximo nível</NexusText>
        </View>
      </Card>

      <View style={styles.metrics}>
        <Metric value={`${weekly.completion}%`} label="Conclusão semanal" />
        <Metric value={String(weekly.xp)} label="XP na semana" />
        <Metric value={`${weekly.focusMinutes}m`} label="Foco na semana" />
        <Metric value={`${weekly.daysCompleted}/7`} label="Dias completos" />
      </View>

      <View style={styles.section}>
        <NexusText variant="title">Últimos sete dias</NexusText>
        <Card style={styles.chart}>
          {weekly.days.map((day) => (
            <View key={day.date} style={styles.barColumn}>
              <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                <View style={[styles.barFill, { height: `${Math.max(4, day.percentage)}%`, backgroundColor: day.percentage >= 70 ? colors.success : colors.primary }]} />
              </View>
              <NexusText variant="caption" secondary>{formatShortDate(day.date).slice(0, 2)}</NexusText>
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.streakRow}>
        <Card style={styles.streakCard}>
          <NexusText color={colors.warning} variant="display">♨ {data.progress.currentStreak}</NexusText>
          <NexusText variant="caption" secondary>Sequência atual</NexusText>
        </Card>
        <Card style={styles.streakCard}>
          <NexusText variant="display">{data.progress.bestStreak}</NexusText>
          <NexusText variant="caption" secondary>Melhor sequência</NexusText>
        </Card>
      </View>

      <View style={styles.section}>
        <NexusText variant="title">Distribuição por categoria</NexusText>
        <Card style={styles.categoryCard}>
          {categories.length ? categories.map((item) => (
            <View key={item.category} style={styles.categoryRow}>
              <View style={styles.categoryTop}><NexusText variant="caption">{CATEGORY_LABELS[item.category]}</NexusText><NexusText variant="caption" secondary>{item.count} • {item.percentage}%</NexusText></View>
              <ProgressBar progress={item.percentage / 100} height={6} />
            </View>
          )) : <NexusText secondary>Conclua tarefas para revelar sua distribuição.</NexusText>}
        </Card>
      </View>

      <View style={styles.section}>
        <NexusText variant="title">Conquistas</NexusText>
        <View style={styles.achievementGrid}>
          {data.progress.achievements.length ? data.progress.achievements.map((achievement) => (
            <Card key={achievement.id} style={styles.achievement}>
              <NexusText variant="display" color={colors.primarySoft}>{achievement.icon}</NexusText>
              <NexusText variant="subtitle">{achievement.title}</NexusText>
              <NexusText variant="caption" secondary>{achievement.description}</NexusText>
            </Card>
          )) : <Card><NexusText secondary>Suas primeiras conquistas aparecerão ao executar tarefas e sessões de foco.</NexusText></Card>}
        </View>
      </View>

      <View style={styles.section}>
        <NexusText variant="title">Missões recentes</NexusText>
        <Card style={styles.missionList}>
          {completedMissions.length ? completedMissions.map((day) => (
            <View key={`${day.date}-${day.plan.requestId}`} style={[styles.missionRow, { borderBottomColor: colors.border }]}>
              <View style={[styles.done, { backgroundColor: colors.success }]}><NexusText color="#06120A">✓</NexusText></View>
              <View style={styles.flex}><NexusText variant="subtitle" numberOfLines={1}>{day.plan.mainMission.title}</NexusText><NexusText variant="caption" secondary>{formatShortDate(day.date)} • {day.xpEarned} XP</NexusText></View>
            </View>
          )) : <NexusText secondary>Nenhuma missão principal arquivada ainda. A primeira está esperando hoje.</NexusText>}
        </Card>
      </View>
    </Screen>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return <Card style={styles.metric}><NexusText variant="title">{value}</NexusText><NexusText variant="caption" secondary style={styles.center}>{label}</NexusText></Card>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 22 },
  levelCard: { flexDirection: "row", alignItems: "center", gap: 20 },
  levelInfo: { flex: 1, gap: 7 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  metric: { width: "48%", flexGrow: 1, minHeight: 92, alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 8 },
  center: { textAlign: "center" },
  section: { marginTop: 25, gap: 12 },
  chart: { height: 210, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  barColumn: { flex: 1, alignItems: "center", gap: 8 },
  barTrack: { width: "100%", maxWidth: 36, height: 150, borderRadius: 10, overflow: "hidden", justifyContent: "flex-end" },
  barFill: { width: "100%", borderRadius: 10 },
  streakRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  streakCard: { flex: 1, alignItems: "center", gap: 3 },
  categoryCard: { gap: 16 },
  categoryRow: { gap: 7 },
  categoryTop: { flexDirection: "row", justifyContent: "space-between" },
  achievementGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  achievement: { width: "48%", flexGrow: 1, minHeight: 150, gap: 6 },
  missionList: { gap: 2 },
  missionRow: { flexDirection: "row", alignItems: "center", gap: 11, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth },
  done: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
