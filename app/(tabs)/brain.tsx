import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { router } from "expo-router";
import { PixelMascot } from "@/components/PixelMascot";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { Screen } from "@/components/ui/Screen";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";

export { RouteErrorBoundary as ErrorBoundary };

export default function BrainScreen() {
  const {
    data, colors, brainGenerating, createConversation, selectConversation, renameConversation,
    archiveConversation, deleteConversation, sendBrainMessage, regenerateLastBrainAnswer, cancelBrain,
  } = useNexus();
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const active = data.brainConversations.find((item) => item.id === data.activeConversationId);
  const conversations = useMemo(() => data.brainConversations
    .filter((item) => !item.archived && (!query.trim() || `${item.title} ${item.summary}`.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [data.brainConversations, query]);
  const contextLabels = [
    data.profile?.mainGoal ? "Missão" : null,
    data.activePlan ? "Plano de hoje" : null,
    data.history.length ? `${data.history.length} dias` : null,
    data.progress.focusSessions.length ? "Foco" : null,
    data.brainMemories.filter((item) => item.enabled).length ? `${data.brainMemories.filter((item) => item.enabled).length} memórias` : null,
  ].filter(Boolean) as string[];

  const ensureConversation = () => {
    if (active) return active.id;
    return createConversation();
  };
  const submit = () => {
    const clean = message.trim();
    if (!clean || brainGenerating) return;
    const id = ensureConversation();
    setMessage("");
    void sendBrainMessage(clean, id);
  };

  if (!data.preferences.featureFlags.brain) return <Screen scroll={false}><View style={styles.disabled}><PixelMascot state="sleeping" size={72} /><NexusText variant="title">Nexus Brain desativado</NexusText><NexusText secondary style={styles.center}>Ative o módulo na Central Nexus. Suas conversas e memórias continuam guardadas.</NexusText><NexusButton label="Abrir Central" onPress={() => router.push("/(tabs)/profile")} /></View></Screen>;

  return (
    <>
      <Screen>
        <View style={styles.header}>
          <View style={styles.brand}>
            <PixelMascot state={brainGenerating ? "focused" : "idle"} size={52} />
            <View style={styles.flex}>
              <NexusText variant="mono" color={colors.primarySoft}>NEXUS BRAIN</NexusText>
              <NexusText variant="title">Seu copiloto com memória.</NexusText>
            </View>
          </View>
          <View style={styles.headerButtons}>
            <NexusButton label="Conversas" icon="☰" variant="secondary" compact onPress={() => setShowLibrary(true)} />
            <NexusButton label="Novo" icon="＋" compact onPress={() => createConversation()} />
          </View>
        </View>

        <Card style={styles.contextCard}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <NexusText variant="mono" color={colors.success}>CONTEXTO ATIVO</NexusText>
              <NexusText variant="caption" secondary>Somente um pacote compacto e relevante é enviado temporariamente à IA.</NexusText>
            </View>
            <Pressable onPress={() => router.push("/memories")} style={styles.linkButton}><NexusText color={colors.primarySoft}>Revisar</NexusText></Pressable>
          </View>
          <View style={styles.chips}>{contextLabels.map((label) => <View key={label} style={[styles.chip, { backgroundColor: `${colors.primary}16`, borderColor: `${colors.primary}44` }]}><NexusText variant="caption">{label}</NexusText></View>)}</View>
        </Card>

        {active ? (
          <>
            <View style={styles.chatHeader}>
              <Pressable onPress={() => { setRenameValue(active.title); setRenameOpen(true); }} style={styles.flex}>
                <NexusText variant="title" numberOfLines={1}>{active.title}</NexusText>
                <NexusText variant="caption" secondary>{active.messages.length} mensagens • toque para renomear</NexusText>
              </Pressable>
              <Pressable onPress={() => archiveConversation(active.id, true)} style={styles.iconButton}><NexusText>⌁</NexusText></Pressable>
              <Pressable onPress={() => deleteConversation(active.id)} style={styles.iconButton}><NexusText color={colors.danger}>×</NexusText></Pressable>
            </View>
            <View style={styles.messages}>
              {active.messages.length === 0 ? (
                <Card style={[styles.emptyChat, { borderColor: `${colors.primary}44` }]}>
                  <NexusText variant="display">O que está pegando hoje?</NexusText>
                  <NexusText secondary>Peça para reorganizar o dia, analisar progresso, transformar uma ideia em tarefa ou proteger sua missão quando a energia cair.</NexusText>
                  <View style={styles.suggestions}>
                    {["Estou cansado. Reduz meu plano sem abandonar a missão.", "Qual é o próximo passo mais importante?", "Analise meu padrão de adiamentos."].map((text) => (
                      <Pressable key={text} onPress={() => setMessage(text)} style={[styles.suggestion, { borderColor: colors.border }]}><NexusText variant="caption">{text}</NexusText></Pressable>
                    ))}
                  </View>
                </Card>
              ) : active.messages.map((item) => (
                <View key={item.id} style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.aiBubble, { backgroundColor: item.role === "user" ? `${colors.primary}25` : colors.surface, borderColor: item.role === "user" ? `${colors.primary}55` : colors.border }]}>
                  <NexusText variant="mono" color={item.role === "user" ? colors.primarySoft : colors.success}>{item.role === "user" ? "VOCÊ" : "NEXUS"}</NexusText>
                  <NexusText>{item.content || (item.status === "streaming" ? "Pensando…" : "")}</NexusText>
                  {item.status === "cancelled" ? <NexusText variant="caption" secondary>Resposta interrompida</NexusText> : null}
                </View>
              ))}
            </View>
          </>
        ) : (
          <Card style={styles.emptyChat}><NexusText variant="display">Uma nova conversa, sem amnésia.</NexusText><NexusText secondary>As conversas ficam organizadas localmente. Memórias compartilhadas podem ser revisadas e apagadas por você.</NexusText><NexusButton label="Começar conversa" onPress={() => createConversation()} /></Card>
        )}

        <Card elevated style={styles.composer}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Converse com o Nexus…"
            placeholderTextColor={colors.textSecondary}
            multiline
            maxLength={4000}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
            accessibilityLabel="Mensagem para o Nexus Brain"
          />
          <View style={styles.composerActions}>
            {brainGenerating ? <NexusButton label="Cancelar" variant="danger" compact onPress={cancelBrain} /> : <NexusButton label="Regenerar" variant="ghost" compact disabled={!active?.messages.some((item) => item.role === "user")} onPress={() => void regenerateLastBrainAnswer(active?.id)} />}
            <NexusButton label="Enviar" icon="↑" compact disabled={!message.trim() || brainGenerating} onPress={submit} />
          </View>
          <NexusText variant="caption" secondary>A IA pode sugerir mudanças, mas tarefas e planos só mudam após sua confirmação.</NexusText>
        </Card>
      </Screen>

      <Modal visible={showLibrary} transparent animationType="fade" onRequestClose={() => setShowLibrary(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <Card elevated style={styles.library}>
            <View style={styles.rowBetween}><NexusText variant="title">Conversas</NexusText><Pressable onPress={() => setShowLibrary(false)} style={styles.iconButton}><NexusText variant="title">×</NexusText></Pressable></View>
            <TextInput value={query} onChangeText={setQuery} placeholder="Pesquisar conversas" placeholderTextColor={colors.textSecondary} style={[styles.search, { color: colors.text, borderColor: colors.border }]} />
            <View style={styles.libraryList}>
              {conversations.map((item) => <Pressable key={item.id} onPress={() => { selectConversation(item.id); setShowLibrary(false); }} style={[styles.conversationRow, { borderColor: item.id === active?.id ? colors.primary : colors.border }]}><View style={styles.flex}><NexusText variant="subtitle" numberOfLines={1}>{item.title}</NexusText><NexusText variant="caption" secondary numberOfLines={2}>{item.summary || `${item.messages.length} mensagens`}</NexusText></View><NexusText secondary>›</NexusText></Pressable>)}
              {conversations.length === 0 ? <NexusText secondary>Nenhuma conversa encontrada.</NexusText> : null}
            </View>
            <NexusButton label="Nova conversa" icon="＋" onPress={() => { createConversation(); setShowLibrary(false); }} />
          </Card>
        </View>
      </Modal>

      <Modal visible={renameOpen} transparent animationType="fade" onRequestClose={() => setRenameOpen(false)}>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}><Card elevated style={styles.renameCard}><NexusText variant="title">Renomear conversa</NexusText><TextInput value={renameValue} onChangeText={setRenameValue} maxLength={120} style={[styles.search, { color: colors.text, borderColor: colors.border }]} /><View style={styles.composerActions}><NexusButton label="Cancelar" variant="ghost" onPress={() => setRenameOpen(false)} style={styles.flex} /><NexusButton label="Salvar" onPress={() => { if (active) renameConversation(active.id, renameValue); setRenameOpen(false); }} style={styles.flex} /></View></Card></View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({ disabled: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }, center: { textAlign: "center" },
  flex: { flex: 1 }, header: { gap: 12, marginBottom: 6 }, brand: { flexDirection: "row", alignItems: "center", gap: 12 }, headerButtons: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  contextCard: { gap: 12, marginTop: 10 }, rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }, linkButton: { minHeight: 42, minWidth: 58, alignItems: "center", justifyContent: "center" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  chatHeader: { marginTop: 22, flexDirection: "row", alignItems: "center", gap: 8 }, iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }, messages: { gap: 10, marginTop: 12 }, bubble: { maxWidth: "94%", borderWidth: 1, borderRadius: 18, padding: 14, gap: 7 }, userBubble: { alignSelf: "flex-end", borderBottomRightRadius: 6 }, aiBubble: { alignSelf: "flex-start", borderBottomLeftRadius: 6 },
  emptyChat: { marginTop: 18, gap: 14 }, suggestions: { gap: 8 }, suggestion: { borderWidth: 1, borderRadius: 14, minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }, composer: { marginTop: 16, marginBottom: 8, gap: 10 }, input: { minHeight: 92, maxHeight: 220, borderWidth: 1, borderRadius: 15, padding: 13, textAlignVertical: "top", fontSize: 16 }, composerActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  overlay: { flex: 1, justifyContent: "center", padding: 14 }, library: { width: "100%", maxWidth: 680, maxHeight: "88%", alignSelf: "center", gap: 13 }, search: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, fontSize: 16 }, libraryList: { gap: 8 }, conversationRow: { minHeight: 70, borderWidth: 1, borderRadius: 15, padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }, renameCard: { width: "100%", maxWidth: 520, alignSelf: "center", gap: 14 },
});
