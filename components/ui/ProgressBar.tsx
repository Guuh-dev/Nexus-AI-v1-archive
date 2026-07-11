import { Animated, StyleSheet, View, type ViewStyle } from "react-native";
import { useEffect, useRef } from "react";
import { useNexus } from "@/providers/NexusProvider";

type Props = {
  progress: number; // 0–1
  color?: string;
  height?: number;
  style?: ViewStyle;
  animated?: boolean;
};

export function ProgressBar({ progress, color, height = 8, style, animated = true }: Props) {
  const { colors, data } = useNexus();
  const barColor = color ?? colors.primary;
  const anim = useRef(new Animated.Value(0)).current;
  const shouldAnimate = animated && !data.preferences.reducedMotion;

  useEffect(() => {
    if (shouldAnimate) {
      Animated.timing(anim, {
        toValue: Math.min(1, Math.max(0, progress)),
        duration: 500,
        useNativeDriver: false,
      }).start();
    } else {
      anim.setValue(Math.min(1, Math.max(0, progress)));
    }
  }, [progress, anim, shouldAnimate]);

  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: colors.surfaceAlt, overflow: "hidden" }, style]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: barColor,
            borderRadius: height / 2,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
          },
        ]}
      />
    </View>
  );
}
