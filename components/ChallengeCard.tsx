import { StyleSheet, View } from "react-native";
import { NexusText } from "@/components/ui/NexusText";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useNexus } from "@/providers/NexusProvider";
import type { Challenge } from "@/types";
import { radii } from "@/theme/theme";

type Props = {
  challenge: Challenge;
};

export function ChallengeCard({ challenge }: Props) {
  const { colors } = useNexus();
  const progress = Math.min(1, challenge.currentValue / Math.max(1, challenge.targetValue));
  const isComplete = challenge.completed;

  const categoryColor =
    challenge.category === "daily" ? colors.primary :
    challenge.category === "weekly" ? colors.warning :
    colors.success;

  return (
    <View style={[
      styles.card,
      {
        backgroundColor: isComplete ? `${colors.success}10` : colors.surface,
        borderColor: isComplete ? `${colors.success}40` : colors.border,
      },
    ]}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: `${categoryColor}15` }]}>
          <NexusText color={categoryColor}>{challenge.icon}</NexusText>
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <NexusText variant="subtitle" numberOfLines={1}>{challenge.title}</NexusText>
            {isComplete ? (
              <View style={[styles.badge, { backgroundColor: `${colors.success}20` }]}>
                <NexusText variant="caption" color={colors.success}>Completo</NexusText>
              </View>
            ) : (
              <View style={[styles.badge, { backgroundColor: `${categoryColor}15` }]}>
                <NexusText variant="caption" color={categoryColor}>
                  {challenge.category === "daily" ? "Diário" : challenge.category === "weekly" ? "Semanal" : "Marco"}
                </NexusText>
              </View>
            )}
          </View>
          <NexusText variant="caption" secondary>{challenge.description}</NexusText>
        </View>
        <View style={styles.xpBadge}>
          <NexusText variant="mono" color={colors.warning}>+{challenge.xpReward}</NexusText>
          <NexusText variant="caption" secondary>XP</NexusText>
        </View>
      </View>
      {!isComplete ? (
        <View style={styles.progressRow}>
          <ProgressBar progress={progress} color={categoryColor} height={6} />
          <NexusText variant="caption" secondary>{challenge.currentValue}/{challenge.targetValue}</NexusText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.large, borderWidth: 1, padding: 14, gap: 12 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  flex: { flex: 1, gap: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  badge: { borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3 },
  xpBadge: { alignItems: "center", gap: 1 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 10 },
});
