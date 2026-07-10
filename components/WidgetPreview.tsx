import { StyleSheet, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { NexusText } from "@/components/ui/NexusText";
import { PixelMascot } from "@/components/PixelMascot";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useNexus } from "@/providers/NexusProvider";

export function WidgetPreview() {
  const { data, colors } = useNexus();
  const plan = data.activePlan;
  const prefs = data.preferences.widget;
  const completed = plan?.tasks.filter((task) => task.completed).length ?? 0;
  const total = plan?.tasks.length ?? 0;
  return (
    <Card style={[styles.widget, { backgroundColor: prefs.background === "amoled" ? "#000000" : colors.surfaceAlt }]}> 
      <View style={styles.header}>
        <View style={styles.brand}>
          {prefs.showMascot ? <PixelMascot size={30} state={plan?.source === "offline" ? "sleeping" : "idle"} /> : null}
          <View>
            <NexusText variant="mono" color={colors.primarySoft}>NEXUS ONLINE</NexusText>
            <NexusText variant="caption" secondary>MISSÃO DE HOJE</NexusText>
          </View>
        </View>
        {prefs.showStreak ? <NexusText variant="caption" color={colors.warning}>♨ {data.progress.currentStreak}</NexusText> : null}
      </View>
      {prefs.showMission ? <NexusText variant="subtitle" numberOfLines={1}>{prefs.privacyMode ? "Missão protegida" : plan?.mainMission.title ?? "Seu plano aparecerá aqui"}</NexusText> : null}
      <View style={styles.tasks}>
        {(plan?.tasks ?? []).slice(0, prefs.taskCount).map((task) => (
          <View key={task.id} style={styles.taskRow}>
            <View style={[styles.check, { borderColor: task.completed ? colors.success : colors.borderStrong, backgroundColor: task.completed ? colors.success : "transparent" }]} />
            <NexusText variant="caption" secondary={!task.completed} numberOfLines={1} style={styles.flex}>{prefs.privacyMode ? "Tarefa privada" : task.title}</NexusText>
          </View>
        ))}
      </View>
      {prefs.progressStyle === "bar" ? <ProgressBar progress={total ? completed / total : 0} height={5} /> : <NexusText variant="caption" secondary>{completed}/{total} concluídas</NexusText>}
    </Card>
  );
}

const styles = StyleSheet.create({
  widget: { minHeight: 210, gap: 12, justifyContent: "space-between" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  tasks: { gap: 7 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  check: { width: 13, height: 13, borderRadius: 4, borderWidth: 1 },
  flex: { flex: 1 },
});
