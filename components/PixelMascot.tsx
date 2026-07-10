import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useNexus } from "@/providers/NexusProvider";

export type MascotState = "idle" | "thinking" | "celebrating" | "sleeping" | "warning";

const bodyPixels = [
  [2, 1], [3, 1], [4, 1], [5, 1], [1, 2], [2, 2], [5, 2], [6, 2],
  [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4],
  [4, 4], [5, 4], [5, 5], [6, 5], [2, 6], [3, 6], [4, 6], [5, 6],
] as const;

export function PixelMascot({ state = "idle", size = 48 }: { state?: MascotState; size?: number }) {
  const { colors, data } = useNexus();
  const scale = useRef(new Animated.Value(1)).current;
  const pixel = size / 8;
  const bodyColor = state === "warning" ? colors.warning : state === "sleeping" ? colors.textSecondary : colors.primary;
  const eyeColor = state === "celebrating" ? colors.success : colors.text;
  const pixels = useMemo(() => bodyPixels, []);

  useEffect(() => {
    if (data.preferences.reducedMotion || state === "idle" || state === "sleeping") return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.06, duration: 420, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 420, useNativeDriver: true }),
      ]),
      { iterations: state === "celebrating" ? 3 : 2 },
    );
    animation.start();
    return () => animation.stop();
  }, [data.preferences.reducedMotion, scale, state]);

  return (
    <Animated.View
      accessibilityRole="image"
      accessibilityLabel={`Mascote Nexus ${state}`}
      style={[styles.container, { width: size, height: size, transform: [{ scale }] }]}
    >
      {pixels.map(([x, y]) => (
        <View
          key={`${x}-${y}`}
          style={{ position: "absolute", left: x * pixel, top: y * pixel, width: pixel, height: pixel, backgroundColor: bodyColor }}
        />
      ))}
      <View style={{ position: "absolute", left: 2 * pixel, top: 2 * pixel, width: pixel, height: pixel, backgroundColor: eyeColor }} />
      <View style={{ position: "absolute", left: 5 * pixel, top: 2 * pixel, width: pixel, height: pixel, backgroundColor: eyeColor }} />
      {state === "sleeping" ? (
        <View style={{ position: "absolute", left: 6.5 * pixel, top: 0, width: pixel, height: pixel / 2, backgroundColor: colors.primarySoft }} />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { position: "relative" },
});
