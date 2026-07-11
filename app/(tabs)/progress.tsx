import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Card } from "@/components/ui/Card";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { calculateLevel } from "@/utils/levels";

export { RouteErrorBoundary as ErrorBoundary };

export default function ProgressScreen() {
  const { data, colors } = useNexus();
  const level = calculateLevel(data.progress.totalXp);
  const currentInLevel = data.progress.totalXp - level.currentLevelXp;
  const requiredInLevel = Math.max(1, level.nextLevelXp - level.currentLevelXp);
  const focusMinutes = Math.floor(data.progress.focusSessions.reduce((sum, session) => sum + (session.totalFocusSeconds ?? session.elapsedSeconds), 0) / 60);
  const completed = useMemo(() => data.history.reduce((sum, day) => sum + day.completedTasks, 0) + (data.activePlan?.tasks.filter((task) => task.completed).length ?? 0), [data.activePlan, data.history]);
  const attrs = data.progress.attributes;
  const activeChallenges = data.progress.challenges.filter((item) => !item.completedAt).slice(0, 4);

  return (
    <Screen>
      <View style={styles.header}><NexusText variant="mono" color={colors.primarySoft}>PROGRESSÃO NEXUS</NexusText><NexusText variant="display">Sua evolução, sem fumaça.</NexusText><NexusText secondary>XP, consistência, foco e domínio calculados a partir do que realmente aconteceu.</NexusText></View>
      <Card elevated style={[styles.levelCard, { borderColor: `${colors.primary}55` }]}><View style={styles.rowBetween}><View><NexusText variant="mono" color={colors.primarySoft}>NÍVEL {level.level}</NexusText><NexusText variant="display">{data.progress.totalXp} XP</NexusText></View><View style={[styles.levelBadge, { backgroundColor: `${colors.primary}20` }]}><NexusText variant="title" color={colors.primarySoft}>LV {level.level}</NexusText></View></View><ProgressBar progress={level.progress} height={10} /><NexusText variant="caption" secondary>{currentInLevel} de {requiredInLevel} XP para o próximo nível</NexusText></Card>
      <View style={styles.metricGrid}><Metric title="Streak" value={`${data.progress.currentStreak}d`} detail={`Recorde ${data.progress.bestStreak}`} /><Metric title="Foco" value={`${focusMinutes}m`} detail={`${data.progress.focusSessions.length} sessões`} /><Metric title="Execuções" value={String(completed)} detail="tarefas concluídas" /><Metric title="Mascote" value={`Nv. ${data.progress.mascotLevel}`} detail={`${data.progress.cosmetics.length} cosméticos`} /></View>
      <View style={styles.section}><NexusText variant="title">Atributos centrais</NexusText><Card style={styles.attributeCard}><Attribute label="Foco" value={attrs.foco} /><Attribute label="Execução" value={attrs.execucao} /><Attribute label="Consistência" value={attrs.consistencia} /><Attribute label="Disciplina" value={attrs.disciplina} /></Card></View>
      <View style={styles.section}><View style={styles.rowBetween}><NexusText variant="title">Revisão semanal</NexusText><Pressable onPress={() => router.push("/weekly-review")}><NexusText color={colors.primarySoft}>Abrir ›</NexusText></Pressable></View><Card style={styles.reviewCard}>{data.weeklyReviews[0] ? <><NexusText variant="display">{data.weeklyReviews[0].consistencyScore}</NexusText><NexusText variant="subtitle">Nota de consistência</NexusText><NexusText secondary>{data.weeklyReviews[0].patterns[0] ?? "Relatório pronto para consulta."}</NexusText></> : <><NexusText variant="title">Seu primeiro relatório ainda não foi gerado.</NexusText><NexusText secondary>O Nexus compara execução, XP, foco, categorias e adiamentos usando seus dados reais.</NexusText></>}</Card></View>
      <View style={styles.section}><NexusText variant="title">Desafios</NexusText>{activeChallenges.length ? activeChallenges.map((challenge) => <Card key={challenge.id} style={styles.challenge}><View style={styles.flex}><NexusText variant="subtitle">{challenge.title}</NexusText><NexusText variant="caption" secondary>{challenge.description}</NexusText><ProgressBar progress={challenge.target ? challenge.progress / challenge.target : 0} /></View><NexusText color={colors.primarySoft}>+{challenge.xpReward}</NexusText></Card>) : <Card><NexusText secondary>A intensidade atual é {data.profile?.gamificationIntensity ?? "equilibrada"}. Novos desafios podem ser ativados no perfil sem punir falhas reais.</NexusText></Card>}</View>
      <View style={styles.section}><NexusText variant="title">Conquistas</NexusText><View style={styles.achievements}>{data.progress.achievements.map((item) => <Card key={item.id} style={styles.achievement}><NexusText variant="display">{item.icon}</NexusText><NexusText variant="subtitle">{item.title}</NexusText><NexusText variant="caption" secondary>{item.description}</NexusText></Card>)}</View></View>
    </Screen>
  );
}

function Metric({ title, value, detail }: { title: string; value: string; detail: string }) { return <Card style={styles.metric}><NexusText variant="caption" secondary>{title}</NexusText><NexusText variant="display">{value}</NexusText><NexusText variant="caption" secondary>{detail}</NexusText></Card>; }
function Attribute({ label, value }: { label: string; value: number }) { const { colors } = useNexus(); return <View style={styles.attribute}><View style={styles.rowBetween}><NexusText variant="subtitle">{label}</NexusText><NexusText color={colors.primarySoft}>{value}/100</NexusText></View><ProgressBar progress={value / 100} height={8} /></View>; }
const styles = StyleSheet.create({ flex: { flex: 1 }, header: { gap: 9 }, levelCard: { marginTop: 20, gap: 12 }, rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }, levelBadge: { width: 68, height: 68, borderRadius: 22, alignItems: "center", justifyContent: "center" }, metricGrid: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 9 }, metric: { width: "47%", flexGrow: 1, minHeight: 120, gap: 5 }, section: { marginTop: 24, gap: 12 }, attributeCard: { gap: 15 }, attribute: { gap: 7 }, reviewCard: { gap: 8 }, challenge: { flexDirection: "row", alignItems: "center", gap: 12 }, achievements: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, achievement: { width: "47%", flexGrow: 1, minHeight: 145, gap: 7 } });
