import { useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";
import { quickCapture } from "@/services/quick-capture.service";
import type { QuickCaptureResult } from "@/types";
import { radii, spacing } from "@/theme/theme";

const CATEGORY_LABELS: Record<string, string> = {
  desenvolvimento: "Desenvolvimento",
  estudos: "Estudos",
  dinheiro: "Dinheiro",
  saude: "Saúde",
  organizacao: "Organização",
  pessoal: "Pessoal",
};

const PRIORITY_LABELS: Record<string, string> = {
  alta: "Alta",
  media: "Média",
  baixa: "Baixa",
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onAdd: (result: QuickCaptureResult) => void;
};

export function QuickCapture({ visible, onClose, onAdd }: Props) {
  const { data, colors } = useNexus();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QuickCaptureResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleCapture = async () => {
    if (!input.trim() || !data.profile) return;
    setLoading(true);
    setError(null);
    setResult(null);
    abortRef.current = new AbortController();
    try {
      const captured = await quickCapture(
        input.trim(),
        {
          priorities: data.profile.priorities,
          mainGoal: data.profile.mainGoal,
          availableMinutes: data.profile.availableMinutes,
        },
        data.installationId,
        abortRef.current.signal,
      );
      setResult(captured);
    } catch {
      setError("Não foi possível processar a captura. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!result) return;
    onAdd(result);
    setInput("");
    setResult(null);
    setError(null);
    onClose();
  };

  const handleClose = () => {
    abortRef.current?.abort();
    setInput("");
    setResult(null);
    setError(null);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <NexusText variant="mono" color={colors.primarySoft}>CAPTURA RÁPIDA</NexusText>
              <NexusText variant="title">Descreva a tarefa</NexusText>
            </View>
            <Pressable
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar captura"
              style={[styles.closeBtn, { backgroundColor: colors.surfaceAlt }]}
            >
              <NexusText color={colors.textSecondary}>✕</NexusText>
            </Pressable>
          </View>

          <NexusText secondary style={styles.hint}>
            Escreva em linguagem natural: "estudar React por 30 min" ou "ligar pro cliente sobre proposta"
          </NexusText>

          {/* Input */}
          <View style={[styles.inputWrap, { backgroundColor: colors.surfaceAlt, borderColor: result ? colors.primary : colors.border }]}>
            <TextInput
              value={input}
              onChangeText={(v) => { setInput(v); setResult(null); }}
              placeholder="O que você precisa fazer?"
              placeholderTextColor={colors.textSecondary}
              style={[styles.input, { color: colors.text }]}
              multiline
              maxLength={500}
              returnKeyType="done"
              onSubmitEditing={() => void handleCapture()}
            />
          </View>

          {/* AI result preview */}
          {result ? (
            <View style={[styles.resultCard, { backgroundColor: `${colors.primary}10`, borderColor: `${colors.primary}40` }]}>
              <NexusText variant="mono" color={colors.primarySoft}>TAREFA INTERPRETADA</NexusText>
              <NexusText variant="subtitle">{result.title}</NexusText>
              <View style={styles.chips}>
                <Chip label={CATEGORY_LABELS[result.category] ?? result.category} color={colors.primary} />
                <Chip label={PRIORITY_LABELS[result.priority] ?? result.priority} color={colors.warning} />
                <Chip label={`${result.estimatedMinutes} min`} color={colors.textSecondary} />
                <Chip label={`+${result.xp} XP`} color={colors.success} />
              </View>
              {result.description ? (
                <NexusText variant="caption" secondary>{result.description}</NexusText>
              ) : null}
            </View>
          ) : null}

          {error ? (
            <NexusText variant="caption" color={colors.danger}>{error}</NexusText>
          ) : null}

          {/* Actions */}
          <View style={styles.actions}>
            {!result ? (
              <NexusButton
                label={loading ? "Interpretando..." : "Interpretar com IA"}
                icon={loading ? undefined : "◎"}
                onPress={() => void handleCapture()}
                disabled={!input.trim() || loading}
                loading={loading}
                fullWidth
              />
            ) : (
              <View style={styles.actionRow}>
                <NexusButton
                  label="Refazer"
                  variant="ghost"
                  onPress={() => setResult(null)}
                  style={styles.flex}
                />
                <NexusButton
                  label="Adicionar tarefa"
                  icon="＋"
                  onPress={handleAdd}
                  style={styles.flex}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Chip({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: `${color}15`, borderColor: `${color}40` }]}>
      <NexusText variant="caption" color={color}>{label}</NexusText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    padding: 22,
    gap: 16,
    paddingBottom: 36,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  closeBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  hint: { marginTop: -6 },
  inputWrap: { borderRadius: radii.medium, borderWidth: 1, padding: 14, minHeight: 80 },
  input: { fontSize: 16, lineHeight: 22, minHeight: 60 },
  resultCard: { borderRadius: radii.medium, borderWidth: 1, padding: 14, gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4 },
  actions: { marginTop: 4 },
  actionRow: { flexDirection: "row", gap: 10 },
  flex: { flex: 1 },
});
