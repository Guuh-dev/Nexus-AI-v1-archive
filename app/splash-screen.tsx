import { useEffect, useRef, useMemo } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useNexus } from "@/providers/NexusProvider";
import { PixelMascot } from "@/components/PixelMascot";

const PARTICLE_COUNT = 14;
const TOTAL_DURATION = 2200;
const PARTICLES_START = 300;
const TEXT_START = 600;
const FADE_OUT_START = 1800;

type Particle = {
  id: number;
  x: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
};

function generateParticles(width: number): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    id: i,
    x: Math.random() * (width - 8),
    size: 3 + Math.floor(Math.random() * 2), // 3 or 4px
    opacity: 0.2 + Math.random() * 0.4, // 0.2–0.6
    duration: 1000 + Math.random() * 800,
    delay: Math.random() * 600,
    drift: (Math.random() - 0.5) * 40, // left/right drift
  }));
}

function ParticleView({ particle, primaryColor, screenHeight, visible }: {
  particle: Particle;
  primaryColor: string;
  screenHeight: number;
  visible: Animated.Value;
}) {
  const translateY = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const startAnim = () => {
      translateY.setValue(0);
      translateX.setValue(0);
      opacity.setValue(0);

      Animated.parallel([
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: particle.opacity,
            duration: 300,
            delay: particle.delay,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 400,
            delay: particle.duration - 700,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(translateY, {
          toValue: -(screenHeight * 0.6 + Math.random() * screenHeight * 0.3),
          duration: particle.duration + particle.delay,
          useNativeDriver: true,
        }),
        Animated.timing(translateX, {
          toValue: particle.drift,
          duration: particle.duration + particle.delay,
          useNativeDriver: true,
        }),
      ]).start(() => startAnim());
    };

    const timeout = setTimeout(startAnim, PARTICLES_START + particle.delay);
    return () => clearTimeout(timeout);
  }, [opacity, particle.delay, particle.drift, particle.duration, particle.opacity, screenHeight, translateX, translateY]);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          left: particle.x,
          bottom: 0,
          width: particle.size,
          height: particle.size,
          backgroundColor: primaryColor,
          opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
}

export default function SplashEntry() {
  const { data, colors } = useNexus();
  const { width, height } = useWindowDimensions();

  const particles = useMemo(() => generateParticles(width), [width]);

  // Master fade-in/out for the whole screen
  const screenOpacity = useRef(new Animated.Value(1)).current;

  // Text block fade-in
  const textOpacity = useRef(new Animated.Value(0)).current;

  // Shimmer/glow cycling on NEXUS title
  const shimmer = useRef(new Animated.Value(0.6)).current;

  // Loading dots (3 animated values)
  const dot1 = useRef(new Animated.Value(0.2)).current;
  const dot2 = useRef(new Animated.Value(0.2)).current;
  const dot3 = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    // Text fade-in at 0.6s
    const textTimer = setTimeout(() => {
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }, TEXT_START);

    // Shimmer loop (opacity cycling between 0.6 and 1.0)
    const shimmerTimer = setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmer, { toValue: 1, duration: 500, useNativeDriver: true }),
          Animated.timing(shimmer, { toValue: 0.6, duration: 500, useNativeDriver: true }),
        ]),
      ).start();
    }, TEXT_START);

    // Loading dots sequential pulse
    const dotsTimer = setTimeout(() => {
      const pulseDot = (dot: Animated.Value, delay: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(dot, { toValue: 1, duration: 250, useNativeDriver: true }),
            Animated.timing(dot, { toValue: 0.2, duration: 250, useNativeDriver: true }),
            Animated.delay(500),
          ]),
        );

      pulseDot(dot1, 0).start();
      pulseDot(dot2, 250).start();
      pulseDot(dot3, 500).start();
    }, TEXT_START + 200);

    // Fade out at 1.8s, then redirect
    const fadeOutTimer = setTimeout(() => {
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start(() => {
        const destination = data.onboardingCompleted ? "/(tabs)" : "/onboarding";
        router.replace(destination as Parameters<typeof router.replace>[0]);
      });
    }, FADE_OUT_START);

    return () => {
      clearTimeout(textTimer);
      clearTimeout(shimmerTimer);
      clearTimeout(dotsTimer);
      clearTimeout(fadeOutTimer);
    };
  }, [data.onboardingCompleted, dot1, dot2, dot3, screenOpacity, shimmer, textOpacity]);

  return (
    <Animated.View style={[styles.root, { opacity: screenOpacity }]}>
      {/* Background */}
      <View style={styles.background} />

      {/* Ambient glow */}
      <View
        style={[
          styles.glow,
          { backgroundColor: `${colors.primary}14`, width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4 },
        ]}
      />

      {/* Particles layer */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {particles.map((particle) => (
          <ParticleView
            key={particle.id}
            particle={particle}
            primaryColor={colors.primary}
            screenHeight={height}
            visible={screenOpacity}
          />
        ))}
      </View>

      {/* Center content */}
      <View style={styles.centerContent}>
        {/* Mascot */}
        <PixelMascot state="idle" size={96} />

        {/* Animated text block */}
        <Animated.View style={[styles.textBlock, { opacity: textOpacity }]}>
          {/* NEXUS title with shimmer */}
          <Animated.Text
            style={[
              styles.nexusTitle,
              { color: colors.primary, opacity: shimmer },
            ]}
          >
            NEXUS
          </Animated.Text>

          {/* Subtitle */}
          <Animated.Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Personal Mission OS
          </Animated.Text>

          {/* Loading dots */}
          <View style={styles.dotsRow}>
            <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot1 }]} />
            <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot2 }]} />
            <Animated.View style={[styles.dot, { backgroundColor: colors.primary, opacity: dot3 }]} />
          </View>

          {/* Version */}
          <Animated.Text style={[styles.version, { color: colors.textSecondary }]}>
            v3.0
          </Animated.Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  background: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#0A0A0F",
  },
  glow: {
    position: "absolute",
    alignSelf: "center",
    top: "20%",
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    zIndex: 2,
  },
  textBlock: {
    alignItems: "center",
    gap: 8,
  },
  nexusTitle: {
    fontFamily: "SpaceMono",
    fontSize: 52,
    fontWeight: "700",
    letterSpacing: 12,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "SpaceMono",
    fontSize: 13,
    letterSpacing: 3,
    textAlign: "center",
    textTransform: "uppercase",
  },
  dotsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 6,
    height: 6,
  },
  version: {
    fontFamily: "SpaceMono",
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 8,
    opacity: 0.5,
  },
  particle: {
    position: "absolute",
  },
});
