import { z } from "zod";
import { CATEGORIES } from "@/types";

const weekdaySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    nickname: z.string().trim().min(1).max(40),
    timezone: z.string().trim().min(1).max(80),
    mainGoal: z.string().trim().min(10).max(600),
    goalReason: z.string().trim().min(3).max(600),
    deadline: z.string().date().optional(),
    availableMinutes: z.number().int().min(15).max(720),
    activeDays: z.array(weekdaySchema).min(1).max(7),
    schedule: z.string().trim().max(600),
    focusPeriod: z.enum(["manha", "tarde", "noite", "flexivel"]),
    skillLevel: z.enum(["iniciante", "intermediario", "avancado"]),
    energyLevel: z.enum(["baixa", "media", "alta"]),
    priorities: z.array(z.enum(CATEGORIES)).min(1).max(CATEGORIES.length),
    maxDailyTasks: z.number().int().min(2).max(5),
    intensity: z.enum(["leve", "equilibrado", "intenso"]),
    assistantTone: z.enum(["direto", "parceiro", "treinador"]),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export const onboardingDraftSchema = profileSchema.partial();
