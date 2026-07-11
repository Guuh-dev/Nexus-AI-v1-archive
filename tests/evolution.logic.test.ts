import { describe, expect, it } from "vitest";
import { DEFAULT_APP_DATA } from "@/constants/defaults";
import { applyReplanProposal, buildReplanProposalLocal, parseQuickCaptureLocal } from "@/features/evolution/evolution.logic";
import type { AppData, Profile } from "@/types";

const profile: Profile = {
  name: "Gustavo", nickname: "Gusta", timezone: "America/Sao_Paulo", mainGoal: "Conseguir o primeiro freelance pago", goalReason: "Criar renda e portfólio", availableMinutes: 120,
  activeDays: [1,2,3,4,5,6], schedule: "Escola pela manhã", focusPeriod: "tarde", skillLevel: "iniciante", energyLevel: "media", priorities: ["dinheiro","desenvolvimento"],
  maxDailyTasks: 5, intensity: "equilibrado", assistantTone: "parceiro", learningStyle: "mista", preferredSessionMinutes: 50, procrastinationTriggers: [], strongestMotivators: ["dinheiro"], availableResources: ["celular"], accessibilityNeeds: [], gamificationIntensity: "equilibrada", challengesEnabled: true, bossesEnabled: false, weeklyReviewDay: 0, weeklyReviewTime: "19:00", professorMode: "nao_agora", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
};
function state(): AppData { return { ...structuredClone(DEFAULT_APP_DATA), installationId: "install-test-123", profile, onboardingCompleted: true, progress: { ...structuredClone(DEFAULT_APP_DATA.progress), totalXp: 80 }, activePlan: { date: "2026-07-10", mainMission: { title: "Fechar proposta", description: "Enviar uma proposta boa", estimatedMinutes: 45, priority: "alta", completed: false, xp: 75 }, tasks: [{ id: "done", title: "Pesquisar cliente", category: "dinheiro", priority: "media", estimatedMinutes: 30, xp: 30, recurring: false, completed: true, completedAt: new Date().toISOString() }, { id: "pending", title: "Mandar proposta", category: "dinheiro", priority: "alta", estimatedMinutes: 60, xp: 50, recurring: false, completed: false }], focusMessage: "Execute", avoidToday: [], totalEstimatedMinutes: 135, source: "offline", createdAt: new Date().toISOString(), requestId: "request-test" } }; }

describe("evolution logic", () => {
  it("interpreta captura local sem inventar XP", () => { const draft = parseQuickCaptureLocal("Mandar proposta para três clientes amanhã por 45 minutos"); expect(draft.category).toBe("dinheiro"); expect(draft.estimatedMinutes).toBe(45); expect(draft.scheduledDate).toBeTruthy(); expect([15,30,50]).toContain(draft.xp); });
  it("preserva tarefa concluída e XP ao replanejar", () => { const before = state(); const proposal = buildReplanProposalLocal(before, { remainingMinutes: 50, energy: "baixa" }); expect(proposal).not.toBeNull(); const after = applyReplanProposal(before, proposal!, {}); expect(after.progress.totalXp).toBe(80); expect(after.activePlan?.tasks.find((task) => task.id === "done")?.completed).toBe(true); });
});
