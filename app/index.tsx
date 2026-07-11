import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { PixelMascot } from "@/components/PixelMascot";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";

export default function EntryScreen() {
  const { data, colors, ready } = useNexus();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  useEffect(() => {
    if (!ready) return;
    const duration = data.preferences.reducedMotion ? 0 : 520;
    Animated.parallel([Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true }), Animated.spring(scale, { toValue: 1, friction: 7, useNativeDriver: true })]).start();
    const timer = setTimeout(() => router.replace(data.onboardingCompleted && data.profile ? "/(tabs)/today" : "/onboarding"), data.preferences.reducedMotion ? 80 : 1050);
    return () => clearTimeout(timer);
  }, [data.onboardingCompleted, data.preferences.reducedMotion, data.profile, opacity, ready, scale]);
  return <View style={[styles.root, { backgroundColor: colors.background }]}><View style={[styles.orb, { backgroundColor: `${colors.primary}18` }]} /><Animated.View style={[styles.center, { opacity, transform: [{ scale }] }]}><PixelMascot state="idle" size={94} /><NexusText variant="display">NEXUS AI</NexusText><NexusText variant="mono" color={colors.primarySoft}>PERSONAL MISSION OS</NexusText><View style={styles.loading}><View style={[styles.pulse, { backgroundColor: colors.primary }]} /><NexusText variant="caption" secondary>Sincronizando sua central local…</NexusText></View></Animated.View><NexusText variant="caption" secondary style={styles.footer}>Privacidade local-first • modo offline preparado</NexusText></View>;
}
const styles = StyleSheet.create({ root: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" }, orb: { position: "absolute", width: 360, height: 360, borderRadius: 180 }, center: { alignItems: "center", gap: 10 }, loading: { marginTop: 18, flexDirection: "row", alignItems: "center", gap: 8 }, pulse: { width: 8, height: 8, borderRadius: 4 }, footer: { position: "absolute", bottom: 38 } });
