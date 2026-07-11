import { z } from "zod";
import { MAIN_MISSION_XP, PRIORITY_XP } from "@/constants/defaults";
import { CATEGORIES, type AiDailyPlan, type DailyPlan } from "@/types";
import { createId } from "@/utils/ids";
import { sanitizeText } from "@/utils/text";

const prioritySchema = z.enum(["alta", "media", "baixa"]);
const categorySchema = z.enum(CATEGORIES);

const aiMissionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(360),
  estimatedMinutes: z.number().int().min(5).max(360),
  priority: prioritySchema,
}).strict();

const taskExtensions = {
  scheduledDate: z.string().date().optional(),
  dueDate: z.string().date().optional(),
  recurrence: z.string().trim().max(120).optional(),
  source: z.enum(["plan", "capture", "habit", "operation", "professor"]).optional(),
  operationId: z.string().trim().max(120).optional(),
  habitId: z.string().trim().max(120).optional(),
  completionToken: z.string().trim().max(160).optional(),
};

const aiTaskSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  category: categorySchema,
  priority: prioritySchema,
  estimatedMinutes: z.number().int().min(5).max(240),
  xp: z.number().int().min(5).max(100),
  recurring: z.boolean(),
  ...taskExtensions,
}).strict();

export const aiDailyPlanSchema = z.object({
  date: z.string().date(),
  mainMission: aiMissionSchema,
  tasks: z.array(aiTaskSchema).min(1).max(8),
  focusMessage: z.string().trim().min(2).max(240),
  avoidToday: z.array(z.string().trim().min(1).max(140)).max(5),
  totalEstimatedMinutes: z.number().int().min(5).max(1200),
}).strict();

const storedMissionSchema = aiMissionSchema.extend({
  completed: z.boolean(),
  completedAt: z.string().datetime().optional(),
  xp: z.number().int().min(0).max(200),
});

export const storedTaskSchema = aiTaskSchema.extend({
  id: z.string().trim().min(1).max(100),
  completed: z.boolean(),
  completedAt: z.string().datetime().optional(),
  postponedFrom: z.string().date().optional(),
});

export const dailyPlanSchema = z.object({
  date: z.string().date(),
  mainMission: storedMissionSchema,
  tasks: z.array(storedTaskSchema).min(0).max(20),
  focusMessage: z.string().trim().min(1).max(240),
  avoidToday: z.array(z.string().trim().min(1).max(140)).max(5),
  totalEstimatedMinutes: z.number().int().min(0).max(2400),
  source: z.enum(["ai", "offline"]),
  warning: z.string().trim().max(300).optional(),
  createdAt: z.string().datetime(),
  requestId: z.string().trim().min(1).max(120),
}).strict();

export const DAILY_PLAN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["date", "mainMission", "tasks", "focusMessage", "avoidToday", "totalEstimatedMinutes"],
  properties: {
    date: { type: "string", format: "date" },
    mainMission: {
      type: "object", additionalProperties: false,
      required: ["title", "description", "estimatedMinutes", "priority"],
      properties: {
        title: { type: "string", maxLength: 120 }, description: { type: "string", maxLength: 360 },
        estimatedMinutes: { type: "integer", minimum: 5, maximum: 360 },
        priority: { type: "string", enum: ["alta", "media", "baixa"] },
      },
    },
    tasks: {
      type: "array", minItems: 1, maxItems: 8,
      items: {
        type: "object", additionalProperties: false,
        required: ["id", "title", "category", "priority", "estimatedMinutes", "xp", "recurring"],
        properties: {
          id: { type: "string", maxLength: 100 }, title: { type: "string", maxLength: 120 },
          description: { type: "string", maxLength: 300 }, category: { type: "string", enum: [...CATEGORIES] },
          priority: { type: "string", enum: ["alta", "media", "baixa"] },
          estimatedMinutes: { type: "integer", minimum: 5, maximum: 240 },
          xp: { type: "integer", minimum: 5, maximum: 100 }, recurring: { type: "boolean" },
          scheduledDate: { type: "string", format: "date" }, dueDate: { type: "string", format: "date" },
          recurrence: { type: "string", maxLength: 120 }, source: { type: "string", enum: ["plan", "capture", "habit", "operation", "professor"] },
        },
      },
    },
    focusMessage: { type: "string", maxLength: 240 },
    avoidToday: { type: "array", maxItems: 5, items: { type: "string", maxLength: 140 } },
    totalEstimatedMinutes: { type: "integer", minimum: 5, maximum: 1200 },
  },
} as const;

export function extractJson(raw: string): unknown {
  const clean = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const start = clean.indexOf("{"); const end = clean.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Resposta sem objeto JSON");
  return JSON.parse(clean.slice(start, end + 1));
}

export function parseAiDailyPlan(raw: string): AiDailyPlan {
  const parsed = aiDailyPlanSchema.parse(extractJson(raw));
  const ids = new Set<string>(); const titles = new Set<string>();
  const tasks = parsed.tasks.flatMap((task: AiDailyPlan["tasks"][number]) => {
    const title = sanitizeText(task.title, 120);
    const key = title.toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();
    if (!title || titles.has(key)) return [];
    titles.add(key);
    let id = sanitizeText(task.id, 100) || createId("task");
    if (ids.has(id)) id = createId("task"); ids.add(id);
    return [{ ...task, id, title, ...(task.description ? { description: sanitizeText(task.description, 300) } : {}) }];
  });
  return { ...parsed, tasks, focusMessage: sanitizeText(parsed.focusMessage, 240), avoidToday: parsed.avoidToday.map((x: string) => sanitizeText(x, 140)).filter(Boolean) };
}

export function hydrateAiPlan(plan: AiDailyPlan, options: { date: string; requestId: string; warning?: string; source?: "ai" | "offline" }): DailyPlan {
  const tasks = plan.tasks.map((task) => ({ ...task, id: task.id || createId("task"), xp: PRIORITY_XP[task.priority], completed: false }));
  return {
    date: options.date,
    mainMission: { ...plan.mainMission, completed: false, xp: MAIN_MISSION_XP },
    tasks,
    focusMessage: plan.focusMessage,
    avoidToday: plan.avoidToday,
    totalEstimatedMinutes: plan.mainMission.estimatedMinutes + tasks.reduce((sum, task) => sum + task.estimatedMinutes, 0),
    source: options.source ?? "ai",
    ...(options.warning ? { warning: options.warning } : {}),
    createdAt: new Date().toISOString(),
    requestId: options.requestId,
  };
}
