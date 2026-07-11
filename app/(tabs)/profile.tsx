import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { PixelMascot } from "@/components/PixelMascot";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import type { Profile, WidgetSize, WidgetStyle, WidgetProgressShape, ThemeId } from "@/types";
import { deepTitle } from "@/utils/attributes";
import { calculateLevel } from "@/utils/levels";
import { MASCOT_EVOLUTION_LABELS, calculateMascotEvolution } from "@/utils/attributes";
import { radii } from "@/theme/theme";

export { RouteErrorBoundary as ErrorBoundary };

type Tab = "profile" | "widget" | "appearance" | "system";

const THEMES: { id: ThemeId; label: string; accent: string }[] = [
  { id: "nexus", label: "Nexus", accent: "#8B5CF6" },
  { id: "amoled", label: "AMOLED", accent: "#A78BFA" },
  { id: "oneui", label: "One UI", accent: "#3D8EF7" },
  { id: "hud", label: "HUD", accent: "#00FFB3" },
  { id: "custom", label: "Personalizado", accent: "#FF4A6E" },
];

const WIDGET_STYLES: { id: WidgetStyle; label: string; description: string }[] = [
  { id: "solid", label: "Sólido", description: "Fundo sólido clássico" },
  { id: "amoled", label: "AMOLED", description: "Preto puro, zero luz" },
  { id: "translucent", label: "Translúcido", description: "Fundo semi-transparente" },
  { id: "pixel", label: "Pixel", description: "Estilo retrô pixelado" },
  { id: "minimalist", label: "Minimalista", description: "Apenas o essencial" },
];

const WIDGET_SIZES: { id: WidgetSize; label: string; desc: string }[] = [
  { id: "2x2", label: "2×2", desc: "Compacto" },
  { id: "4x2", label: "4×2", desc: "Padrão" },
  { id: "4x4", label: "4×4", desc: "Expandido" },
];

const PROGRESS_SHAPES: { id: WidgetProgressShape; label: string; icon: string }[] = [
  { id: "bar", label: "Barra", icon: "▬" },
  { id: "ring", label: "Anel", icon: "◎" },
  { id: "dots", label: "Pontos", icon: "•••" },
  { id: "text", label: "Texto", icon: "%" },
];

export default function ProfileScreen() {
  const { data, colors, updateProfile, updatePreferences, resetAll, importBackup, exportBackup, clearTemporary } = useNexus();
  const [tab, setTab] = useState<Tab>("profile");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState<Partial<Profile>>(data.profile ?? {});

  const profile = data.profile;
  const prefs = data.preferences;
  const widget = prefs.widget;
  const level = calculateLevel(data.progress.totalXp);
  const evolution = calculateMascotEvolution(data.progress.totalXp);
  const title = deepTitle(data.progress.totalXp, data.progress.currentStreak);

  const handleExport = async () => {
    try {
      const json = exportBackup();
      if (await Sharing.isAvailableAsync()) {
        // Write to a temp URI via base64 share
        await Sharing.shareAsync("data:application/json;base64," + btoa(unescape(encodeURIComponent(json))), {
          mimeType: "application/json",
          dialogTitle: "Exportar backup Nexus AI",
          UTI: "public.json",
        });
      } else {
        Alert.alert("Compartilhamento indisponível", "Não é possível exportar neste dispositivo/plataforma.");
      }
    } catch {
      Alert.alert("Erro ao exportar", "Não foi possível gerar o arquivo de backup.");
    }
  };

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const response = await fetch(result.assets[0].uri);
      const json = await response.text();
      await importBackup(json);
    } catch (e) {
      Alert.alert("Erro ao importar", e instanceof Error ? e.message : "Arquivo inválido.");
    }
  };

  const handleReset = () => {
    Alert.alert(
      "Resetar tudo?",
      "Todos os dados, XP, histórico e configurações serão apagados. Esta ação é irreversível.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Resetar tudo", style: "destructive", onPress: () => void resetAll() },
      ],
    );
  };

  const saveProfile = () => {
    if (!profileDraft.nickname?.trim() || !profileDraft.mainGoal?.trim()) return;
    updateProfile({ ...profileDraft, updatedAt: new Date().toISOString() });
    setEditingProfile(false);
  };

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <PixelMascot state="idle" size={52} />
          <View>
            <NexusText variant="mono" color={colors.primarySoft}>{MASCOT_EVOLUTION_LABELS[evolution]}</NexusText>
            <NexusText variant="title">{profile?.nickname ?? "Configurações"}</NexusText>
            <NexusText variant="caption" secondary>Nível {level.level} · {title}</NexusText>
          </View>
        </View>
        <View style={styles.xpBadge}>
          <NexusText variant="title" color={colors.primary}>{data.progress.totalXp}</NexusText>
          <NexusText variant="caption" secondary>XP</NexusText>
        </View>
      </View>

      {/* Tab switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBar}>
        {(["profile", "widget", "appearance", "system"] as Tab[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            style={[styles.tabChip, { backgroundColor: tab === t ? colors.primary : colors.surfaceAlt, borderColor: tab === t ? colors.primary : colors.border }]}
          >
            <NexusText variant="caption" color={tab === t ? "#fff" : colors.textSecondary}>
              {{ profile: "Perfil", widget: "Widget Studio", appearance: "Aparência", system: "Sistema" }[t]}
            </NexusText>
          </Pressable>
        ))}
      </ScrollView>

      {/* === PROFILE TAB === */}
      {tab === "profile" && profile ? (
        <View style={styles.tabContent}>
          <Card>
            <View style={styles.sectionHeader}>
              <NexusText variant="mono" color={colors.primarySoft}>INFORMAÇÕES</NexusText>
              {!editingProfile ? (
                <Pressable onPress={() => { setProfileDraft(profile); setEditingProfile(true); }}
                  style={[styles.editBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                  <NexusText variant="caption">Editar</NexusText>
                </Pressable>
              ) : null}
            </View>
            {editingProfile ? (
              <View style={styles.editForm}>
                <FormField
                  label="Apelido"
                  value={profileDraft.nickname ?? ""}
                  onChangeText={(v) => setProfileDraft((d) => ({ ...d, nickname: v }))}
                  placeholder="Como prefere ser chamado?"
                  maxLength={40}
                />
                <FormField
                  label="Missão principal"
                  value={profileDraft.mainGoal ?? ""}
                  onChangeText={(v) => setProfileDraft((d) => ({ ...d, mainGoal: v }))}
                  placeholder="Qual seu objetivo mais importante?"
                  maxLength={300}
                  multiline
                />
                <FormField
                  label="Prazo (opcional)"
                  value={profileDraft.deadline ?? ""}
                  onChangeText={(v) => setProfileDraft((d) => ({ ...d, deadline: v || undefined }))}
                  placeholder="AAAA-MM-DD"
                  maxLength={10}
                />
                <View style={styles.editActions}>
                  <NexusButton label="Salvar" onPress={saveProfile} style={styles.flex} />
                  <NexusButton label="Cancelar" variant="ghost" onPress={() => setEditingProfile(false)} style={styles.flex} />
                </View>
              </View>
            ) : (
              <View style={styles.infoGrid}>
                <InfoRow label="Apelido" value={profile.nickname} />
                <InfoRow label="Missão" value={profile.mainGoal} />
                <InfoRow label="Intensidade" value={profile.intensity} />
                <InfoRow label="Foco" value={profile.focusPeriod} />
                <InfoRow label="Energia" value={profile.energyLevel} />
                <InfoRow label="Tom" value={profile.assistantTone} />
                {profile.deadline ? <InfoRow label="Prazo" value={profile.deadline} /> : null}
              </View>
            )}
          </Card>

          {/* Notification preferences */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>NOTIFICAÇÕES</NexusText>
            <ToggleRow
              label="Lembretes diários"
              description="Receba um lembrete para revisar seu plano"
              value={prefs.notificationEnabled}
              onToggle={(v) => updatePreferences({ notificationEnabled: v })}
            />
            {prefs.notificationEnabled ? (
              <View style={styles.timeRow}>
                <NexusText variant="caption" secondary>Horário</NexusText>
                <TextInput
                  value={prefs.notificationTime}
                  onChangeText={(v) => updatePreferences({ notificationTime: v })}
                  style={[styles.timeInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                  maxLength={5}
                  keyboardType="numbers-and-punctuation"
                  placeholder="HH:MM"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            ) : null}
          </Card>

          {/* Haptics + reduced motion */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>ACESSIBILIDADE</NexusText>
            <ToggleRow label="Haptics" description="Vibração ao completar ações" value={prefs.haptics} onToggle={(v) => updatePreferences({ haptics: v })} />
            <ToggleRow label="Reduzir animações" description="Desativa efeitos de movimento" value={prefs.reducedMotion} onToggle={(v) => updatePreferences({ reducedMotion: v })} />
          </Card>
        </View>
      ) : null}

      {/* === WIDGET STUDIO === */}
      {tab === "widget" ? (
        <View style={styles.tabContent}>
          <NexusText secondary>Configure como o widget aparece na sua tela inicial. Cada opção reflete no widget Android em tempo real.</NexusText>

          {/* Preview mockup */}
          <View style={[styles.widgetPreview, {
            backgroundColor: widget.style === "amoled" ? "#000" : widget.style === "translucent" ? `${colors.background}CC` : colors.surface,
            borderColor: colors.primary,
            width: widget.size === "2x2" ? 160 : "100%",
            height: widget.size === "4x4" ? 200 : 110,
          }]}>
            <View style={styles.widgetTop}>
              {widget.showMascot ? <PixelMascot state="idle" size={widget.size === "2x2" ? 24 : 32} /> : null}
              <View style={styles.flex}>
                <NexusText variant="caption" color={colors.primarySoft}>NEXUS AI</NexusText>
                {widget.showMission ? (
                  <NexusText variant="caption" numberOfLines={1} secondary>
                    {data.activePlan?.mainMission.title.slice(0, 28) ?? "Missão principal"}
                  </NexusText>
                ) : null}
              </View>
              {widget.showStreak ? (
                <NexusText variant="mono" color={colors.warning}>♨ {data.progress.currentStreak}</NexusText>
              ) : null}
            </View>
            {widget.progressShape === "bar" ? (
              <ProgressBar progress={0.6} color={colors.primary} height={6} />
            ) : widget.progressShape === "ring" ? (
              <NexusText variant="mono" color={colors.primary} style={styles.center}>◎ 60%</NexusText>
            ) : widget.progressShape === "dots" ? (
              <NexusText color={colors.primary} style={styles.center}>●●●○○</NexusText>
            ) : (
              <NexusText variant="mono" color={colors.primary} style={styles.center}>60% concluído</NexusText>
            )}
          </View>

          {/* Size */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>TAMANHO DO WIDGET</NexusText>
            <View style={styles.chipRow}>
              {WIDGET_SIZES.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => updatePreferences({ widget: { size: s.id } })}
                  style={[styles.bigChip, { backgroundColor: widget.size === s.id ? `${colors.primary}20` : colors.surfaceAlt, borderColor: widget.size === s.id ? colors.primary : colors.border }]}
                >
                  <NexusText variant="title" color={widget.size === s.id ? colors.primarySoft : colors.text}>{s.label}</NexusText>
                  <NexusText variant="caption" secondary>{s.desc}</NexusText>
                </Pressable>
              ))}
            </View>
          </Card>

          {/* Style */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>ESTILO VISUAL</NexusText>
            <View style={styles.chipRow}>
              {WIDGET_STYLES.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => updatePreferences({ widget: { style: s.id, background: (s.id === "solid" || s.id === "amoled" || s.id === "translucent") ? s.id : "solid" } })}
                  style={[styles.styleChip, { backgroundColor: widget.style === s.id ? `${colors.primary}20` : colors.surfaceAlt, borderColor: widget.style === s.id ? colors.primary : colors.border }]}
                >
                  <NexusText variant="caption" color={widget.style === s.id ? colors.primarySoft : colors.text}>{s.label}</NexusText>
                  <NexusText variant="caption" secondary>{s.description}</NexusText>
                </Pressable>
              ))}
            </View>
          </Card>

          {/* Progress shape */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>INDICADOR DE PROGRESSO</NexusText>
            <View style={styles.chipRow}>
              {PROGRESS_SHAPES.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => updatePreferences({ widget: { progressShape: s.id, progressStyle: (s.id === "bar" || s.id === "text") ? s.id : "bar" } })}
                  style={[styles.shapeChip, { backgroundColor: widget.progressShape === s.id ? `${colors.primary}20` : colors.surfaceAlt, borderColor: widget.progressShape === s.id ? colors.primary : colors.border }]}
                >
                  <NexusText variant="title" color={widget.progressShape === s.id ? colors.primarySoft : colors.textSecondary}>{s.icon}</NexusText>
                  <NexusText variant="caption">{s.label}</NexusText>
                </Pressable>
              ))}
            </View>
          </Card>

          {/* Text size */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>TAMANHO DO TEXTO</NexusText>
            <View style={styles.chipRow}>
              {(["small", "medium", "large"] as const).map((size) => (
                <Pressable
                  key={size}
                  onPress={() => updatePreferences({ widget: { textSize: size } })}
                  style={[styles.sizeChip, { backgroundColor: widget.textSize === size ? `${colors.primary}20` : colors.surfaceAlt, borderColor: widget.textSize === size ? colors.primary : colors.border }]}
                >
                  <NexusText variant="caption" color={widget.textSize === size ? colors.primarySoft : colors.text}>
                    {{ small: "Pequeno", medium: "Médio", large: "Grande" }[size]}
                  </NexusText>
                </Pressable>
              ))}
            </View>
          </Card>

          {/* Toggles */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>CONTEÚDO</NexusText>
            <ToggleRow label="Mostrar mascote" value={widget.showMascot} onToggle={(v) => updatePreferences({ widget: { showMascot: v } })} />
            <ToggleRow label="Mostrar missão" value={widget.showMission} onToggle={(v) => updatePreferences({ widget: { showMission: v } })} />
            <ToggleRow label="Mostrar sequência" value={widget.showStreak} onToggle={(v) => updatePreferences({ widget: { showStreak: v } })} />
            <ToggleRow label="Modo privacidade" description="Oculta conteúdo sensível" value={widget.privacyMode} onToggle={(v) => updatePreferences({ widget: { privacyMode: v } })} />
          </Card>

          {/* Task count */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>TAREFAS EXIBIDAS</NexusText>
            <View style={styles.chipRow}>
              {([1, 2, 3] as const).map((n) => (
                <Pressable
                  key={n}
                  onPress={() => updatePreferences({ widget: { taskCount: n } })}
                  style={[styles.sizeChip, { backgroundColor: widget.taskCount === n ? `${colors.primary}20` : colors.surfaceAlt, borderColor: widget.taskCount === n ? colors.primary : colors.border }]}
                >
                  <NexusText variant="title" color={widget.taskCount === n ? colors.primarySoft : colors.text}>{n}</NexusText>
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
      ) : null}

      {/* === APPEARANCE TAB === */}
      {tab === "appearance" ? (
        <View style={styles.tabContent}>
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>TEMA</NexusText>
            <View style={styles.themeGrid}>
              {THEMES.map((theme) => (
                <Pressable
                  key={theme.id}
                  onPress={() => updatePreferences({ theme: theme.id })}
                  style={[styles.themeCard, {
                    backgroundColor: prefs.theme === theme.id ? `${theme.accent}20` : colors.surfaceAlt,
                    borderColor: prefs.theme === theme.id ? theme.accent : colors.border,
                  }]}
                >
                  <View style={[styles.themeAccent, { backgroundColor: theme.accent }]} />
                  <NexusText variant="caption" color={prefs.theme === theme.id ? theme.accent : colors.text}>{theme.label}</NexusText>
                </Pressable>
              ))}
            </View>
          </Card>

          {prefs.theme === "custom" ? (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>COR PERSONALIZADA</NexusText>
              <NexusText secondary variant="caption">Insira um código hex (#RRGGBB)</NexusText>
              <TextInput
                value={prefs.customAccent}
                onChangeText={(v) => updatePreferences({ customAccent: v })}
                style={[styles.hexInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                placeholder="#8B5CF6"
                placeholderTextColor={colors.textSecondary}
                maxLength={7}
                autoCapitalize="characters"
              />
              <View style={[styles.colorPreview, { backgroundColor: prefs.customAccent }]} />
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* === SYSTEM TAB === */}
      {tab === "system" ? (
        <View style={styles.tabContent}>
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>BACKUP E RESTAURAÇÃO</NexusText>
            <NexusText secondary variant="caption">Exporte seus dados como JSON. Seus XP, histórico e progresso ficam preservados.</NexusText>
            <NexusButton label="Exportar backup" icon="⬇" variant="secondary" onPress={() => void handleExport()} fullWidth />
            <NexusButton label="Importar backup" icon="⬆" variant="secondary" onPress={() => void handleImport()} fullWidth />
          </Card>

          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>DADOS DO APP</NexusText>
            <InfoRow label="ID de instalação" value={data.installationId.slice(0, 16) + "..."} />
            <InfoRow label="Versão de armazenamento" value={`v${data.storageVersion}`} />
            <InfoRow label="Dias no histórico" value={String(data.history.length)} />
            <InfoRow label="Sessões de foco" value={String(data.progress.focusSessions.length)} />
            <InfoRow label="Conquistas" value={String(data.progress.achievements.length)} />
            <NexusButton label="Limpar dados temporários" variant="ghost" compact onPress={() => void clearTemporary()} fullWidth />
          </Card>

          <Card style={[styles.dangerCard, { borderColor: `${colors.danger}44` }]}>
            <NexusText variant="mono" color={colors.danger}>ZONA DE PERIGO</NexusText>
            <NexusText secondary variant="caption">Esta ação apaga todos os dados, XP e histórico permanentemente.</NexusText>
            <NexusButton label="Resetar tudo" variant="danger" onPress={handleReset} fullWidth />
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

// ── Subcomponents ────────────────────────────────────────────────────────────
function FormField({
  label, value, onChangeText, placeholder, maxLength, multiline,
}: { label: string; value: string; onChangeText: (v: string) => void; placeholder: string; maxLength: number; multiline?: boolean }) {
  const { colors } = useNexus();
  return (
    <View style={styles.formField}>
      <NexusText variant="caption" secondary>{label}</NexusText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        maxLength={maxLength}
        multiline={multiline}
        style={[styles.formInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border, minHeight: multiline ? 60 : 44 }]}
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useNexus();
  return (
    <View style={[styles.infoRow, { borderTopColor: colors.border }]}>
      <NexusText variant="caption" secondary>{label}</NexusText>
      <NexusText variant="caption" numberOfLines={1}>{value}</NexusText>
    </View>
  );
}

function ToggleRow({ label, description, value, onToggle }: { label: string; description?: string; value: boolean; onToggle: (v: boolean) => void }) {
  const { colors } = useNexus();
  return (
    <Pressable
      onPress={() => onToggle(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[styles.toggleRow, { borderTopColor: colors.border }]}
    >
      <View style={styles.flex}>
        <NexusText variant="subtitle">{label}</NexusText>
        {description ? <NexusText variant="caption" secondary>{description}</NexusText> : null}
      </View>
      <View style={[styles.toggle, { backgroundColor: value ? colors.primary : colors.surfaceAlt, borderColor: value ? colors.primary : colors.border }]}>
        <View style={[styles.toggleKnob, { left: value ? 22 : 3, backgroundColor: value ? "#fff" : colors.textSecondary }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  xpBadge: { alignItems: "center" },
  tabBar: { gap: 8, paddingBottom: 14, paddingHorizontal: 2 },
  tabChip: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  tabContent: { gap: 14, paddingBottom: 30 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  editBtn: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  editForm: { gap: 14, marginTop: 10 },
  editActions: { flexDirection: "row", gap: 10 },
  formField: { gap: 6 },
  formInput: { borderRadius: radii.medium, borderWidth: 1, padding: 12, fontSize: 15 },
  infoGrid: { gap: 0 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, paddingTop: 10, borderTopWidth: 1, marginTop: 6 },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 12, marginTop: 12, borderTopWidth: 1, minHeight: 44 },
  toggle: { width: 48, height: 28, borderRadius: 14, borderWidth: 1, position: "relative" },
  toggleKnob: { position: "absolute", top: 4, width: 20, height: 20, borderRadius: 10 },
  timeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  timeInput: { borderRadius: radii.medium, borderWidth: 1, padding: 10, fontSize: 16, fontWeight: "700", width: 90, textAlign: "center" },
  hexInput: { borderRadius: radii.medium, borderWidth: 1, padding: 12, fontSize: 16, marginTop: 8, fontFamily: "monospace" },
  colorPreview: { height: 40, borderRadius: radii.medium, marginTop: 8 },
  themeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  themeCard: { width: "30%", flexGrow: 1, borderRadius: radii.medium, borderWidth: 1, padding: 12, alignItems: "center", gap: 8 },
  themeAccent: { width: 32, height: 32, borderRadius: 10 },
  // Widget Studio
  widgetPreview: { borderRadius: radii.large, borderWidth: 1.5, padding: 12, gap: 8, alignSelf: "center", overflow: "hidden" },
  widgetTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  bigChip: { borderRadius: radii.medium, borderWidth: 1, padding: 12, alignItems: "center", flex: 1, minWidth: 80 },
  styleChip: { borderRadius: radii.medium, borderWidth: 1, padding: 10, width: "48%", flexGrow: 1 },
  shapeChip: { borderRadius: radii.medium, borderWidth: 1, padding: 10, width: "22%", flexGrow: 1, alignItems: "center", gap: 4 },
  sizeChip: { borderRadius: radii.medium, borderWidth: 1, padding: 10, flex: 1, alignItems: "center" },
  dangerCard: { borderWidth: 1, gap: 12 },
});
