import { useEffect } from "react";
import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { NexusText } from "@/components/ui/NexusText";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";

export { RouteErrorBoundary as ErrorBoundary };

const icons = { today: "◆", focus: "◎", progress: "▥", nexus: "⬡", profile: "●" } as const;
const labels = { today: "Hoje", focus: "Foco", progress: "Progresso", nexus: "Nexus", profile: "Perfil" } as const;

export default function TabsLayout() {
  const { data, colors, ready } = useNexus();
  useEffect(() => undefined, []);
  if (!ready) return null;
  if (!data.onboardingCompleted || !data.profile) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      initialRouteName="today"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primarySoft,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          height: 72,
          paddingTop: 8,
          paddingBottom: 9,
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
        tabBarIcon: ({ focused, color }) => (
          <View style={[styles.icon, focused && { backgroundColor: `${colors.primary}20` }]}>
            <NexusText color={String(color)} variant="caption">
              {icons[route.name as keyof typeof icons] ?? "•"}
            </NexusText>
          </View>
        ),
      })}
    >
      <Tabs.Screen name="today" options={{ title: labels.today }} />
      <Tabs.Screen name="focus" options={{ title: labels.focus }} />
      <Tabs.Screen name="progress" options={{ title: labels.progress }} />
      <Tabs.Screen name="nexus" options={{ title: labels.nexus }} />
      <Tabs.Screen name="profile" options={{ title: labels.profile }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { width: 36, height: 27, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
