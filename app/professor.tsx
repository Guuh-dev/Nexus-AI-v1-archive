import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ProfessorOwl } from "@/components/ProfessorOwl";
import type { ProfessorOwlState } from "@/components/ProfessorOwl";
import { NexusText } from "@/components/ui/NexusText";
import { NexusButton } from "@/components/ui/NexusButton";
import { Card } from "@/components/ui/Card";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { radii, spacing } from "@/theme/theme";
import type { ProfessorMessage, Roadmap } from "@/types";
import { createId } from "@/utils/ids";

export { RouteErrorBoundary as ErrorBoundary };

const AMBER = "#F59E0B";
const AMBER_SOFT = "#FDE68A";

type ScreenState = "intro" | "roadmap-form" | "roadmap-loading" | "roadmap-view" | "variety" | "chat";
type TargetLevel = Roadmap["targetLevel"];

const TARGET_LEVELS: { value: TargetLevel; label: string }[] = [
  { value: "básico", label: "Básico" },
  { value: "intermediário", label: "Intermediário" },
  { value: "avançado", label: "Avançado" },
  { value: "especialista", label: "Especialista" },
];

function GridBackground({ colors }: { colors: { border: string } }) {
  const lines = Array.from({ length: 12 }, (_, i) => i);
  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {lines.map((i) => (
        <View
          key={`h-${i}`}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: `${(i / 12) * 100}%`,
            height: 1,
            backgroundColor: colors.border,
            opacity: 0.3,
          }}
        />
      ))}
      {lines.map((i) => (
        <View
          key={`v-${i}`}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${(i / 12) * 100}%`,
            width: 1,
            backgroundColor: colors.border,
            opacity: 0.3,
          }}
        />
      ))}
    </View>
  );
}

export default function ProfessorScreen() {
  const { data, colors, updateProfessor, addProfessorMessage } = useNexus();
  const profile = data.profile;
  const professor = data.professor;
  const nickname = profile?.nickname ?? "Estudante";

  const [screenState, setScreenState] = useState<ScreenState>(() => {
    if (professor?.roadmap) return "roadmap-view";
    if (professor?.preferVariety) return "variety";
    return "intro";
  });
  const [owlState, setOwlState] = useState<ProfessorOwlState>("idle");
  const [subject, setSubject] = useState(professor?.roadmapSubject ?? "");
  const [targetLevel, setTargetLevel] = useState<TargetLevel>("intermediário");
  const [roadmapError, setRoadmapError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const professorMessages = professor?.conversations ?? [];
  const roadmap = professor?.roadmap ?? null;

  const subtitle =
    screenState === "intro" ? "Olá! Sou seu parceiro de aprendizado."
    : screenState === "roadmap-form" ? "Vamos criar seu roadmap personalizado."
    : screenState === "roadmap-loading" ? "Preparando seu roadmap..."
    : screenState === "roadmap-view" ? "Seu roadmap está pronto!"
    : screenState === "variety" ? "Modo exploração ativado!"
    : "Conversando com o Professor";

  const handleWantsRoadmap = useCallback(() => {
    setOwlState("happy");
    setTimeout(() => setOwlState("talking"), 600);
    updateProfessor({ hasInteracted: true, wantsRoadmap: true, preferVariety: false });
    setScreenState("roadmap-form");
  }, [updateProfessor]);

  const handleWantsVariety = useCallback(() => {
    setOwlState("happy");
    updateProfessor({ hasInteracted: true, wantsRoadmap: false, preferVariety: true });
    setScreenState("variety");
  }, [updateProfessor]);

  const handleNotNow = useCallback(() => {
    updateProfessor({ hasInteracted: true });
    router.back();
  }, [updateProfessor]);

  const handleCreateRoadmap = useCallback(async () => {
    if (!subject.trim() || !profile) return;
    setRoadmapError("");
    setOwlState("thinking");
    setScreenState("roadmap-loading");
    updateProfessor({ roadmapSubject: subject });
    try {
      const response = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          targetLevel,
          profile: {
            mainGoal: profile.mainGoal,
            skillLevel: profile.skillLevel,
            availableMinutes: profile.availableMinutes,
          },
          clientId: data.installationId,
          requestId: createId("roadmap"),
        }),
      });
      const json = await response.json() as { roadmap?: Roadmap; error?: { message: string } };
      if (!response.ok || !json.roadmap) {
        throw new Error(json.error?.message ?? "Erro ao criar roadmap");
      }
      const roadmapWithId: Roadmap = {
        ...json.roadmap,
        id: createId("roadmap"),
        createdAt: new Date().toISOString(),
        currentStageIndex: 0,
        source: "ai",
      };
      updateProfessor({
        wantsRoadmap: true,
        roadmapSubject: subject,
        targetLevel,
        roadmap: roadmapWithId,
      });
      setOwlState("happy");
      setScreenState("roadmap-view");
    } catch (e) {
      setRoadmapError(e instanceof Error ? e.message : "Tente novamente.");
      setOwlState("idle");
      setScreenState("roadmap-form");
    }
  }, [subject, targetLevel, profile, data.installationId, updateProfessor]);

  const handleSendChat = useCallback(async () => {
    if (!chatInput.trim() || chatSending || !profile) return;
    const text = chatInput.trim();
    setChatInput("");
    setChatSending(true);
    setOwlState("thinking");

    addProfessorMessage({ role: "user", content: text });

    try {
      const contextMessages = professorMessages.slice(-10).map((m) => ({
        role: m.role === "professor" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      }));

      const roadmapContext = roadmap
        ? `\nRoadmap atual: "${roadmap.subject}" — ${roadmap.stages.length} etapas, nível ${roadmap.targetLevel}.`
        : "";

      const contextSnapshot = `Usuário: ${nickname}. Missão: ${profile.mainGoal}.${roadmapContext}`;

      const response = await fetch("/api/brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...contextMessages,
            { role: "user", content: text },
          ],
          contextSnapshot: `Você é o Professor Nexus, um coruja sábia. ${contextSnapshot}`,
          clientId: data.installationId,
          requestId: createId("prof-chat"),
        }),
      });
      const json = await response.json() as { reply?: string; error?: { message: string } };
      if (!response.ok || !json.reply) throw new Error(json.error?.message ?? "Erro.");
      addProfessorMessage({ role: "professor", content: json.reply });
      setOwlState("talking");
      setTimeout(() => setOwlState("idle"), 2000);
    } catch {
      addProfessorMessage({ role: "professor", content: "Desculpe, não consegui responder agora. Tente novamente!" });
      setOwlState("idle");
    } finally {
      setChatSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatInput, chatSending, profile, addProfessorMessage, professorMessages, roadmap, nickname, data.installationId]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["top", "left", "right"]}>
      <GridBackground colors={colors} />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Voltar">
          <NexusText color={colors.textSecondary}>← Voltar</NexusText>
        </Pressable>
        <NexusText variant="mono" color={AMBER} style={styles.headerTitle}>PROFESSOR NEXUS</NexusText>
        {screenState === "chat" ? (
          <Pressable onPress={() => setScreenState(roadmap ? "roadmap-view" : "intro")} style={styles.backBtn} accessibilityRole="button">
            <NexusText color={colors.textSecondary} style={{ fontSize: 11 }}>Roadmap</NexusText>
          </Pressable>
        ) : <View style={{ width: 60 }} />}
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        {screenState !== "chat" ? (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Owl */}
            <View style={styles.owlSection}>
              <ProfessorOwl state={owlState} size={120} />
              <NexusText variant="caption" color={AMBER_SOFT} style={styles.subtitle}>{subtitle}</NexusText>
            </View>

            {/* STATE A: Intro */}
            {screenState === "intro" && (
              <View style={styles.section}>
                <Card style={styles.speechBubble}>
                  <NexusText style={{ marginBottom: spacing.sm }}>
                    Olá, <NexusText color={AMBER}>{nickname}</NexusText>! Sou o Professor Nexus, seu parceiro de aprendizado no Nexus AI.
                  </NexusText>
                  <NexusText style={{ marginBottom: spacing.sm }} secondary>
                    Você quer dominar algo específico e ter um roadmap completo para isso...
                  </NexusText>
                  <NexusText secondary>
                    ...ou prefere explorar variedades de habilidades?
                  </NexusText>
                </Card>

                <View style={styles.choiceGroup}>
                  <NexusButton
                    fullWidth
                    label="Quero dominar algo específico →"
                    onPress={handleWantsRoadmap}
                    style={{ borderColor: AMBER, marginBottom: spacing.sm }}
                  />
                  <NexusButton
                    fullWidth
                    label="Prefiro variedade de aprendizado"
                    variant="secondary"
                    onPress={handleWantsVariety}
                    style={{ marginBottom: spacing.sm }}
                  />
                  <Pressable onPress={handleNotNow} style={styles.skipBtn} accessibilityRole="button">
                    <NexusText variant="caption" secondary>Não agora, mas poderei falar com você depois.</NexusText>
                  </Pressable>
                </View>
              </View>
            )}

            {/* STATE B: Roadmap form */}
            {screenState === "roadmap-form" && (
              <View style={styles.section}>
                <Card style={styles.speechBubble}>
                  <NexusText>
                    Perfeito! Me conta: o que você quer se tornar especialista?
                  </NexusText>
                </Card>

                <TextInput
                  value={subject}
                  onChangeText={setSubject}
                  placeholder="Ex: Desenvolvimento web com React, Machine Learning, Design UI..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={[styles.textInput, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
                  accessibilityLabel="Assunto para aprender"
                />

                <NexusText variant="caption" secondary style={{ marginBottom: spacing.xs }}>Até qual nível?</NexusText>
                <View style={styles.levelRow}>
                  {TARGET_LEVELS.map((lvl) => (
                    <Pressable
                      key={lvl.value}
                      onPress={() => setTargetLevel(lvl.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: targetLevel === lvl.value }}
                      style={[
                        styles.levelChip,
                        {
                          backgroundColor: targetLevel === lvl.value ? `${AMBER}22` : colors.surface,
                          borderColor: targetLevel === lvl.value ? AMBER : colors.border,
                        },
                      ]}
                    >
                      <NexusText
                        variant="caption"
                        color={targetLevel === lvl.value ? AMBER : colors.textSecondary}
                      >
                        {lvl.label}
                      </NexusText>
                    </Pressable>
                  ))}
                </View>

                {roadmapError ? (
                  <NexusText variant="caption" color={colors.danger} style={{ marginBottom: spacing.sm }}>
                    {roadmapError}
                  </NexusText>
                ) : null}

                <NexusButton
                  fullWidth
                  label="Criar meu roadmap →"
                  onPress={handleCreateRoadmap}
                  disabled={!subject.trim()}
                  style={{ borderColor: AMBER }}
                />
              </View>
            )}

            {/* STATE: Loading */}
            {screenState === "roadmap-loading" && (
              <View style={styles.section}>
                <Card style={[styles.speechBubble, { alignItems: "center" }]}>
                  <ActivityIndicator color={AMBER} size="large" style={{ marginBottom: spacing.md }} />
                  <NexusText style={{ textAlign: "center" }}>
                    Montando seu roadmap para <NexusText color={AMBER}>{subject}</NexusText>...
                  </NexusText>
                  <NexusText secondary style={{ textAlign: "center", marginTop: spacing.xs }}>
                    Isso pode levar alguns segundos.
                  </NexusText>
                </Card>
              </View>
            )}

            {/* STATE C: Roadmap View */}
            {screenState === "roadmap-view" && roadmap && (
              <View style={styles.section}>
                {/* Summary Card */}
                <Card elevated style={{ marginBottom: spacing.md }}>
                  <View style={styles.roadmapHeader}>
                    <NexusText variant="subtitle" color={AMBER}>{roadmap.subject}</NexusText>
                    <NexusText variant="caption" color={AMBER_SOFT}>{roadmap.targetLevel}</NexusText>
                  </View>
                  <NexusText secondary style={{ marginBottom: spacing.sm }}>{roadmap.description}</NexusText>
                  <View style={styles.roadmapStats}>
                    <View style={styles.statItem}>
                      <NexusText variant="mono" color={AMBER}>{roadmap.stages.length}</NexusText>
                      <NexusText variant="caption" secondary>etapas</NexusText>
                    </View>
                    <View style={styles.statItem}>
                      <NexusText variant="mono" color={AMBER}>{roadmap.totalDays}</NexusText>
                      <NexusText variant="caption" secondary>dias estimados</NexusText>
                    </View>
                    <View style={styles.statItem}>
                      <NexusText variant="mono" color={AMBER}>
                        {roadmap.stages.filter((s) => s.completed).length}/{roadmap.stages.length}
                      </NexusText>
                      <NexusText variant="caption" secondary>concluídas</NexusText>
                    </View>
                  </View>
                  {/* Progress bar */}
                  <View style={[styles.progressTrack, { backgroundColor: colors.surfaceAlt }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: AMBER,
                          width: `${(roadmap.stages.filter((s) => s.completed).length / Math.max(1, roadmap.stages.length)) * 100}%`,
                        },
                      ]}
                    />
                  </View>
                </Card>

                {/* Stages list */}
                <NexusText variant="caption" secondary style={{ marginBottom: spacing.sm }}>ETAPAS DO ROADMAP</NexusText>
                {roadmap.stages.slice(0, 4).map((stage, i) => (
                  <Card
                    key={stage.id}
                    style={[
                      styles.stageCard,
                      {
                        borderColor: stage.completed
                          ? colors.success
                          : i === roadmap.currentStageIndex
                          ? AMBER
                          : colors.border,
                        marginBottom: spacing.sm,
                      },
                    ]}
                  >
                    <View style={styles.stageRow}>
                      <View style={[styles.stageNum, { backgroundColor: stage.completed ? `${colors.success}22` : `${AMBER}22` }]}>
                        <NexusText variant="mono" color={stage.completed ? colors.success : AMBER}>
                          {stage.order < 10 ? `0${stage.order}` : String(stage.order)}
                        </NexusText>
                      </View>
                      <View style={{ flex: 1 }}>
                        <NexusText variant="subtitle" style={{ marginBottom: 2 }}>{stage.title}</NexusText>
                        <NexusText variant="caption" secondary>{stage.estimatedDays} dias estimados</NexusText>
                      </View>
                      {stage.completed && (
                        <NexusText color={colors.success} style={{ fontSize: 18 }}>✓</NexusText>
                      )}
                    </View>
                  </Card>
                ))}
                {roadmap.stages.length > 4 && (
                  <NexusText variant="caption" secondary style={{ textAlign: "center", marginBottom: spacing.md }}>
                    + {roadmap.stages.length - 4} etapas adicionais
                  </NexusText>
                )}

                <View style={styles.actionRow}>
                  <NexusButton
                    label="Ver roadmap completo"
                    onPress={() => router.push("/roadmap-detail")}
                    variant="secondary"
                    style={{ flex: 1, marginRight: spacing.sm }}
                  />
                  <NexusButton
                    label="Conversar"
                    onPress={() => setScreenState("chat")}
                    style={{ flex: 1, borderColor: AMBER }}
                  />
                </View>
              </View>
            )}

            {/* STATE E: Variety */}
            {screenState === "variety" && (
              <View style={styles.section}>
                <Card style={styles.speechBubble}>
                  <NexusText style={{ marginBottom: spacing.sm }}>
                    Ótima escolha! Vou sugerir habilidades variadas baseadas na sua missão.
                  </NexusText>
                  <NexusText secondary>{profile?.mainGoal ?? "Continue explorando!"}</NexusText>
                </Card>

                <NexusText variant="caption" secondary style={{ marginBottom: spacing.sm }}>HABILIDADES SUGERIDAS</NexusText>
                {generateVarietySkills(profile?.mainGoal ?? "").map((skill, i) => (
                  <Card key={i} style={{ marginBottom: spacing.sm }}>
                    <View style={styles.skillRow}>
                      <NexusText color={AMBER} style={{ marginRight: spacing.sm, fontSize: 20 }}>{skill.icon}</NexusText>
                      <View style={{ flex: 1 }}>
                        <NexusText variant="subtitle">{skill.title}</NexusText>
                        <NexusText variant="caption" secondary>{skill.description}</NexusText>
                      </View>
                    </View>
                  </Card>
                ))}

                <NexusButton
                  fullWidth
                  label="Ok, combinado!"
                  onPress={() => router.back()}
                  style={{ marginTop: spacing.md, borderColor: AMBER }}
                />
                <Pressable
                  onPress={() => { setScreenState("intro"); setOwlState("idle"); }}
                  style={[styles.skipBtn, { marginTop: spacing.sm }]}
                  accessibilityRole="button"
                >
                  <NexusText variant="caption" secondary>Mudar para roadmap específico</NexusText>
                </Pressable>
              </View>
            )}
          </ScrollView>
        ) : (
          /* STATE D: Chat */
          <View style={{ flex: 1 }}>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={styles.chatContent}
              showsVerticalScrollIndicator={false}
            >
              {professorMessages.length === 0 && (
                <View style={styles.chatEmpty}>
                  <NexusText secondary style={{ textAlign: "center" }}>
                    Como posso te ajudar com seu aprendizado hoje?
                  </NexusText>
                </View>
              )}
              {professorMessages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.chatMsg,
                    msg.role === "professor"
                      ? [styles.profMsg, { backgroundColor: `${AMBER}18`, borderColor: `${AMBER}44` }]
                      : [styles.userMsg, { backgroundColor: `${colors.primary}22`, borderColor: `${colors.primary}44` }],
                  ]}
                >
                  {msg.role === "professor" && (
                    <NexusText variant="caption" color={AMBER} style={{ marginBottom: 2 }}>Professor Nexus</NexusText>
                  )}
                  <NexusText>{msg.content}</NexusText>
                </View>
              ))}
              {chatSending && (
                <View style={[styles.chatMsg, styles.profMsg, { backgroundColor: `${AMBER}18`, borderColor: `${AMBER}44` }]}>
                  <ActivityIndicator size="small" color={AMBER} />
                </View>
              )}
            </ScrollView>

            {/* Chat input */}
            <View style={[styles.chatBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Pergunte ao Professor..."
                placeholderTextColor={colors.textSecondary}
                style={[styles.chatInput, { color: colors.text }]}
                multiline
                maxLength={1000}
                returnKeyType="send"
                onSubmitEditing={handleSendChat}
                accessibilityLabel="Mensagem para o Professor"
              />
              <Pressable
                onPress={handleSendChat}
                disabled={chatSending || !chatInput.trim()}
                accessibilityRole="button"
                accessibilityLabel="Enviar"
                style={[styles.sendBtn, { backgroundColor: chatInput.trim() && !chatSending ? AMBER : colors.surfaceAlt }]}
              >
                <NexusText color={chatInput.trim() && !chatSending ? "#000" : colors.textSecondary}>→</NexusText>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function generateVarietySkills(mainGoal: string): Array<{ icon: string; title: string; description: string }> {
  const lower = mainGoal.toLowerCase();
  if (lower.includes("desenvolv") || lower.includes("programaç") || lower.includes("código")) {
    return [
      { icon: "⚡", title: "Lógica de Programação", description: "Base essencial para qualquer linguagem ou framework" },
      { icon: "🎨", title: "Fundamentos de UI/UX", description: "Crie interfaces que as pessoas realmente querem usar" },
      { icon: "📊", title: "Git e Controle de Versão", description: "Colabore e gerencie projetos como um profissional" },
    ];
  }
  if (lower.includes("financ") || lower.includes("investimento") || lower.includes("dinheiro")) {
    return [
      { icon: "📈", title: "Educação Financeira Básica", description: "Controle gastos, construa reservas e invista com segurança" },
      { icon: "🏦", title: "Renda Fixa e Tesouro", description: "Investimentos de baixo risco para iniciantes" },
      { icon: "📉", title: "Análise de Risco", description: "Entenda como proteger seu patrimônio no longo prazo" },
    ];
  }
  return [
    { icon: "🧠", title: "Aprendizado Acelerado", description: "Técnicas para absorver conhecimento com mais eficiência" },
    { icon: "⏱️", title: "Gestão de Tempo", description: "Elimine distrações e maximize sua produtividade diária" },
    { icon: "✍️", title: "Escrita Efetiva", description: "Comunique ideias com clareza em qualquer contexto" },
  ];
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 13 },
  backBtn: { minWidth: 60 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingBottom: 40, alignItems: "center" },
  owlSection: { alignItems: "center", paddingVertical: spacing.xl },
  subtitle: { marginTop: spacing.sm, textAlign: "center" },
  section: { width: "100%", maxWidth: 480 },
  speechBubble: { marginBottom: spacing.lg },
  choiceGroup: { width: "100%", marginBottom: spacing.xl },
  skipBtn: { alignItems: "center", paddingVertical: spacing.sm },
  textInput: {
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: spacing.md,
    marginBottom: spacing.md,
    minHeight: 80,
    textAlignVertical: "top",
    fontFamily: "monospace",
    fontSize: 14,
  },
  levelRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.lg },
  levelChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  roadmapHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.xs },
  roadmapStats: { flexDirection: "row", gap: spacing.lg, marginBottom: spacing.md },
  statItem: { alignItems: "center" },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  stageCard: { padding: spacing.md },
  stageRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  stageNum: { width: 40, height: 40, borderRadius: radii.small, alignItems: "center", justifyContent: "center" },
  actionRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl },
  skillRow: { flexDirection: "row", alignItems: "center" },
  // Chat
  chatContent: { padding: spacing.lg, paddingBottom: 20, flexGrow: 1 },
  chatEmpty: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 60 },
  chatMsg: { borderRadius: radii.medium, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, maxWidth: "90%" },
  profMsg: { alignSelf: "flex-start" },
  userMsg: { alignSelf: "flex-end" },
  chatBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  chatInput: { flex: 1, maxHeight: 100, fontSize: 14, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
