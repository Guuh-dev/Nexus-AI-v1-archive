import "@/global.css";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppErrorBoundary, RouteErrorBoundary } from "@/components/ErrorBoundary";
import { Toast } from "@/components/Toast";
import { NotificationBootstrap } from "@/components/NotificationBootstrap";
import { NexusProvider, useNexus } from "@/providers/NexusProvider";

export { RouteErrorBoundary as ErrorBoundary };

function Navigation() {
  const { colors, data } = useNexus();
  const animation = data.preferences.reducedMotion ? "none" : "fade";
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding/index" />
        <Stack.Screen name="loading-plan" options={{ gestureEnabled: false }} />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="command-center" />
        <Stack.Screen name="weekly-review" />
        <Stack.Screen name="professor" />
        <Stack.Screen name="widget-studio" />
        <Stack.Screen name="weekly-planner" />
        <Stack.Screen name="habits" />
        <Stack.Screen name="operations" />
        <Stack.Screen name="memories" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <NotificationBootstrap />
      <Toast />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NexusProvider>
          <AppErrorBoundary><Navigation /></AppErrorBoundary>
        </NexusProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
