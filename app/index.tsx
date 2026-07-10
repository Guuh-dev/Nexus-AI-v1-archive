import { useEffect } from "react";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { NexusText } from "@/components/ui/NexusText";
import { PixelMascot } from "@/components/PixelMascot";
import { useNexus } from "@/providers/NexusProvider";

export default function Index() {
  const { ready, data, colors } = useNexus();

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      router.replace(data.onboardingCompleted && data.profile ? "/(tabs)/today" : "/onboarding");
    }, 300);
    return () => clearTimeout(timer);
  }, [data.onboardingCompleted, data.profile, ready]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.glow, { backgroundColor: `${colors.primary}18` }]} />
      <PixelMascot state={ready ? "idle" : "thinking"} size={92} />
      <NexusText variant="display">NEXUS AI</NexusText>
      <NexusText variant="mono" color={colors.primarySoft}>PERSONAL MISSION OS</NexusText>
      <NexusText secondary>{ready ? "Inicializando comando..." : "Recuperando seu progresso com segurança..."}</NexusText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", gap: 11, overflow: "hidden" },
  glow: { position: "absolute", width: 320, height: 320, borderRadius: 160 },
});
