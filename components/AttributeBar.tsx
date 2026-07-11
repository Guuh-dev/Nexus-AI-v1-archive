import { Animated, StyleSheet, View } from "react-native";
import { useEffect, useRef } from "react";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";
import type { AttributeLevel } from "@/types";
import { ATTRIBUTE_ICONS, ATTRIBUTE_LABELS, attributeRank } from "@/utils/attributes";
import { radii } from "@/theme/theme";

type Props = {
  attribute: AttributeLevel;
  compact?: boolean;
};

export function AttributeBar({ attribute, compact = false }: Props) {
  const { colors, data } = useNexus();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (data.preferences.reducedMotion) {
      anim.setValue(attribute.value / 100);
      return;
    }
    Animated.timing(anim, {
      toValue: attribute.value / 100,
      duration: 700,
      delay: 100,
      useNativeDriver: false,
    }).start();
  }, [attribute.value, anim, data.preferences.reducedMotion]);

  const barColor =
    attribute.value >= 70 ? colors.success :
    attribute.value >= 40 ? colors.primary :
    colors.textSecondary;

  if (compact) {
    return (
      <View style={styles.compact}>
        <View style={[styles.compactIcon, { backgroundColor: `${barColor}20` }]}>
          <NexusText color={barColor}>{ATTRIBUTE_ICONS[attribute.type]}</NexusText>
        </View>
        <View style={styles.flex}>
          <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
            <Animated.View
              style={[styles.fill, {
                width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
                backgroundColor: barColor,
              }]}
            />
          </View>
          <NexusText variant="caption" secondary>{attribute.value}</NexusText>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.labelRow}>
          <NexusText color={barColor}>{ATTRIBUTE_ICONS[attribute.type]}</NexusText>
          <NexusText variant="subtitle">{ATTRIBUTE_LABELS[attribute.type]}</NexusText>
        </View>
        <View style={styles.valueRow}>
          <NexusText variant="mono" color={barColor}>{attribute.value}</NexusText>
          <NexusText variant="caption" secondary>{attributeRank(attribute.value)}</NexusText>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <Animated.View
          style={[styles.fill, {
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
            backgroundColor: barColor,
          }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  valueRow: { alignItems: "flex-end", gap: 2 },
  track: { height: 8, borderRadius: radii.pill, overflow: "hidden" },
  fill: { height: "100%", borderRadius: radii.pill },
  compact: { flexDirection: "row", alignItems: "center", gap: 8 },
  compactIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
});
