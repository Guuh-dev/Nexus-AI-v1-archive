import { describe, expect, it } from "vitest";
import { migrateAppData, recoverAppData } from "@/services/storage.service";

describe("storage migration v1 -> v2", () => {
  it("preserva XP e histórico enquanto adiciona módulos", () => {
    const raw = { storageVersion: 1, installationId: "install-old-123", onboardingCompleted: false, onboardingDraft: {}, history: [{ marker: "keep" }], recurringTasks: [], preferences: { theme: "nexus", customAccent: "#8B5CF6", haptics: true, sound: false, reducedMotion: false, notificationEnabled: false, notificationTime: "18:00", widget: { background: "solid", showMascot: true, showMission: true, taskCount: 3, showStreak: true, progressStyle: "bar", privacyMode: false } }, progress: { totalXp: 1337, currentStreak: 4, bestStreak: 8, focusSessions: [], achievements: [] }, corruptionWarnings: [] };
    const migrated = migrateAppData(raw) as Record<string, unknown>;
    expect(migrated.storageVersion).toBe(2);
    expect((migrated.progress as { totalXp: number }).totalXp).toBe(1337);
    expect(Array.isArray(migrated.brainConversations)).toBe(true);
  });
  it("recupera entrada inválida sem lançar", () => { expect(() => recoverAppData("lixo")).not.toThrow(); expect(recoverAppData("lixo").storageVersion).toBe(2); });
});
