/**
 * Intelligent Replan Dialog (Feature 2).
 * Collects energy level, remaining time, and delay context before replanning.
 */

import { useState } from "react";
import { Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { NexusButton } from "@/components/ui/NexusButton";
import { NexusText } from "@/components/ui/NexusText";
import { useNexus } from "@/providers/NexusProvider";
import type { EnergyLevel } from "@/types";
import { radii } from "@/theme/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (context: { energyLevel: EnergyLevel; remainingMinutes: number; delayReason?: string }) => void;
};

const ENERGY_OPTIONS: { id: EnergyLevel; label: string; icon: string; description: string }[] = [
  { id: "baixa", label: "Baixa", icon: "○", description: "Cansado, não dormi bem" },
  { id: "media", label: "Média", icon: "◑", description: "Dentro do normal" },
  { id: "alta", label: "Alta", icon: "●", description: "Com energia e motivado" },
];

const TIME_OPTIONS = [
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "3h", minutes: 180 },
  { label: "4h+", minutes: 240 },
];

export function ReplanDialog({ visible, onClose, onConfirm }: Props) {
  const { colors } = useNexus();
  const [energy, setEnergy] = useState<EnergyLevel>("media");
  const [minutes, setMinutes] = useState(120);
  const [delayReason, setDelayReason] = useState("");

  const handleConfirm = () => {
    onConfirm({
      energyLevel: energy,
      remainingMinutes: minutes,
      delayReason: delayReason.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.handleBar}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>

          <NexusText variant="mono" color={colors.primarySoft}>REPLANEJAR O DIA</NexusText>
          <NexusText variant="title">Contexto do replanejamento</NexusText>
          <NexusText secondary>O Nexus adapta seu plano ao que é realista agora.</NexusText>

          {/* Energy level */}
          <View style={styles.section}>
            <NexusText variant="subtitle">Como está sua energia?</NexusText>
            <View style={styles.energyRow}>
              {ENERGY_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => setEnergy(opt.id)}
                  style={[
                    styles.energyChip,
                    {
                      backgroundColor: energy === opt.id ? `${colors.primary}15` : colors.surfaceAlt,
                      borderColor: energy === opt.id ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <NexusText variant="title" color={energy === opt.id ? colors.primarySoft : colors.textSecondary}>
                    {opt.icon}
                  </NexusText>
                  <NexusText variant="subtitle" color={energy === opt.id ? colors.text : colors.textSecondary}>
                    {opt.label}
                  </NexusText>
                  <NexusText variant="caption" secondary style={{ textAlign: "center" }}>
                    {opt.description}
                  </NexusText>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Remaining time */}
          <View style={styles.section}>
            <NexusText variant="subtitle">Tempo disponível até o fim do dia?</NexusText>
            <View style={styles.timeRow}>
              {TIME_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.minutes}
                  onPress={() => setMinutes(opt.minutes)}
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor: minutes === opt.minutes ? `${colors.primary}15` : colors.surfaceAlt,
                      borderColor: minutes === opt.minutes ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <NexusText variant="subtitle" color={minutes === opt.minutes ? colors.primarySoft : colors.text}>
                    {opt.label}
                  </NexusText>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Delay reason (optional) */}
          <View style={styles.section}>
            <NexusText variant="subtitle">O que te atrasou? <NexusText secondary>(opcional)</NexusText></NexusText>
            <TextInput
              value={delayReason}
              onChangeText={setDelayReason}
              placeholder="Ex: reunião inesperada, não me senti bem..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.reasonInput, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              maxLength={200}
              multiline
            />
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <NexusButton label="Cancelar" variant="ghost" onPress={onClose} style={styles.flex} />
            <NexusButton label="Replanejar agora" onPress={handleConfirm} style={styles.flex} />
          </View>
        </View>
      </View>
    </Modal>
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
    paddingBottom: 40,
    gap: 14,
  },
  handleBar: { alignItems: "center", marginTop: -6 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  section: { gap: 10 },
  energyRow: { flexDirection: "row", gap: 10 },
  energyChip: {
    flex: 1,
    borderRadius: radii.large,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 5,
  },
  timeRow: { flexDirection: "row", gap: 10 },
  timeChip: {
    flex: 1,
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: 11,
    alignItems: "center",
  },
  reasonInput: {
    borderRadius: radii.medium,
    borderWidth: 1,
    padding: 12,
    fontSize: 15,
    minHeight: 60,
    lineHeight: 22,
  },
  actions: { flexDirection: "row", gap: 10 },
  flex: { flex: 1 },
});
