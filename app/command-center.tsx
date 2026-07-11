import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Card } from "@/components/ui/Card";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { Screen } from "@/components/ui/Screen";
import { useNexus } from "@/providers/NexusProvider";
import type { DashboardCardConfig, DashboardPreset, Preferences } from "@/types";

const PRESETS: Array<{ id: DashboardPreset; label: string; description: string }> = [
  { id: "nexus-original", label: "Nexus Original", description: "Equilíbrio da identidade atual" },
  { id: "amoled", label: "AMOLED", description: "Preto puro e brilho contido" },
  { id: "minimalista", label: "Minimalista", description: "Só missão e próximo passo" },
  { id: "produtividade", label: "Produtividade", description: "Tarefas e progresso no topo" },
  { id: "gamer", label: "Gamer", description: "XP, desafios e operação" },
  { id: "pixel-command", label: "Pixel Command", description: "Painel retrô premium" },
  { id: "focus-first", label: "Focus First", description: "Sessão de foco como centro" },
  { id: "progress-first", label: "Progress First", description: "Métricas antes da lista" },
  { id: "compacto", label: "Compacto", description: "Mais informação por tela" },
  { id: "cinematico", label: "Cinemático", description: "Cards grandes e atmosfera" },
  { id: "personalizado", label: "Personalizado", description: "Você decide tudo" },
];
const CARD_LABELS: Record<DashboardCardConfig["id"], string> = { mission: "Missão", tasks: "Tarefas", progress: "Progresso", focus: "Focus OS", operation: "Operação", professor: "Professor", weekly: "Semana", quickCapture: "Captura", mascot: "Mascote" };

export default function CommandCenterScreen() {
  const { data, colors, updateCommandCenter, updatePreferences } = useNexus();
  const config = data.preferences.commandCenter;
  const cards = config.cards;
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards]; [next[index], next[target]] = [next[target]!, next[index]!]; updateCommandCenter({ cards: next });
  };
  const patchCard = (id: DashboardCardConfig["id"], patch: Partial<DashboardCardConfig>) => updateCommandCenter({ cards: cards.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const applyPreset = (preset: DashboardPreset) => {
    const theme: Preferences["theme"] = preset === "amoled" ? "amoled" : preset === "pixel-command" ? "pixel" : preset === "cinematico" ? "cinematic" : data.preferences.theme;
    const density = preset === "compacto" ? "compacta" : preset === "cinematico" ? "espacosa" : "confortavel";
    let ordered = [...cards];
    if (preset === "focus-first") ordered.sort((a) => a.id === "focus" ? -1 : 0);
    if (preset === "progress-first") ordered.sort((a) => a.id === "progress" ? -1 : 0);
    if (preset === "minimalista") ordered = ordered.map((item) => ({ ...item, visible: item.id === "mission" || item.id === "tasks" || item.id === "quickCapture" }));
    if (preset === "gamer") ordered.sort((a) => ["progress", "operation", "mascot"].includes(a.id) ? -1 : 1);
    updatePreferences({ theme, commandCenter: { ...config, preset, density, cards: ordered } });
  };
  return (
    <Screen>
      <View style={styles.header}><Pressable onPress={() => router.back()} style={styles.back}><NexusText>‹</NexusText></Pressable><View style={styles.flex}><NexusText variant="mono" color={colors.primarySoft}>COMMAND CENTER</NexusText><NexusText variant="display">Monte sua central.</NexusText></View></View>
      <Card elevated style={[styles.preview, { borderColor: `${colors.primary}55` }]}><NexusText variant="mono" color={colors.primarySoft}>PREVIEW • {config.preset.toUpperCase()}</NexusText><View style={styles.previewMission}><NexusText variant="caption" secondary>MISSÃO PRINCIPAL</NexusText><NexusText variant="title">{data.activePlan?.mainMission.title ?? "Sua missão aparece aqui"}</NexusText></View><View style={styles.previewRow}>{cards.filter((item) => item.visible).slice(0, 4).map((item) => <View key={item.id} style={[styles.previewBlock, { backgroundColor: colors.surfaceAlt }]}><NexusText variant="caption">{CARD_LABELS[item.id]}</NexusText></View>)}</View></Card>
      <View style={styles.section}><NexusText variant="title">Layouts prontos</NexusText><View style={styles.presetGrid}>{PRESETS.map((item) => <Pressable key={item.id} onPress={() => applyPreset(item.id)} style={[styles.preset, { borderColor: config.preset === item.id ? colors.primary : colors.border, backgroundColor: config.preset === item.id ? `${colors.primary}16` : colors.surface }]}><NexusText variant="subtitle">{item.label}</NexusText><NexusText variant="caption" secondary>{item.description}</NexusText></Pressable>)}</View></View>
      <View style={styles.section}><NexusText variant="title">Cards e ordem</NexusText>{cards.map((item, index) => <Card key={item.id} style={styles.cardRow}><Pressable onPress={() => patchCard(item.id, { visible: !item.visible })} style={[styles.visibility, { backgroundColor: item.visible ? colors.primary : colors.surfaceAlt }]}><NexusText color={item.visible ? "#FFF" : colors.textSecondary}>{item.visible ? "✓" : ""}</NexusText></Pressable><View style={styles.flex}><NexusText variant="subtitle">{CARD_LABELS[item.id]}</NexusText><View style={styles.chips}>{(["compacto", "medio", "grande"] as const).map((size) => <ChoiceChip key={size} label={size === "medio" ? "Médio" : size[0]!.toUpperCase() + size.slice(1)} selected={item.size === size} onPress={() => patchCard(item.id, { size })} />)}</View></View><View style={styles.order}><Pressable disabled={index === 0} onPress={() => move(index, -1)} style={styles.orderButton}><NexusText secondary>↑</NexusText></Pressable><Pressable disabled={index === cards.length - 1} onPress={() => move(index, 1)} style={styles.orderButton}><NexusText secondary>↓</NexusText></Pressable></View></Card>)}</View>
      <View style={styles.section}><NexusText variant="title">Densidade e atmosfera</NexusText><Card style={styles.options}><NexusText variant="caption" secondary>Densidade</NexusText><View style={styles.chips}>{(["compacta", "confortavel", "espacosa"] as const).map((density) => <ChoiceChip key={density} label={density === "confortavel" ? "Confortável" : density[0]!.toUpperCase() + density.slice(1)} selected={config.density === density} onPress={() => updateCommandCenter({ density })} />)}</View><NexusText variant="caption" secondary>Efeito de fundo</NexusText><View style={styles.chips}>{(["none", "grid", "particles", "gradient", "scanlines"] as const).map((effect) => <ChoiceChip key={effect} label={{ none: "Nenhum", grid: "Grade", particles: "Partículas", gradient: "Gradiente", scanlines: "Scanlines" }[effect]} selected={config.backgroundEffect === effect} onPress={() => updateCommandCenter({ backgroundEffect: effect })} />)}</View><NexusText variant="caption" secondary>Brilho</NexusText><View style={styles.chips}>{([0,1,2,3] as const).map((glow) => <ChoiceChip key={glow} label={glow === 0 ? "Off" : String(glow)} selected={config.glowIntensity === glow} onPress={() => updateCommandCenter({ glowIntensity: glow })} />)}</View></Card></View>
      <NexusButton label="Voltar para Hoje" onPress={() => router.back()} fullWidth />
    </Screen>
  );
}
const styles = StyleSheet.create({ flex: { flex: 1 }, header: { flexDirection: "row", alignItems: "center", gap: 10 }, back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }, preview: { marginTop: 18, gap: 12 }, previewMission: { gap: 5 }, previewRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, previewBlock: { minWidth: 84, minHeight: 46, borderRadius: 12, justifyContent: "center", paddingHorizontal: 10 }, section: { marginTop: 24, gap: 11 }, presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9 }, preset: { width: "47%", flexGrow: 1, minHeight: 96, borderWidth: 1, borderRadius: 18, padding: 12, gap: 6 }, cardRow: { flexDirection: "row", alignItems: "center", gap: 12 }, visibility: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 6 }, order: { gap: 4 }, orderButton: { width: 38, height: 36, alignItems: "center", justifyContent: "center" }, options: { gap: 9 } });
