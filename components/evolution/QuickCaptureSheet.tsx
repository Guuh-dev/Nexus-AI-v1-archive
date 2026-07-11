import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { ChoiceChip } from "@/components/ui/ChoiceChip";
import { Field } from "@/components/ui/Field";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";
import { CATEGORIES, type Category, type Priority, type QuickCaptureDraft } from "@/types";

const labels: Record<Category, string> = { desenvolvimento: "Dev", estudos: "Estudos", dinheiro: "Dinheiro", saude: "Saúde", organizacao: "Organização", pessoal: "Pessoal" };

export function QuickCaptureSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, parseQuickCapture, saveQuickCapture } = useNexus();
  const [text, setText] = useState(""); const [draft, setDraft] = useState<QuickCaptureDraft | null>(null); const [loading, setLoading] = useState(false);
  useEffect(() => { if (!visible) { setText(""); setDraft(null); setLoading(false); } }, [visible]);
  const parse = async () => { if (!text.trim()) return; setLoading(true); try { setDraft(await parseQuickCapture(text)); } finally { setLoading(false); } };
  const save = () => { if (!draft) return; saveQuickCapture(draft); onClose(); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar captura" />
        <Card elevated style={styles.sheet}>
          <View style={styles.header}><View style={styles.flex}><NexusText variant="mono" color={colors.primarySoft}>CAPTURA INTELIGENTE</NexusText><NexusText variant="title">Joga a tarefa crua aqui.</NexusText></View><Pressable onPress={onClose} style={styles.close}><NexusText variant="title">×</NexusText></Pressable></View>
          {!draft ? (
            <>
              <Field label="O que você precisa fazer?" value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Mandar propostas para três clientes amanhã à noite" />
              <NexusText variant="caption" secondary>A voz está preparada na arquitetura, mas permanece desligada nesta versão.</NexusText>
              <NexusButton label="Interpretar tarefa" onPress={parse} loading={loading} />
            </>
          ) : (
            <View style={styles.form}>
              <Field label="Título" value={draft.title} onChangeText={(value) => setDraft({ ...draft, title: value })} maxLength={120} />
              <Field label="Descrição" value={draft.description ?? ""} onChangeText={(value) => setDraft({ ...draft, description: value })} multiline maxLength={300} />
              <Field label="Duração em minutos" value={String(draft.estimatedMinutes)} onChangeText={(value) => setDraft({ ...draft, estimatedMinutes: Math.max(5, Math.min(240, Number(value) || 5)) })} keyboardType="number-pad" />
              <View style={styles.group}><NexusText variant="caption" secondary>Categoria</NexusText><View style={styles.chips}>{CATEGORIES.map((category) => <ChoiceChip key={category} label={labels[category]} selected={draft.category === category} onPress={() => setDraft({ ...draft, category })} />)}</View></View>
              <View style={styles.group}><NexusText variant="caption" secondary>Prioridade</NexusText><View style={styles.chips}>{(["baixa", "media", "alta"] as Priority[]).map((priority) => <ChoiceChip key={priority} label={priority === "media" ? "Média" : priority[0]!.toUpperCase() + priority.slice(1)} selected={draft.priority === priority} onPress={() => setDraft({ ...draft, priority, xp: priority === "alta" ? 50 : priority === "media" ? 30 : 15 })} />)}</View></View>
              <Field label="Data planejada" value={draft.scheduledDate ?? ""} onChangeText={(value) => setDraft({ ...draft, scheduledDate: value || undefined })} placeholder="AAAA-MM-DD" maxLength={10} />
              <View style={styles.actions}><NexusButton label="Voltar" variant="ghost" onPress={() => setDraft(null)} style={styles.flex} /><NexusButton label={`Salvar • +${draft.xp} XP`} onPress={save} style={styles.flex} /></View>
            </View>
          )}
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({ overlay: { flex: 1, justifyContent: "flex-end", padding: 12 }, sheet: { width: "100%", maxWidth: 680, alignSelf: "center", gap: 16, maxHeight: "92%" }, header: { flexDirection: "row", gap: 12, alignItems: "flex-start" }, flex: { flex: 1 }, close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }, form: { gap: 14 }, group: { gap: 8 }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, actions: { flexDirection: "row", gap: 10 } });
