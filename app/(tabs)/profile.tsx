import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Card } from "@/components/ui/Card";
import { NexusText } from "@/components/ui/NexusText";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { FeatureKey } from "@/types";

export { RouteErrorBoundary as ErrorBoundary };

const MASCOTS = [
  ["nexus-snake","🐍","Nexus","Principal"], ["professor-orbit","🧠","Orbit","Professor"], ["byte-fox","🦊","Byte","Explorador"], ["ember-dragon","🐲","Ember","Boss Mode"], ["nova-owl","🦉","Nova","Analista"],
] as const;

const FEATURE_OPTIONS: Array<[FeatureKey, string, string]> = [
  ["brain", "Nexus Brain", "Conversas, memória e contexto compacto"],
  ["replanning", "Replanejamento", "Propostas confirmáveis sem mexer no XP"],
  ["quickCapture", "Captura rápida", "Transforma texto em tarefa editável"],
  ["weeklyReview", "Revisão semanal", "Relatório visual com fallback local"],
  ["commandCenter", "Command Center", "Layouts e cards personalizáveis"],
  ["gamification", "Progressão", "Atributos, desafios e cosméticos"],
  ["focusOs", "Focus OS", "Sessões, recuperação e estatísticas"],
  ["widgetStudio", "Widget Studio", "Configuração do módulo Android"],
  ["weeklyPlanner", "Planejamento semanal", "Capacidade e distribuição em sete dias"],
  ["habits", "Hábitos", "Streaks individuais e recuperação"],
  ["operations", "Operações", "Campanhas com fases e marcos"],
  ["livingMascot", "Mascote vivo", "Estados, evolução e parceiros"],
  ["professor", "Professor Orbit", "Roadmaps e testes de domínio"],
];

const modules = [
  ["Command Center", "Layouts, ordem, densidade e efeitos", "/command-center", "▦"],
  ["Professor Nexus", "Roadmap adaptativo para dominar um assunto", "/professor", "✦"],
  ["Widget Studio", "Tamanhos, estilos e instâncias independentes", "/widget-studio", "▣"],
  ["Revisão semanal", "Relatório real e recomendações", "/weekly-review", "▥"],
  ["Planejamento semanal", "Sete dias, capacidade e sobrecarga", "/weekly-planner", "▦"],
  ["Hábitos inteligentes", "Frequência, streak e recuperação", "/habits", "↻"],
  ["Modo Operação", "Campanhas com fases e marcos", "/operations", "◈"],
  ["Memórias do Brain", "Revise, edite ou apague contexto", "/memories", "◇"],
] as const;

export default function ProfileScreen() {
  const { data, colors, updatePreferences, toggleFeature, selectMascot, createCheckpoint, rollbackMigration } = useNexus();
  return (
    <Screen>
      <View style={styles.header}><NexusText variant="mono" color={colors.primarySoft}>CENTRAL NEXUS</NexusText><NexusText variant="display">Configure sem transformar tudo num painel de avião.</NexusText><NexusText secondary>As opções ficam separadas por módulo, com preview e feature flags independentes.</NexusText></View>
      <Card elevated style={styles.profile}><View style={[styles.avatar, { backgroundColor: `${colors.primary}20` }]}><NexusText variant="display" color={colors.primarySoft}>{data.profile?.nickname.slice(0, 1).toUpperCase()}</NexusText></View><View style={styles.flex}><NexusText variant="title">{data.profile?.nickname}</NexusText><NexusText variant="caption" secondary>{data.profile?.mainGoal}</NexusText></View></Card>
      <View style={styles.section}><NexusText variant="title">Equipe de mascotes</NexusText><View style={styles.mascotGrid}>{MASCOTS.map(([id,icon,name,role]) => <Pressable key={id} onPress={() => selectMascot(id)} style={[styles.mascotChoice, { borderColor: data.mascot.activeMascotId === id ? colors.primary : colors.border, backgroundColor: data.mascot.activeMascotId === id ? `${colors.primary}16` : colors.surface }]}><NexusText variant="display">{icon}</NexusText><NexusText variant="subtitle">{name}</NexusText><NexusText variant="caption" secondary>{role}</NexusText></Pressable>)}</View><NexusText variant="caption" secondary>A cobrinha Nexus continua sendo o mascote e logo principal. Os outros são parceiros cosméticos.</NexusText></View>
      <View style={styles.moduleList}>{modules.map(([title, subtitle, href, icon]) => <Pressable key={title} onPress={() => router.push(href)} style={({ pressed }) => [styles.module, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.72 : 1 }]}><View style={[styles.icon, { backgroundColor: `${colors.primary}18` }]}><NexusText variant="title" color={colors.primarySoft}>{icon}</NexusText></View><View style={styles.flex}><NexusText variant="subtitle">{title}</NexusText><NexusText variant="caption" secondary>{subtitle}</NexusText></View><NexusText secondary>›</NexusText></Pressable>)}</View>
      <View style={styles.section}><NexusText variant="title">Módulos ativos</NexusText><NexusText variant="caption" secondary>Cada recurso pode ser desligado sozinho sem remover seus dados.</NexusText>{FEATURE_OPTIONS.map(([key,label,description]) => <Toggle key={key} label={label} description={description} value={data.preferences.featureFlags[key]} onPress={() => toggleFeature(key, !data.preferences.featureFlags[key])} />)}</View>
      <View style={styles.section}><NexusText variant="title">Aparência e acessibilidade</NexusText><Toggle label="Movimento reduzido" description="Desliga animações não essenciais" value={data.preferences.reducedMotion} onPress={() => updatePreferences({ reducedMotion: !data.preferences.reducedMotion })} /><Toggle label="Feedback tátil" description="Vibração leve em ações importantes" value={data.preferences.haptics} onPress={() => updatePreferences({ haptics: !data.preferences.haptics })} /><Toggle label="Biblioteca de sons" description="Sons ambientes opcionais no Focus OS" value={data.preferences.ambientSoundsEnabled} onPress={() => updatePreferences({ ambientSoundsEnabled: !data.preferences.ambientSoundsEnabled })} /></View>
      <View style={styles.section}><NexusText variant="title">Segurança da atualização</NexusText><Card style={styles.security}><NexusText variant="subtitle">Armazenamento v{data.storageVersion}</NexusText><NexusText variant="caption" secondary>Backup automático antes da primeira migração, checkpoints locais e restauração da base anterior.</NexusText><View style={styles.actions}><Pressable onPress={() => void createCheckpoint("Checkpoint manual")} style={[styles.smallAction, { borderColor: colors.border }]}><NexusText>Criar checkpoint</NexusText></Pressable><Pressable onPress={() => void rollbackMigration()} style={[styles.smallAction, { borderColor: colors.warning }]}><NexusText color={colors.warning}>Restaurar pré-migração</NexusText></Pressable></View></Card></View>
      <NexusText variant="caption" secondary style={styles.footer}>A chave da OpenRouter nunca deve entrar no APK. Ela fica apenas no backend/Secrets.</NexusText>
    </Screen>
  );
}

function Toggle({ label, description, value, onPress }: { label: string; description: string; value: boolean; onPress: () => void }) { const { colors } = useNexus(); return <Pressable onPress={onPress} style={[styles.toggleRow, { backgroundColor: colors.surface, borderColor: colors.border }]}><View style={styles.flex}><NexusText variant="subtitle">{label}</NexusText><NexusText variant="caption" secondary>{description}</NexusText></View><View style={[styles.switch, { backgroundColor: value ? colors.primary : colors.surfaceAlt }]}><View style={[styles.knob, { transform: [{ translateX: value ? 20 : 0 }] }]} /></View></Pressable>; }
const styles = StyleSheet.create({ flex: { flex: 1 }, header: { gap: 9 }, profile: { marginTop: 20, flexDirection: "row", alignItems: "center", gap: 13 }, avatar: { width: 62, height: 62, borderRadius: 21, alignItems: "center", justifyContent: "center" }, moduleList: { marginTop: 18, gap: 9 }, mascotGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, mascotChoice: { width: "30%", minWidth: 96, flexGrow: 1, minHeight: 128, borderWidth: 1, borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 4 }, module: { minHeight: 78, borderWidth: 1, borderRadius: 19, padding: 13, flexDirection: "row", alignItems: "center", gap: 12 }, icon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" }, section: { marginTop: 24, gap: 10 }, toggleRow: { minHeight: 72, borderWidth: 1, borderRadius: 18, padding: 13, flexDirection: "row", alignItems: "center", gap: 10 }, switch: { width: 48, height: 28, borderRadius: 14, padding: 3 }, knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFFFFF" }, security: { gap: 10 }, actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, smallAction: { minHeight: 44, borderWidth: 1, borderRadius: 13, justifyContent: "center", paddingHorizontal: 12 }, footer: { marginTop: 28, marginBottom: 10, textAlign: "center" } });
