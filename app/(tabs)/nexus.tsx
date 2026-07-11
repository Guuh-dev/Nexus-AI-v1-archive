import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { PixelMascot } from "@/components/PixelMascot";
import { RouteErrorBoundary } from "@/components/ErrorBoundary";
import { useNexus } from "@/providers/NexusProvider";
import { sendBrainMessage } from "@/services/brain.service";
import { generateWeeklyReview } from "@/services/review.service";
import { buildBrainContext } from "@/utils/brain-context";
import { createId } from "@/utils/ids";
import { radii, spacing } from "@/theme/theme";
import type {
  BrainChat,
  BrainMemoryEntry,
  BrainMessage,
  BrainStore,
  WeeklyReview,
} from "@/types";

export { RouteErrorBoundary as ErrorBoundary };

// ─── Types ────────────────────────────────────────────────────────────────────
type MainTab = "brain" | "review";
type BrainPanel = "list" | "chat";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}sem`;
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max) + "…";
}

function autoTitle(chat: BrainChat): string {
  const first = chat.messages.find((m) => m.role === "user");
  if (!first) return "Nova conversa";
  return truncate(first.content, 40);
}

function defaultBrainStore(): BrainStore {
  return { chats: [], memory: [] };
}

// ─── Context suggestions based on plan/mission ────────────────────────────────
const BASE_SUGGESTIONS = [
  "Como estou indo em relação à minha missão?",
  "O que devo priorizar agora?",
  "Me ajuda a replanejar meu dia",
];

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function NexusScreen() {
  const nexus = useNexus();
  const { data, colors, saveWeeklyReview } = nexus;

  // Provider functions (assumed to exist per spec)
  const createBrainChat: () => string = (nexus as any).createBrainChat;
  const deleteBrainChat: (id: string) => void = (nexus as any).deleteBrainChat;
  const renameBrainChat: (id: string, title: string) => void = (nexus as any).renameBrainChat;
  const pinBrainChat: (id: string) => void = (nexus as any).pinBrainChat;
  const archiveBrainChat: (id: string) => void = (nexus as any).archiveBrainChat;
  const addBrainMessageToChat: (chatId: string, msg: BrainMessage) => void =
    (nexus as any).addBrainMessage;
  const updateBrainMemory: (entries: BrainMemoryEntry[]) => void =
    (nexus as any).updateBrainMemory;

  const brainStore: BrainStore = data.brainStore ?? defaultBrainStore();

  // ─── State ────────────────────────────────────────────────────────────────
  const [mainTab, setMainTab] = useState<MainTab>("brain");
  const [brainPanel, setBrainPanel] = useState<BrainPanel>("list");
  const [activeChatId, setActiveChatId] = useState<string | null>(
    brainStore.activeChatId ?? null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showMemorySheet, setShowMemorySheet] = useState(false);
  const [newMemoryKey, setNewMemoryKey] = useState("");
  const [newMemoryValue, setNewMemoryValue] = useState("");
  const [generatingReview, setGeneratingReview] = useState(false);
  const [currentReview, setCurrentReview] = useState<WeeklyReview | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const flatListRef = useRef<FlatList>(null);

  // ─── Derived ──────────────────────────────────────────────────────────────
  const activeChat = activeChatId
    ? brainStore.chats.find((c) => c.id === activeChatId) ?? null
    : null;

  const allChats = brainStore.chats;
  const memory = brainStore.memory ?? [];

  const filteredActive = allChats
    .filter((c) => !c.archived)
    .filter((c) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const filteredArchived = allChats.filter((c) => c.archived);

  const messages = activeChat?.messages.filter((m) => m.role !== "system") ?? [];

  const latestReview =
    currentReview ??
    (data.progress.weeklyReviews?.[data.progress.weeklyReviews.length - 1] ?? null);

  // ─── Auto-scroll on new message ───────────────────────────────────────────
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd?.({ animated: !data.preferences.reducedMotion });
      }, 80);
    }
  }, [messages.length, data.preferences.reducedMotion]);

  // ─── Chat management ──────────────────────────────────────────────────────
  const handleNewChat = useCallback(() => {
    if (typeof createBrainChat === "function") {
      const id = createBrainChat();
      setActiveChatId(id);
      setBrainPanel("chat");
      setInput("");
    } else {
      // Fallback: show error if provider function missing
      Alert.alert("Erro", "Função createBrainChat não está disponível.");
    }
  }, [createBrainChat]);

  const handleOpenChat = useCallback((chat: BrainChat) => {
    setActiveChatId(chat.id);
    setBrainPanel("chat");
    setInput("");
  }, []);

  const handleBackToList = useCallback(() => {
    abortRef.current?.abort();
    setSending(false);
    setBrainPanel("list");
  }, []);

  const handleRenameChat = useCallback(
    (chatId: string, currentTitle: string) => {
      Alert.prompt(
        "Renomear conversa",
        "Digite um novo título:",
        (text) => {
          if (text?.trim() && typeof renameBrainChat === "function") {
            renameBrainChat(chatId, text.trim());
          }
        },
        "plain-text",
        currentTitle,
      );
    },
    [renameBrainChat],
  );

  const handleChatContextMenu = useCallback(
    (chat: BrainChat) => {
      const options: Array<{ label: string; action: () => void; destructive?: boolean }> = [
        {
          label: "Renomear",
          action: () => handleRenameChat(chat.id, chat.title || autoTitle(chat)),
        },
        {
          label: chat.pinned ? "Desafixar" : "Fixar",
          action: () => typeof pinBrainChat === "function" && pinBrainChat(chat.id),
        },
        {
          label: chat.archived ? "Desarquivar" : "Arquivar",
          action: () => typeof archiveBrainChat === "function" && archiveBrainChat(chat.id),
        },
        {
          label: "Deletar",
          destructive: true,
          action: () => {
            Alert.alert(
              "Deletar conversa",
              "Esta ação não pode ser desfeita.",
              [
                { text: "Cancelar", style: "cancel" },
                {
                  text: "Deletar",
                  style: "destructive",
                  onPress: () => {
                    if (typeof deleteBrainChat === "function") {
                      deleteBrainChat(chat.id);
                      if (activeChatId === chat.id) {
                        setBrainPanel("list");
                        setActiveChatId(null);
                      }
                    }
                  },
                },
              ],
            );
          },
        },
      ];

      Alert.alert(
        chat.title || autoTitle(chat),
        undefined,
        [
          ...options.map((o) => ({
            text: o.label,
            style: (o.destructive ? "destructive" : "default") as "destructive" | "default",
            onPress: o.action,
          })),
          { text: "Cancelar", style: "cancel" },
        ],
      );
    },
    [activeChatId, archiveBrainChat, deleteBrainChat, handleRenameChat, pinBrainChat],
  );

  // ─── Send message ─────────────────────────────────────────────────────────
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || sending || !activeChatId) return;

      const userText = text.trim();
      setInput("");
      setSending(true);

      const userMsg: BrainMessage = {
        id: createId("brain-msg"),
        role: "user",
        content: userText,
        createdAt: new Date().toISOString(),
      };

      if (typeof addBrainMessageToChat === "function") {
        addBrainMessageToChat(activeChatId, userMsg);
      }

      abortRef.current = new AbortController();
      const contextSnapshot = buildBrainContext(data);
      const priorMessages = (activeChat?.messages ?? [])
        .filter((m) => m.role !== "system")
        .slice(-8)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

      try {
        const result = await sendBrainMessage(
          [...priorMessages, { role: "user" as const, content: userText }],
          contextSnapshot,
          data.installationId,
          abortRef.current.signal,
        );

        if (result.error === "cancelled") return;

        const assistantMsg: BrainMessage = {
          id: createId("brain-msg"),
          role: "assistant",
          content: result.error && !result.reply ? "Não consegui responder agora. Tente novamente." : result.reply,
          createdAt: new Date().toISOString(),
          error: !!result.error && result.error !== "offline" && result.error !== "rate_limit",
        };

        if (typeof addBrainMessageToChat === "function") {
          addBrainMessageToChat(activeChatId, assistantMsg);
        }

        // Auto-rename chat from first user message if title is empty
        if (typeof renameBrainChat === "function" && activeChat) {
          const currentTitle = activeChat.title;
          if (!currentTitle || currentTitle === "Nova conversa") {
            renameBrainChat(activeChatId, truncate(userText, 40));
          }
        }
      } finally {
        setSending(false);
        abortRef.current = null;
      }
    },
    [
      activeChatId,
      activeChat,
      addBrainMessageToChat,
      data,
      renameBrainChat,
      sending,
    ],
  );

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    setSending(false);
  }, []);

  // ─── Memory manager ───────────────────────────────────────────────────────
  const handleDeleteMemory = useCallback(
    (id: string) => {
      const updated = memory.filter((m) => m.id !== id);
      if (typeof updateBrainMemory === "function") {
        updateBrainMemory(updated);
      }
    },
    [memory, updateBrainMemory],
  );

  const handleAddMemory = useCallback(() => {
    if (!newMemoryKey.trim() || !newMemoryValue.trim()) return;
    const entry: BrainMemoryEntry = {
      id: createId("mem"),
      key: newMemoryKey.trim(),
      value: newMemoryValue.trim(),
      source: "user",
      updatedAt: new Date().toISOString(),
    };
    if (typeof updateBrainMemory === "function") {
      updateBrainMemory([...memory, entry]);
    }
    setNewMemoryKey("");
    setNewMemoryValue("");
  }, [memory, newMemoryKey, newMemoryValue, updateBrainMemory]);

  // ─── Weekly review ────────────────────────────────────────────────────────
  const handleGenerateReview = useCallback(async () => {
    setGeneratingReview(true);
    try {
      const review = await generateWeeklyReview(data);
      setCurrentReview(review);
      saveWeeklyReview(review);
    } catch {
      // silent — keep existing review
    } finally {
      setGeneratingReview(false);
    }
  }, [data, saveWeeklyReview]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* ── Top header with sub-tabs ── */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerRow}>
            <PixelMascot state={sending ? "thinking" : "idle"} size={38} />
            <View style={styles.headerTitles}>
              <NexusText variant="mono" color={colors.primarySoft}>NEXUS AI</NexusText>
              <NexusText variant="subtitle">Sua IA de missão</NexusText>
            </View>
            <View style={styles.tabRow}>
              {(["brain", "review"] as MainTab[]).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setMainTab(t)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mainTab === t }}
                  style={[
                    styles.tabChip,
                    {
                      backgroundColor: mainTab === t ? colors.primary : colors.surfaceAlt,
                      borderColor: mainTab === t ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <NexusText
                    variant="caption"
                    color={mainTab === t ? "#fff" : colors.textSecondary}
                  >
                    {t === "brain" ? "Brain" : "Revisão"}
                  </NexusText>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* ── Main content ── */}
        {mainTab === "brain" ? (
          brainPanel === "list" ? (
            <BrainListPanel
              chats={filteredActive}
              archivedChats={filteredArchived}
              searchQuery={searchQuery}
              showArchived={showArchived}
              colors={colors}
              onSearchChange={setSearchQuery}
              onNewChat={handleNewChat}
              onOpenChat={handleOpenChat}
              onToggleArchived={() => setShowArchived((v) => !v)}
              onLongPressChat={handleChatContextMenu}
            />
          ) : (
            <BrainChatPanel
              chat={activeChat}
              messages={messages}
              memory={memory}
              input={input}
              sending={sending}
              colors={colors}
              flatListRef={flatListRef}
              onBack={handleBackToList}
              onRename={() =>
                activeChat &&
                handleRenameChat(activeChat.id, activeChat.title || autoTitle(activeChat))
              }
              onMenuPress={() => activeChat && handleChatContextMenu(activeChat)}
              onInputChange={setInput}
              onSend={sendMessage}
              onCancel={handleCancel}
              onOpenMemory={() => setShowMemorySheet(true)}
              reducedMotion={data.preferences.reducedMotion}
            />
          )
        ) : (
          <ReviewPanel
            review={latestReview}
            generating={generatingReview}
            colors={colors}
            previousReviews={data.progress.weeklyReviews ?? []}
            onGenerate={() => void handleGenerateReview()}
          />
        )}

        {/* ── Memory Manager Sheet ── */}
        <MemoryManagerSheet
          visible={showMemorySheet}
          memory={memory}
          newKey={newMemoryKey}
          newValue={newMemoryValue}
          colors={colors}
          onClose={() => setShowMemorySheet(false)}
          onDeleteEntry={handleDeleteMemory}
          onKeyChange={setNewMemoryKey}
          onValueChange={setNewMemoryValue}
          onAddEntry={handleAddMemory}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PANEL A: Brain List
// ─────────────────────────────────────────────────────────────────────────────
type BrainListPanelProps = {
  chats: BrainChat[];
  archivedChats: BrainChat[];
  searchQuery: string;
  showArchived: boolean;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  onSearchChange: (q: string) => void;
  onNewChat: () => void;
  onOpenChat: (chat: BrainChat) => void;
  onToggleArchived: () => void;
  onLongPressChat: (chat: BrainChat) => void;
};

function BrainListPanel({
  chats,
  archivedChats,
  searchQuery,
  showArchived,
  colors,
  onSearchChange,
  onNewChat,
  onOpenChat,
  onToggleArchived,
  onLongPressChat,
}: BrainListPanelProps) {
  return (
    <View style={styles.flex}>
      {/* List header */}
      <View style={[styles.listHeader, { borderBottomColor: colors.border }]}>
        <NexusText variant="title">Nexus Brain</NexusText>
        <Pressable
          onPress={onNewChat}
          style={[styles.newChatBtn, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
          accessibilityLabel="Nova conversa"
        >
          <NexusText variant="caption" color="#fff">+ Novo chat</NexusText>
        </Pressable>
      </View>

      {/* Search */}
      <View style={[styles.searchBar, { borderBottomColor: colors.border }]}>
        <TextInput
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder="Buscar conversas..."
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.searchInput,
            { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        />
      </View>

      {chats.length === 0 && archivedChats.length === 0 ? (
        <View style={styles.emptyState}>
          <PixelMascot state="idle" size={72} />
          <NexusText variant="title" style={styles.center}>Nexus Brain</NexusText>
          <NexusText secondary style={styles.center}>
            Comece uma conversa com o Nexus Brain. Tudo fica salvo localmente.
          </NexusText>
          <Pressable
            onPress={onNewChat}
            style={[styles.emptyNewBtn, { backgroundColor: colors.primary }]}
          >
            <NexusText color="#fff" variant="subtitle">+ Nova conversa</NexusText>
          </Pressable>
        </View>
      ) : (
        <ScrollView style={styles.flex} showsVerticalScrollIndicator={false}>
          {chats.map((chat) => (
            <ChatListItem
              key={chat.id}
              chat={chat}
              colors={colors}
              onPress={() => onOpenChat(chat)}
              onLongPress={() => onLongPressChat(chat)}
            />
          ))}

          {archivedChats.length > 0 && (
            <View style={styles.archivedSection}>
              <Pressable
                onPress={onToggleArchived}
                style={styles.archivedToggle}
                accessibilityRole="button"
              >
                <NexusText variant="caption" color={colors.textSecondary}>
                  {showArchived ? "▾" : "▸"} Chats arquivados ({archivedChats.length})
                </NexusText>
              </Pressable>
              {showArchived &&
                archivedChats.map((chat) => (
                  <ChatListItem
                    key={chat.id}
                    chat={chat}
                    colors={colors}
                    onPress={() => onOpenChat(chat)}
                    onLongPress={() => onLongPressChat(chat)}
                  />
                ))}
            </View>
          )}
          <View style={styles.listBottom} />
        </ScrollView>
      )}
    </View>
  );
}

type ChatListItemProps = {
  chat: BrainChat;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  onPress: () => void;
  onLongPress: () => void;
};

function ChatListItem({ chat, colors, onPress, onLongPress }: ChatListItemProps) {
  const title = chat.title || autoTitle(chat);
  const lastMsg = [...chat.messages].reverse().find((m) => m.role !== "system");
  const preview = lastMsg ? truncate(lastMsg.content, 60) : "Conversa vazia";

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.chatItem,
        {
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          borderBottomColor: colors.border,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.chatItemLeft}>
        <View style={styles.chatItemTitleRow}>
          {chat.pinned && (
            <NexusText variant="caption" color={colors.primary}>📌 </NexusText>
          )}
          <NexusText variant="subtitle" numberOfLines={1} style={styles.flex}>
            {title}
          </NexusText>
        </View>
        <NexusText variant="caption" secondary numberOfLines={1}>{preview}</NexusText>
      </View>
      <NexusText variant="caption" secondary>{timeAgo(chat.updatedAt)}</NexusText>
    </Pressable>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PANEL B: Active Chat
// ─────────────────────────────────────────────────────────────────────────────
type BrainChatPanelProps = {
  chat: BrainChat | null;
  messages: BrainMessage[];
  memory: BrainMemoryEntry[];
  input: string;
  sending: boolean;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  flatListRef: React.RefObject<FlatList>;
  onBack: () => void;
  onRename: () => void;
  onMenuPress: () => void;
  onInputChange: (text: string) => void;
  onSend: (text: string) => void;
  onCancel: () => void;
  onOpenMemory: () => void;
  reducedMotion: boolean;
};

function BrainChatPanel({
  chat,
  messages,
  memory,
  input,
  sending,
  colors,
  flatListRef,
  onBack,
  onRename,
  onMenuPress,
  onInputChange,
  onSend,
  onCancel,
  onOpenMemory,
}: BrainChatPanelProps) {
  const title = chat ? (chat.title || autoTitle(chat)) : "Nova conversa";
  const charCount = input.length;
  const showCount = charCount > 3000;

  return (
    <View style={styles.flex}>
      {/* Chat header */}
      <View style={[styles.chatHeader, { borderBottomColor: colors.border }]}>
        <Pressable onPress={onBack} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Voltar">
          <NexusText color={colors.primary} variant="subtitle">‹</NexusText>
        </Pressable>
        <Pressable onPress={onRename} style={styles.chatTitleBtn} accessibilityRole="button">
          <NexusText variant="subtitle" numberOfLines={1} style={styles.chatTitleText}>{title}</NexusText>
        </Pressable>
        <Pressable onPress={onMenuPress} style={styles.menuBtn} accessibilityRole="button" accessibilityLabel="Mais opções">
          <NexusText color={colors.textSecondary}>•••</NexusText>
        </Pressable>
      </View>

      {/* Memory indicator bar */}
      {memory.length > 0 && (
        <Pressable
          onPress={onOpenMemory}
          style={[styles.memoryBar, { backgroundColor: colors.surfaceAlt, borderBottomColor: colors.border }]}
          accessibilityRole="button"
          accessibilityLabel="Ver memórias ativas"
        >
          <NexusText variant="mono" color={colors.primarySoft}>MEM</NexusText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.memoryChipsScroll}>
            {memory.slice(0, 5).map((m) => (
              <View key={m.id} style={[styles.memChip, { backgroundColor: `${colors.primary}22`, borderColor: `${colors.primary}44` }]}>
                <NexusText variant="caption" color={colors.primarySoft} numberOfLines={1}>{m.key}</NexusText>
              </View>
            ))}
            {memory.length > 5 && (
              <View style={[styles.memChip, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <NexusText variant="caption" secondary>+{memory.length - 5}</NexusText>
              </View>
            )}
          </ScrollView>
        </Pressable>
      )}

      {/* Messages */}
      {messages.length === 0 ? (
        <View style={styles.emptyChatState}>
          <PixelMascot state="idle" size={64} />
          <NexusText variant="title" style={styles.center}>Comece a conversa</NexusText>
          <NexusText secondary style={styles.center}>
            Pergunte sobre sua missão, progresso ou peça sugestões.
          </NexusText>
          <View style={styles.suggestionsGrid}>
            {BASE_SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => onSend(s)}
                style={[styles.suggestionChip, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              >
                <NexusText variant="caption">{s}</NexusText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messageListContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: m }) => <MessageBubble message={m} colors={colors} onRetry={() => {}} />}
          ListFooterComponent={
            sending ? (
              <View style={[styles.bubble, styles.bubbleAssistant, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ThinkingDots color={colors.primary} />
              </View>
            ) : null
          }
        />
      )}

      {/* Context suggestions when input empty + has messages */}
      {messages.length > 0 && !sending && !input.trim() && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickSuggestScroll}
          style={styles.quickSuggestBar}
        >
          {BASE_SUGGESTIONS.map((s) => (
            <Pressable
              key={s}
              onPress={() => onSend(s)}
              style={[styles.quickSuggestChip, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            >
              <NexusText variant="caption" numberOfLines={1}>{s}</NexusText>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Input area */}
      <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <View style={styles.inputWrapper}>
          <TextInput
            value={input}
            onChangeText={onInputChange}
            placeholder="Pergunte ao Nexus Brain..."
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.textInput,
              { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
            multiline
            maxLength={4000}
            returnKeyType="send"
            blurOnSubmit
            onSubmitEditing={() => void onSend(input)}
          />
          {showCount && (
            <NexusText
              variant="caption"
              color={charCount > 3800 ? colors.danger : colors.textSecondary}
              style={styles.charCount}
            >
              {charCount}/4000
            </NexusText>
          )}
        </View>
        <View style={styles.inputActions}>
          {sending ? (
            <Pressable
              onPress={onCancel}
              style={[styles.actionBtn, { backgroundColor: `${colors.danger}22`, borderColor: `${colors.danger}44` }]}
              accessibilityRole="button"
              accessibilityLabel="Cancelar resposta"
            >
              <NexusText color={colors.danger} variant="caption">✕</NexusText>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void onSend(input)}
              disabled={!input.trim()}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensagem"
              style={[
                styles.sendBtn,
                { backgroundColor: input.trim() ? colors.primary : colors.surfaceAlt },
              ]}
            >
              <NexusText color={input.trim() ? "#fff" : colors.textSecondary}>▶</NexusText>
            </Pressable>
          )}
        </View>
      </View>

      {/* Replanejar hoje quick action */}
      <View style={[styles.replanBar, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
        <Pressable
          onPress={() => void onSend("Me ajuda a replanejar meu dia de hoje")}
          style={[styles.replanBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
          accessibilityRole="button"
        >
          <NexusText variant="caption" color={colors.primarySoft}>⚡ Replanejar hoje</NexusText>
        </Pressable>
      </View>
    </View>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
type MessageBubbleProps = {
  message: BrainMessage;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  onRetry: () => void;
};

function MessageBubble({ message: m, colors, onRetry }: MessageBubbleProps) {
  const isUser = m.role === "user";
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant]}>
      {!isUser && <PixelMascot state="idle" size={24} />}
      <View
        style={[
          styles.bubble,
          isUser
            ? [styles.bubbleUser, { backgroundColor: colors.primary }]
            : [
                styles.bubbleAssistant,
                {
                  backgroundColor: m.error ? `${colors.danger}11` : colors.surface,
                  borderColor: m.error ? `${colors.danger}44` : colors.border,
                },
              ],
        ]}
      >
        <NexusText
          variant="body"
          color={isUser ? "#fff" : m.error ? colors.danger : colors.text}
        >
          {m.content}
        </NexusText>
        <NexusText variant="caption" color={isUser ? "rgba(255,255,255,0.6)" : colors.textSecondary} style={styles.bubbleTime}>
          {new Date(m.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
        </NexusText>
        {m.error && (
          <Pressable onPress={onRetry} style={styles.retryBtn}>
            <NexusText variant="caption" color={colors.primary}>Tentar novamente</NexusText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ─── Thinking dots ────────────────────────────────────────────────────────────
function ThinkingDots({ color }: { color: string }) {
  return (
    <View style={styles.dotsRow}>
      <ActivityIndicator size="small" color={color} />
      <NexusText variant="caption" color={color}> Digitando...</NexusText>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Memory Manager Sheet
// ─────────────────────────────────────────────────────────────────────────────
type MemoryManagerSheetProps = {
  visible: boolean;
  memory: BrainMemoryEntry[];
  newKey: string;
  newValue: string;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  onClose: () => void;
  onDeleteEntry: (id: string) => void;
  onKeyChange: (v: string) => void;
  onValueChange: (v: string) => void;
  onAddEntry: () => void;
};

function MemoryManagerSheet({
  visible,
  memory,
  newKey,
  newValue,
  colors,
  onClose,
  onDeleteEntry,
  onKeyChange,
  onValueChange,
  onAddEntry,
}: MemoryManagerSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeader}>
          <NexusText variant="title">Memória do Brain</NexusText>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
            <NexusText color={colors.textSecondary} variant="subtitle">✕</NexusText>
          </Pressable>
        </View>
        <NexusText secondary style={styles.sheetDesc}>
          Memórias persistem entre todas as conversas.
        </NexusText>

        <ScrollView style={styles.memoryList} showsVerticalScrollIndicator={false}>
          {memory.length === 0 ? (
            <NexusText secondary style={[styles.center, { marginTop: spacing.lg }]}>
              Nenhuma memória salva ainda.
            </NexusText>
          ) : (
            memory.map((entry) => (
              <View
                key={entry.id}
                style={[styles.memoryRow, { borderBottomColor: colors.border }]}
              >
                <View style={styles.flex}>
                  <NexusText variant="caption" color={colors.primarySoft}>{entry.key}</NexusText>
                  <NexusText variant="body" numberOfLines={2}>{entry.value}</NexusText>
                </View>
                <Pressable
                  onPress={() => onDeleteEntry(entry.id)}
                  style={[styles.deleteMemBtn, { backgroundColor: `${colors.danger}22` }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Deletar memória ${entry.key}`}
                >
                  <NexusText variant="caption" color={colors.danger}>✕</NexusText>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>

        {/* Add memory form */}
        <View style={[styles.addMemForm, { borderTopColor: colors.border }]}>
          <NexusText variant="mono" color={colors.primarySoft}>ADICIONAR MEMÓRIA</NexusText>
          <TextInput
            value={newKey}
            onChangeText={onKeyChange}
            placeholder="Chave (ex: hobby, profissão)"
            placeholderTextColor={colors.textSecondary}
            style={[styles.memInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
          />
          <TextInput
            value={newValue}
            onChangeText={onValueChange}
            placeholder="Valor"
            placeholderTextColor={colors.textSecondary}
            style={[styles.memInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            multiline
          />
          <NexusButton
            label="Adicionar"
            onPress={onAddEntry}
            disabled={!newKey.trim() || !newValue.trim()}
            fullWidth
          />
        </View>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Review Panel
// ─────────────────────────────────────────────────────────────────────────────
type ReviewPanelProps = {
  review: WeeklyReview | null;
  generating: boolean;
  colors: ReturnType<typeof import("@/theme/theme").getColors>;
  previousReviews: WeeklyReview[];
  onGenerate: () => void;
};

function ReviewPanel({ review, generating, colors, previousReviews, onGenerate }: ReviewPanelProps) {
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.reviewContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.reviewHeader}>
        <NexusText variant="mono" color={colors.primarySoft}>REVISÃO SEMANAL</NexusText>
        <NexusText variant="display">Como foi a semana?</NexusText>
        <NexusText secondary>A IA analisa seu desempenho e prepara recomendações.</NexusText>
      </View>

      <NexusButton
        label={generating ? "Gerando revisão..." : "Gerar revisão desta semana"}
        icon={generating ? undefined : "◎"}
        loading={generating}
        onPress={onGenerate}
        fullWidth
      />

      {review ? (
        <View style={styles.reviewCards}>
          {/* Stats */}
          <View style={styles.statsRow}>
            <StatCard
              value={`${review.completionRate}%`}
              label="Conclusão"
              color={review.completionRate >= 70 ? colors.success : colors.warning}
            />
            <StatCard value={String(review.totalXp)} label="XP ganho" color={colors.primary} />
            <StatCard value={`${review.totalFocusMinutes}m`} label="Foco total" color={colors.primarySoft} />
          </View>

          {/* Insight */}
          <Card style={[styles.insightCard, { backgroundColor: `${colors.primary}0D` }]}>
            <NexusText variant="mono" color={colors.primarySoft}>PRINCIPAL INSIGHT</NexusText>
            <NexusText variant="subtitle">"{review.topInsight}"</NexusText>
          </Card>

          {/* Summary */}
          <Card>
            <NexusText variant="mono" color={colors.primarySoft}>RESUMO</NexusText>
            <NexusText>{review.summary}</NexusText>
          </Card>

          {/* Category breakdown with visual bars */}
          {Object.keys(review.categoryBreakdown).length > 0 && (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>DISTRIBUIÇÃO</NexusText>
              {(() => {
                const entries = Object.entries(review.categoryBreakdown).sort(([, a], [, b]) => b - a).slice(0, 5);
                const max = entries[0]?.[1] ?? 1;
                return entries.map(([cat, count]) => (
                  <View key={cat} style={styles.barRow}>
                    <NexusText variant="caption" style={styles.barLabel}>
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </NexusText>
                    <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                      <View
                        style={[
                          styles.barFill,
                          { backgroundColor: colors.primary, width: `${Math.round((count / max) * 100)}%` },
                        ]}
                      />
                    </View>
                    <NexusText variant="caption" color={colors.primary} style={styles.barCount}>
                      {count}
                    </NexusText>
                  </View>
                ));
              })()}
            </Card>
          )}

          {/* Achievements */}
          {review.achievements.length > 0 && (
            <Card>
              <NexusText variant="mono" color={colors.success}>CONQUISTAS DA SEMANA</NexusText>
              {review.achievements.map((a, i) => (
                <View key={i} style={styles.achievementRow}>
                  <NexusText color={colors.success}>◆</NexusText>
                  <NexusText variant="caption">{a}</NexusText>
                </View>
              ))}
            </Card>
          )}

          {/* Next week focus */}
          <Card style={[styles.nextWeekCard, { borderColor: `${colors.warning}44` }]}>
            <NexusText variant="mono" color={colors.warning}>FOCO DA PRÓXIMA SEMANA</NexusText>
            <NexusText variant="subtitle">{review.nextWeekFocus}</NexusText>
          </Card>

          {/* Recommendations */}
          {review.recommendations.length > 0 && (
            <Card>
              <NexusText variant="mono" color={colors.primarySoft}>RECOMENDAÇÕES</NexusText>
              {review.recommendations.map((r, i) => (
                <View key={i} style={styles.recRow}>
                  <View style={[styles.recDot, { backgroundColor: colors.primary }]} />
                  <NexusText variant="caption" style={styles.flex}>{r}</NexusText>
                </View>
              ))}
            </Card>
          )}

          <NexusText variant="caption" secondary style={styles.center}>
            Fonte: {review.source === "ai" ? "Nexus IA" : "Análise local"} •{" "}
            {new Date(review.generatedAt).toLocaleDateString("pt-BR")}
          </NexusText>

          {/* Previous reviews */}
          {previousReviews.length > 1 && (
            <View style={styles.prevReviews}>
              <NexusText variant="mono" color={colors.textSecondary}>REVISÕES ANTERIORES</NexusText>
              {previousReviews
                .slice(0, -1)
                .reverse()
                .slice(0, 4)
                .map((r, i) => (
                  <View key={i} style={[styles.prevReviewRow, { borderColor: colors.border }]}>
                    <NexusText variant="caption">
                      {new Date(r.generatedAt).toLocaleDateString("pt-BR")}
                    </NexusText>
                    <NexusText variant="caption" color={colors.primary}>
                      {r.completionRate}% · {r.totalXp} XP
                    </NexusText>
                  </View>
                ))}
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyReview}>
          <PixelMascot state="sleeping" size={64} />
          <NexusText secondary style={styles.center}>
            Nenhuma revisão gerada ainda. Clique em "Gerar revisão" para começar.
          </NexusText>
        </View>
      )}
    </ScrollView>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ value, label, color }: { value: string; label: string; color: string }) {
  const { colors } = useNexus();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <NexusText variant="title" color={color}>{value}</NexusText>
      <NexusText variant="caption" secondary style={styles.center}>{label}</NexusText>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: "center" },
  container: { flex: 1 },

  // Header
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: 52,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerTitles: { flex: 1 },
  tabRow: { flexDirection: "row", gap: 6 },
  tabChip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  // List panel
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  newChatBtn: {
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  searchBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  searchInput: {
    borderRadius: radii.medium,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  chatItemLeft: { flex: 1, gap: 3 },
  chatItemTitleRow: { flexDirection: "row", alignItems: "center" },
  archivedSection: { paddingTop: spacing.sm },
  archivedToggle: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  listBottom: { height: 32 },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },
  emptyNewBtn: {
    borderRadius: radii.large,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: spacing.sm,
  },

  // Chat panel
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  backBtn: { padding: spacing.sm, minWidth: 36, alignItems: "center" },
  chatTitleBtn: { flex: 1, paddingVertical: 4 },
  chatTitleText: { flex: 1 },
  menuBtn: { padding: spacing.sm, minWidth: 36, alignItems: "center" },

  // Memory bar
  memoryBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  memoryChipsScroll: { flex: 1 },
  memChip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6,
    maxWidth: 120,
  },

  // Messages
  messageListContent: {
    padding: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginBottom: 4 },
  bubbleRowUser: { justifyContent: "flex-end" },
  bubbleRowAssistant: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "80%",
    borderRadius: radii.large,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  bubbleUser: { alignSelf: "flex-end" },
  bubbleAssistant: { alignSelf: "flex-start" },
  bubbleTime: { marginTop: 2 },
  retryBtn: { marginTop: 6 },
  dotsRow: { flexDirection: "row", alignItems: "center" },

  // Empty chat
  emptyChatState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },
  suggestionsGrid: { gap: 8, width: "100%" },
  suggestionChip: {
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: 12,
  },

  // Quick suggestions bar
  quickSuggestBar: { maxHeight: 46 },
  quickSuggestScroll: {
    paddingHorizontal: spacing.md,
    gap: 8,
    alignItems: "center",
  },
  quickSuggestChip: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  // Input bar
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
  },
  inputWrapper: { flex: 1 },
  textInput: {
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: 12,
    fontSize: 15,
    lineHeight: 21,
    maxHeight: 120,
  },
  charCount: { textAlign: "right", marginTop: 3 },
  inputActions: { paddingBottom: 2, gap: 6 },
  sendBtn: { width: 44, height: 44, borderRadius: radii.medium, alignItems: "center", justifyContent: "center" },
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.medium,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },

  // Replan bar
  replanBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "flex-start",
  },
  replanBtn: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  // Memory sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  sheet: {
    borderTopLeftRadius: radii.large,
    borderTopRightRadius: radii.large,
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: 40,
    maxHeight: "75%",
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(128,128,128,0.4)",
    alignSelf: "center",
    marginVertical: spacing.sm,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  sheetDesc: { marginBottom: spacing.md },
  memoryList: { maxHeight: 260 },
  memoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deleteMemBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.small,
    alignItems: "center",
    justifyContent: "center",
  },
  addMemForm: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  memInput: {
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: 10,
    fontSize: 14,
  },

  // Review
  reviewContent: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 },
  reviewHeader: { gap: spacing.xs },
  reviewCards: { gap: spacing.md },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  statCard: {
    flex: 1,
    alignItems: "center",
    borderRadius: radii.large,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  insightCard: { gap: 10 },
  achievementRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  nextWeekCard: { gap: 8 },
  recRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 8 },
  recDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  barLabel: { width: 90 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 4 },
  barCount: { width: 24, textAlign: "right" },
  emptyReview: { alignItems: "center", gap: spacing.md, paddingTop: 40 },
  prevReviews: { gap: spacing.sm },
  prevReviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radii.medium,
    padding: 10,
  },
});
