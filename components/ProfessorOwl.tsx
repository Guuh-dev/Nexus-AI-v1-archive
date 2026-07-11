import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useNexus } from "@/providers/NexusProvider";

export type ProfessorOwlState = "idle" | "talking" | "thinking" | "happy" | "sleeping";

const AMBER = "#F59E0B";

// Owl pixel grid: pixel unit = size/10
// Head: cols 2-6, rows 0-4
const HEAD_PIXELS: [number, number][] = [
  [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
  [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
  [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
  [2, 3], [3, 3], [4, 3], [5, 3], [6, 3],
  [2, 4], [3, 4], [4, 4], [5, 4], [6, 4],
];

// Body: cols 1-7, rows 4-8
const BODY_PIXELS: [number, number][] = [
  [1, 4], [7, 4],
  [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5],
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6],
  [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7],
  [2, 8], [3, 8], [4, 8], [5, 8], [6, 8],
];

// Wings (extended): left and right
const WING_PIXELS: [number, number][] = [
  [0, 5], [1, 5],
  [7, 5], [8, 5],
];

// Eyes: 2x2 at (2,1) and (5,1)
const LEFT_EYE: [number, number][] = [[2, 1], [3, 1], [2, 2], [3, 2]];
const RIGHT_EYE: [number, number][] = [[5, 1], [6, 1], [5, 2], [6, 2]];

// Beak: amber at (3,3) and (4,3)
const BEAK_PIXELS: [number, number][] = [[3, 3], [4, 3]];

// Feet
const FEET_PIXELS: [number, number][] = [[3, 9], [5, 9]];

// Ear tufts (owl ears/horns at top of head)
const EAR_PIXELS: [number, number][] = [[2, 0], [6, 0]];

export function ProfessorOwl({ state = "idle", size = 80 }: { state?: ProfessorOwlState; size?: number }) {
  const { colors, data } = useNexus();
  const pixel = size / 10;
  const breathe = useRef(new Animated.Value(1)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const reducedMotion = data.preferences.reducedMotion;

  // Breathing animation for idle
  useEffect(() => {
    if (reducedMotion || state !== "idle") return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1.04, duration: 1600, useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 1, duration: 1600, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => { anim.stop(); breathe.setValue(1); };
  }, [breathe, reducedMotion, state]);

  // Eye blink for talking
  useEffect(() => {
    if (reducedMotion || state !== "talking") return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(1800),
        Animated.timing(blink, { toValue: 0.15, duration: 80, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 80, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => { anim.stop(); blink.setValue(1); };
  }, [blink, reducedMotion, state]);

  // Wobble for happy/thinking
  useEffect(() => {
    if (reducedMotion) return;
    if (state === "happy") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(wobble, { toValue: -4, duration: 180, useNativeDriver: true }),
          Animated.timing(wobble, { toValue: 4, duration: 180, useNativeDriver: true }),
          Animated.timing(wobble, { toValue: 0, duration: 180, useNativeDriver: true }),
        ]),
        { iterations: 4 },
      );
      anim.start();
      return () => { anim.stop(); wobble.setValue(0); };
    }
    if (state === "thinking") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(wobble, { toValue: 3, duration: 800, useNativeDriver: true }),
          Animated.timing(wobble, { toValue: 0, duration: 800, useNativeDriver: true }),
        ]),
      );
      anim.start();
      return () => { anim.stop(); wobble.setValue(0); };
    }
    wobble.setValue(0);
    return undefined;
  }, [wobble, reducedMotion, state]);

  const bodyColor = state === "sleeping" ? colors.textSecondary : colors.primarySoft;
  const eyeColor = state === "happy" ? colors.success : state === "sleeping" ? colors.background : colors.text;
  const bodyDark = state === "sleeping" ? colors.border : colors.primary;

  const scaleTransform = state === "idle" ? breathe : new Animated.Value(1);
  const translateX = wobble;

  // Filter out eye positions from head/body pixels
  const eyePositions = new Set([
    ...LEFT_EYE.map(([x, y]) => `${x},${y}`),
    ...RIGHT_EYE.map(([x, y]) => `${x},${y}`),
    ...BEAK_PIXELS.map(([x, y]) => `${x},${y}`),
    ...EAR_PIXELS.map(([x, y]) => `${x},${y}`),
  ]);

  const filteredHead = HEAD_PIXELS.filter(([x, y]) => !eyePositions.has(`${x},${y}`));

  return (
    <Animated.View
      accessibilityRole="image"
      accessibilityLabel={`Professor Nexus ${state}`}
      style={{
        width: size * 1.1,
        height: size * 1.1,
        transform: [{ scale: scaleTransform as unknown as number }, { translateX }],
        position: "relative",
      }}
    >
      {/* Body pixels */}
      {BODY_PIXELS.map(([x, y]) => (
        <View
          key={`body-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: bodyColor,
          }}
        />
      ))}

      {/* Wing pixels (slightly darker) */}
      {WING_PIXELS.map(([x, y]) => (
        <View
          key={`wing-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: bodyDark,
          }}
        />
      ))}

      {/* Head pixels */}
      {filteredHead.map(([x, y]) => (
        <View
          key={`head-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: bodyColor,
          }}
        />
      ))}

      {/* Ear tufts */}
      {EAR_PIXELS.map(([x, y]) => (
        <View
          key={`ear-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: bodyDark,
          }}
        />
      ))}

      {/* Left eye (2x2) */}
      <Animated.View style={{ opacity: blink }}>
        {LEFT_EYE.map(([x, y]) => (
          <View
            key={`leye-${x}-${y}`}
            style={{
              position: "absolute",
              left: x * pixel,
              top: y * pixel,
              width: pixel,
              height: pixel,
              backgroundColor: eyeColor,
            }}
          />
        ))}
      </Animated.View>

      {/* Right eye (2x2) */}
      <Animated.View style={{ opacity: blink }}>
        {RIGHT_EYE.map(([x, y]) => (
          <View
            key={`reye-${x}-${y}`}
            style={{
              position: "absolute",
              left: x * pixel,
              top: y * pixel,
              width: pixel,
              height: pixel,
              backgroundColor: eyeColor,
            }}
          />
        ))}
      </Animated.View>

      {/* Beak (amber) */}
      {BEAK_PIXELS.map(([x, y]) => (
        <View
          key={`beak-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: AMBER,
          }}
        />
      ))}

      {/* Feet */}
      {FEET_PIXELS.map(([x, y]) => (
        <View
          key={`foot-${x}-${y}`}
          style={{
            position: "absolute",
            left: x * pixel,
            top: y * pixel,
            width: pixel,
            height: pixel,
            backgroundColor: AMBER,
          }}
        />
      ))}

      {/* Sleeping Zzz indicator */}
      {state === "sleeping" ? (
        <View
          style={{
            position: "absolute",
            left: 7.5 * pixel,
            top: 0,
            width: pixel,
            height: pixel / 2,
            backgroundColor: colors.primarySoft,
          }}
        />
      ) : null}
    </Animated.View>
  );
}
