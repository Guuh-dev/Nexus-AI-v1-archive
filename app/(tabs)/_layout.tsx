import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";

export { RouteErrorBoundary as ErrorBoundary };

const icons = { today: "◆", brain: "✦", focus: "◎", progress: "▥", profile: "●" } as const;

export default function TabsLayout() {
  const { data, colors, ready } = useNexus();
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
          height: 74,
          paddingTop: 8,
          paddingBottom: 9,
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700" },
        tabBarIcon: ({ focused, color }) => (
          <View style={[styles.icon, focused && { backgroundColor: `${colors.primary}20` }]}>
            <NexusText color={String(color)} variant="caption">{icons[route.name as keyof typeof icons] ?? "•"}</NexusText>
          </View>
        ),
      })}
    >
      <Tabs.Screen name="today" options={{ title: "Hoje" }} />
      <Tabs.Screen name="brain" options={{ title: "Nexus", href: data.preferences.featureFlags.brain ? undefined : null }} />
      <Tabs.Screen name="focus" options={{ title: "Foco" }} />
      <Tabs.Screen name="progress" options={{ title: "Evolução" }} />
      <Tabs.Screen name="profile" options={{ title: "Central" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ icon: { width: 36, height: 27, borderRadius: 10, alignItems: "center", justifyContent: "center" } });
