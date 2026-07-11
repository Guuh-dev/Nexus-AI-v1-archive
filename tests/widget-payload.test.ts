import { describe, expect, it } from "vitest";
import { DEFAULT_APP_DATA } from "@/constants/defaults";
import { createWidgetPayload } from "@/services/widget.service";

describe("widget payload v2", () => {
  it("não duplica estado e inclui instâncias", () => { const data = structuredClone(DEFAULT_APP_DATA); data.installationId = "install-widget"; data.activePlan = { date: "2026-07-10", mainMission: { title: "Missão", description: "Descrição", estimatedMinutes: 30, priority: "alta", completed: false, xp: 75 }, tasks: [{ id: "one", title: "Tarefa", category: "pessoal", priority: "media", estimatedMinutes: 30, xp: 30, recurring: false, completed: false }], focusMessage: "Foco", avoidToday: [], totalEstimatedMinutes: 60, source: "offline", createdAt: new Date().toISOString(), requestId: "request-widget" }; const payload = createWidgetPayload(data); expect(payload?.schemaVersion).toBe(2); expect(payload?.instances?.length).toBeGreaterThan(0); expect(payload?.tasks[0]?.id).toBe("one"); });
});
