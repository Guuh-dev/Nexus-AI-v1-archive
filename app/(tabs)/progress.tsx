import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AttributeBar } from "@/components/AttributeBar";
import { ChallengeCard } from "@/components/ChallengeCard";
import { PixelMascot } from "@/components/PixelMascot";
import { Card } from "@/components/ui/Card";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { weeklyStats, categoryDistribution } from "@/features/progress/stats";
import { ATTRIBUTE_DESCRIPTIONS, MASCOT_EVOLUTION_LABELS, MASCOT_EVOLUTION_THRESHOLD, calculateMascotEvolution, deepTitle } from "@/utils/attributes";
import { calculateLevel, levelTitle } from "@/utils/levels";
import { ensureAllAttributes } from "@/utils/attributes";
import type { AttributeType } from "@/types";
import { radii } from "@/theme/theme";

export { RouteErrorBoundary as ErrorBoundary };

type Tab = "overview" | "attributes" | "challenges" | "cosmetics";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function ProgressScreen() {
  const { data, colors, equipCosmetic } = useNexus();
  const [tab, setTab] = useState<Tab>("overview");
  const progress = data.progress;
  const level = calculateLevel(progress.totalXp);
  const title = deepTitle(progress.totalXp, progress.currentStreak);
  const attrs = ensureAllAttributes(progress.attributes ?? []);
  const evolution = calculateMascotEvolution(progress.totalXp);
  const mascotLabel = MASCOT_EVOLUTION_LABELS[evolution];
  const nextEvolution = evolution === "nexus" ? null : (["apprentice", "warrior", "sage", "nexus"] as const).find(
    (e) => MASCOT_EVOLUTION_THRESHOLD[e] > progress.totalXp,
  );
  const nextThreshold = nextEvolution ? MASCOT_EVOLUTION_THRESHOLD[nextEvolution] : null;
  const xpToNext = nextThreshold ? nextThreshold - progress.totalXp : 0;

  const stats = weeklyStats(data);
  const cats = categoryDistribution(data);
  const weekDays = stats.days;

  // Cosmetics
  const equipped = progress.cosmeticRewards?.filter((r) => r.equipped) ?? [];
  const byType = {
    title: progress.cosmeticRewards?.filter((r) => r.type === "title") ?? [],
    border: progress.cosmeticRewards?.filter((r) => r.type === "border") ?? [],
    badge: progress.cosmeticRewards?.filter((r) => r.type === "badge") ?? [],
    mascot_skin: progress.cosmeticRewards?.filter((r) => r.type === "mascot_skin") ?? [],
  };

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <NexusText variant="mono" color={colors.primarySoft}>PROGRESSÃO PROFUNDA</NexusText>
        <NexusText variant="display">Sua evolução</NexusText>
      </View>

      {/* Level card */}
      <View style={[styles.levelCard, { backgroundColor: `${colors.primary}10`, borderColor: `${colors.primary}40` }]}>
        <View style={styles.levelLeft}>
          <PixelMascot state={progress.totalXp >= 2000 ? "celebrating" : "idle"} size={64} />
          <View>
            <NexusText variant="mono" color={colors.primarySoft}>{mascotLabel}</NexusText>
            <NexusText variant="display" color={colors.primary}>Nível {level.level}</NexusText>
            <NexusText variant="subtitle" secondary>{level.title}</NexusText>
            {progress.equippedTitle ? (
              <View style={[styles.equippedTitleBadge, { backgroundColor: `${colors.warning}20`, borderColor: `${colors.warning}44` }]}>
                <NexusText variant="caption" color={colors.warning}>{progress.equippedTitle}</NexusText>
              </View>
            ) : (
              <NexusText variant="caption" secondary>{title}</NexusText>
            )}
          </View>
        </View>
        <View style={styles.levelRight}>
          <NexusText variant="display">{progress.totalXp}</NexusText>
          <NexusText variant="caption" secondary>XP total</NexusText>
          {nextThreshold ? (
            <>
              <ProgressBar progress={(progress.totalXp % (nextThreshold - MASCOT_EVOLUTION_THRESHOLD[evolution])) / (nextThreshold - MASCOT_EVOLUTION_THRESHOLD[evolution])} color={colors.primary} height={6} />
              <NexusText variant="caption" secondary>{xpToNext} XP para {MASCOT_EVOLUTION_LABELS[nextEvolution!]}</NexusText>
            </>
          ) : (
            <NexusText variant="caption" color={colors.success}>Evolução máxima!</NexusText>
          )}
        </View>
      </View>

      {/* Tab switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
        {(["overview", "attributes", "challenges", "cosmetics"] as Tab[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            style={[
              styles.tabChip,
              { backgroundColor: tab === t ? colors.primary : colors.surfaceAlt, borderColor: tab === t ? colors.primary : colors.border },
            ]}
          >
            <NexusText variant="caption" color={tab === t ? "#fff" : colors.textSecondary}>
              {{ overview: "Visão Geral", attributes: "Atributos", challenges: "Desafios", cosmetics: "Visuais" }[t]}
            </NexusText>
          </Pressable>
        ))}
      </ScrollView>

      {/* === OVERVIEW === */}
      {tab === "overview" ? (
        <View style={styles.tabContent}>
          {/* Streak */}
          <Card>
            <View style={styles.streakRow}>
              <View>
                <NexusText color={colors.warning} variant="display">♨ {progress.currentStreak}</NexusText>
                <NexusText secondary variant="caption">Sequência atual</NexusText>
              </View>
              <View style={styles.textCenter}>
                <NexusText variant="title">{progress.bestStreak}</NexusText>
                <NexusText secondary variant="caption">Recorde</NexusText>
              </View>
              <View style={styles.textCenter}>
                <NexusText variant="title">{progress.achievements.length}</NexusText>
                <NexusText secondary variant="caption">Conquistas</NexusText>
              </View>
            </View>
          </Card>

          {/* Weekly bar chart */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>SEMANA ATUAL</NexusText>
            <View style={styles.barChart}>
              {weekDays.map((day, i) => (
                <View key={i} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.bar,
                        {
                          backgroundColor: day.countedForStreak ? colors.success : day.completionPercentage > 0 ? colors.primary : colors.surfaceAlt,
                          height: `${Math.max(4, day.completionPercentage)}%`,
                        },
                      ]}
                    />
                  </View>
                  <NexusText variant="caption" secondary>{WEEKDAYS[new Date(day.date + "T12:00:00").getDay()]}</NexusText>
                  <NexusText variant="mono" color={colors.primarySoft}>{day.xpEarned}</NexusText>
                </View>
              ))}
            </View>
            <View style={styles.weekSummary}>
              <StatChip label="Conclusão" value={`${stats.completion}%`} />
              <StatChip label="XP" value={String(stats.xp)} />
              <StatChip label="Foco" value={`${stats.focusMinutes}m`} />
            </View>
          </Card>

          {/* Category distribution */}
          {cats.length > 0 ? (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>CATEGORIAS</NexusText>
              {cats.slice(0, 6).map((c) => (
                <View key={c.category} style={styles.catRow}>
                  <NexusText variant="caption" style={styles.catLabel}>{c.category.charAt(0).toUpperCase() + c.category.slice(1)}</NexusText>
                  <ProgressBar progress={c.percentage / 100} color={colors.primary} height={7} style={styles.flex} />
                  <NexusText variant="mono" color={colors.primarySoft}>{c.count}</NexusText>
                </View>
              ))}
            </Card>
          ) : null}

          {/* Achievements */}
          {progress.achievements.length > 0 ? (
            <Card style={styles.achievementSection}>
              <NexusText variant="mono" color={colors.primarySoft}>CONQUISTAS</NexusText>
              <View style={styles.achievements}>
                {progress.achievements.slice(-8).map((a) => (
                  <View key={a.id} style={[styles.achievement, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    <NexusText style={styles.achievementIcon}>{a.icon}</NexusText>
                    <NexusText variant="caption" numberOfLines={2} style={styles.center}>{a.title}</NexusText>
                  </View>
                ))}
              </View>
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* === ATTRIBUTES === */}
      {tab === "attributes" ? (
        <View style={styles.tabContent}>
          <NexusText secondary>Seus atributos crescem com cada ação. Cada tarefa, missão e sessão de foco fortalece dimensões específicas.</NexusText>
          {attrs.map((attr) => (
            <Card key={attr.type} style={styles.attrCard}>
              <AttributeBar attribute={attr} />
              <NexusText variant="caption" secondary>{ATTRIBUTE_DESCRIPTIONS[attr.type as AttributeType]}</NexusText>
            </Card>
          ))}

          {/* Attribute legend */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>COMO CRESCEM</NexusText>
            {[
              { event: "Tarefas concluídas", gains: "Execução +5, Foco +2, Disciplina +2" },
              { event: "Missão principal", gains: "Execução +8, Foco +5, Disciplina +5" },
              { event: "Sessão de foco", gains: "Foco +8, Disciplina +4, Execução +3" },
              { event: "Dia produtivo", gains: "Consistência +6, Disciplina +4" },
            ].map((item) => (
              <View key={item.event} style={styles.legendRow}>
                <NexusText variant="caption">{item.event}</NexusText>
                <NexusText variant="caption" secondary>{item.gains}</NexusText>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {/* === CHALLENGES === */}
      {tab === "challenges" ? (
        <View style={styles.tabContent}>
          <NexusText secondary>Complete desafios para ganhar XP bônus e desbloquear recompensas visuais.</NexusText>
          {progress.challenges.length === 0 ? (
            <View style={styles.emptyState}>
              <PixelMascot state="sleeping" size={64} />
              <NexusText secondary style={styles.center}>Os desafios são gerados ao usar o app. Conclua tarefas para desbloqueá-los.</NexusText>
            </View>
          ) : (
            <>
              {/* Active challenges */}
              {progress.challenges.filter((c) => !c.completed).map((challenge) => (
                <ChallengeCard key={challenge.id} challenge={challenge} />
              ))}
              {/* Completed challenges */}
              {progress.challenges.filter((c) => c.completed).length > 0 ? (
                <>
                  <NexusText variant="mono" color={colors.success}>CONCLUÍDOS</NexusText>
                  {progress.challenges.filter((c) => c.completed).slice(-3).map((challenge) => (
                    <ChallengeCard key={challenge.id} challenge={challenge} />
                  ))}
                </>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {/* === COSMETICS === */}
      {tab === "cosmetics" ? (
        <View style={styles.tabContent}>
          <NexusText secondary>Recompensas visuais desbloqueadas com seu progresso. Equipe itens para personalizar sua aparência.</NexusText>

          {progress.cosmeticRewards?.length === 0 ? (
            <View style={styles.emptyState}>
              <PixelMascot state="sleeping" size={64} />
              <NexusText secondary style={styles.center}>Você ainda não desbloqueou recompensas. Acumule XP e mantenha a sequência!</NexusText>
            </View>
          ) : null}

          {/* Titles */}
          {byType.title.length > 0 ? (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>TÍTULOS</NexusText>
              {byType.title.map((r) => (
                <CosmeticRow key={r.id} reward={r} onEquip={(id, equip) => equipCosmetic(id, equip)} />
              ))}
            </Card>
          ) : null}

          {/* Borders */}
          {byType.border.length > 0 ? (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>BORDAS</NexusText>
              {byType.border.map((r) => (
                <CosmeticRow key={r.id} reward={r} onEquip={(id, equip) => equipCosmetic(id, equip)} />
              ))}
            </Card>
          ) : null}

          {/* Badges */}
          {byType.badge.length > 0 ? (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>EMBLEMAS</NexusText>
              {byType.badge.map((r) => (
                <CosmeticRow key={r.id} reward={r} onEquip={(id, equip) => equipCosmetic(id, equip)} />
              ))}
            </Card>
          ) : null}

          {/* Locked preview */}
          <Card style={[styles.lockedCard, { borderColor: `${colors.textSecondary}33` }]}>
            <NexusText variant="mono" color={colors.textSecondary}>PRÓXIMAS RECOMPENSAS</NexusText>
            {[
              { xp: 300, name: "Construtor Ativo", type: "Título" },
              { xp: 800, name: "Guerreiro em Ascensão", type: "Título" },
              { streak: 7, name: "Chama Semanal", type: "Borda" },
              { focus: 10, name: "Mestre do Foco", type: "Emblema" },
            ]
              .filter((l) => {
                if ("xp" in l) return progress.totalXp < (l.xp as number);
                if ("streak" in l) return progress.currentStreak < (l.streak as number);
                if ("focus" in l) return progress.focusSessions.filter((s) => s.status === "completed").length < (l.focus as number);
                return true;
              })
              .slice(0, 3)
              .map((l, i) => (
                <View key={i} style={styles.lockedRow}>
                  <View style={[styles.lockIcon, { backgroundColor: colors.surfaceAlt }]}>
                    <NexusText color={colors.textSecondary}>🔒</NexusText>
                  </View>
                  <View style={styles.flex}>
                    <NexusText variant="caption">{l.name}</NexusText>
                    <NexusText variant="caption" secondary>{l.type} · {"xp" in l ? `${l.xp} XP` : "streak" in l ? `${l.streak} dias` : `${l.focus} sessões`}</NexusText>
                  </View>
                </View>
              ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function CosmeticRow({ reward, onEquip }: { reward: import("@/types").CosmeticReward; onEquip: (id: string, equip: boolean) => void }) {
  const { colors } = useNexus();
  return (
    <View style={[styles.cosmeticRow, { borderTopColor: colors.border }]}>
      <View style={styles.flex}>
        <NexusText variant="subtitle">{reward.name}</NexusText>
        <NexusText variant="caption" secondary>{reward.description}</NexusText>
      </View>
      <Pressable
        onPress={() => onEquip(reward.id, !reward.equipped)}
        style={[
          styles.equipBtn,
          { backgroundColor: reward.equipped ? `${colors.primary}20` : colors.surfaceAlt, borderColor: reward.equipped ? colors.primary : colors.border },
        ]}
      >
        <NexusText variant="caption" color={reward.equipped ? colors.primarySoft : colors.textSecondary}>
          {reward.equipped ? "Equipado" : "Equipar"}
        </NexusText>
      </Pressable>
    </View>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  const { colors } = useNexus();
  return (
    <View style={styles.statChip}>
      <NexusText variant="subtitle">{value}</NexusText>
      <NexusText variant="caption" secondary>{label}</NexusText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  textCenter: { alignItems: "center" },
  header: { gap: 4, marginBottom: 20 },
  levelCard: { borderRadius: radii.large, borderWidth: 1, padding: 18, flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18, gap: 12 },
  levelLeft: { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
  levelRight: { alignItems: "flex-end", gap: 5, maxWidth: 130 },
  equippedTitleBadge: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4, alignSelf: "flex-start" },
  tabBar: { gap: 8, paddingBottom: 14, paddingHorizontal: 2 },
  tabChip: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  tabContent: { gap: 14, paddingBottom: 20 },
  streakRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  barChart: { flexDirection: "row", gap: 8, height: 120, alignItems: "flex-end", marginTop: 14 },
  barCol: { flex: 1, alignItems: "center", gap: 4 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end", backgroundColor: "transparent" },
  bar: { width: "100%", minHeight: 4, borderRadius: 4 },
  weekSummary: { flexDirection: "row", justifyContent: "space-around", marginTop: 10 },
  statChip: { alignItems: "center", gap: 2 },
  catRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  catLabel: { width: 100 },
  achievementSection: { gap: 12 },
  achievements: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  achievement: { width: 72, height: 80, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 5, padding: 6 },
  achievementIcon: { fontSize: 24, textAlign: "center" },
  attrCard: { gap: 12 },
  legendRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8, paddingTop: 10, marginTop: 10, borderTopWidth: 1 },
  emptyState: { alignItems: "center", gap: 14, paddingTop: 20, paddingBottom: 20 },
  cosmeticRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12, marginTop: 12, borderTopWidth: 1 },
  equipBtn: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  lockedCard: { borderWidth: 1, gap: 12 },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, marginTop: 6, borderTopWidth: 1 },
  lockIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
