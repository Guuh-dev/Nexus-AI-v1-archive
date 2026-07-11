/**
 * Weekly Review AI endpoint.
 * Generates a structured weekly review based on the user's stats.
 * The API key lives only in the backend — never exposed to the client.
 */

import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import { sanitizeText } from "@/utils/text";
import { PRIMARY_MODEL, FREE_ROUTER } from "@/constants/models";
import { profileSchema } from "@/schemas/profile.schema";

const MAX_BODY_BYTES = 16_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5; // weekly reviews are expensive — stricter cap

type Bucket = { count: number; resetAt: number };
const clientBuckets = new Map<string, Bucket>();

function rateLimit(clientId: string): boolean {
  const now = Date.now();
  const current = clientBuckets.get(clientId);
  const bucket =
    !current || now >= current.resetAt
      ? { count: 0, resetAt: now + WINDOW_MS }
      : current;
  if (bucket.count >= MAX_PER_WINDOW) return false;
  bucket.count += 1;
  clientBuckets.set(clientId, bucket);
  if (clientBuckets.size > 5000) {
    for (const [k, v] of clientBuckets) {
      if (v.resetAt <= now) clientBuckets.delete(k);
    }
  }
  return true;
}

const requestSchema = z.object({
  profile: profileSchema,
  weekStats: z.object({
    completionRate: z.number().min(0).max(100),
    totalXp: z.number().int().min(0),
    totalFocusMinutes: z.number().int().min(0),
    daysCompleted: z.number().int().min(0).max(7),
    categoryBreakdown: z.record(z.string(), z.number()),
    topAchievements: z.array(z.string().max(200)).max(10),
  }),
  clientId: z.string().trim().min(8).max(120),
  requestId: z.string().trim().min(8).max(120),
}).strict();

const REVIEW_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["topInsight", "summary", "achievements", "nextWeekFocus", "recommendations"],
  properties: {
    topInsight: { type: "string", maxLength: 300 },
    summary: { type: "string", maxLength: 500 },
    achievements: { type: "array", maxItems: 5, items: { type: "string", maxLength: 200 } },
    nextWeekFocus: { type: "string", maxLength: 250 },
    recommendations: { type: "array", maxItems: 5, items: { type: "string", maxLength: 250 } },
  },
} as const;

function responseHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  const allowedOrigin = origin === requestOrigin ? origin : null;
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    Vary: "Origin",
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
  };
}

function json(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(request) });
}

function createClient(): OpenRouter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("NEXUS_MISSING_OPENROUTER_KEY");
  return new OpenRouter({ apiKey, appTitle: "Nexus AI Review", retryConfig: { strategy: "none" }, timeoutMs: 35_000 });
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text().catch(() => "");
  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return json(request, { error: { code: "bad_request", message: "Requisição inválida." } }, 400);
  }

  let parsedBody: unknown;
  try { parsedBody = JSON.parse(rawBody) as unknown; } catch {
    return json(request, { error: { code: "bad_request", message: "JSON inválido." } }, 400);
  }

  const validation = requestSchema.safeParse(parsedBody);
  if (!validation.success) {
    return json(request, { error: { code: "bad_request", message: "Dados incompletos." } }, 400);
  }

  const { profile, weekStats, clientId } = validation.data;

  if (!rateLimit(clientId)) {
    return json(
      request,
      { error: { code: "rate_limit", message: "Muitas revisões em pouco tempo. Aguarde antes de gerar outra." } },
      429,
    );
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return json(request, { error: { code: "missing_key", message: "Inteligência não configurada." } }, 503);
  }

  const prompt = [
    "Você é o analisador de performance do Nexus AI. Gere uma revisão semanal honesta e motivadora.",
    "Responda SOMENTE com JSON válido seguindo exatamente o schema fornecido. Sem markdown.",
    "Fale em português brasileiro. Seja direto, específico e evite clichês motivacionais.",
    "",
    `Usuário: ${sanitizeText(profile.nickname, 40)}`,
    `Missão: ${sanitizeText(profile.mainGoal, 300)}`,
    `Tom preferido: ${profile.assistantTone}`,
    "",
    `ESTATÍSTICAS DA SEMANA:`,
    `- Taxa de conclusão: ${weekStats.completionRate}%`,
    `- XP ganho: ${weekStats.totalXp}`,
    `- Minutos de foco: ${weekStats.totalFocusMinutes}`,
    `- Dias completos: ${weekStats.daysCompleted}/7`,
    `- Distribuição: ${JSON.stringify(weekStats.categoryBreakdown)}`,
    `- Conquistas: ${weekStats.topAchievements.slice(0, 5).join(", ") || "nenhuma"}`,
    "",
    `JSON Schema: ${JSON.stringify(REVIEW_JSON_SCHEMA)}`,
  ].join("\n");

  const messages = [
    { role: "system" as const, content: "Você é o motor de revisão do Nexus AI. Gere apenas o JSON solicitado." },
    { role: "user" as const, content: prompt },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);

  try {
    const openrouter = createClient();

    const tryModel = async (model: string): Promise<string> => {
      const stream = await openrouter.chat.send(
        {
          appTitle: "Nexus AI Review",
          chatRequest: {
            model,
            messages,
            stream: true,
            temperature: 0.4,
            maxCompletionTokens: 1200,
            responseFormat: {
              type: "json_schema",
              jsonSchema: { name: "weekly_review", strict: true, schema: REVIEW_JSON_SCHEMA },
            },
          },
        },
        { signal: controller.signal, timeoutMs: 33_000, retries: { strategy: "none" } },
      );
      let content = "";
      for await (const chunk of stream) {
        if (chunk.error) throw new Error(`STREAM_${chunk.error.code}`);
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) content += delta;
      }
      return content;
    };

    let raw = "";
    try {
      raw = await tryModel(PRIMARY_MODEL);
    } catch {
      if (controller.signal.aborted) throw new Error("TIMEOUT");
      raw = await tryModel(FREE_ROUTER);
    }

    const data = JSON.parse(raw.trim()) as Record<string, unknown>;
    return json(request, { review: data });
  } catch (error) {
    if (controller.signal.aborted) {
      return json(request, { error: { code: "timeout", message: "Revisão demorou demais." } }, 504);
    }
    return json(request, { error: { code: "provider_unavailable", message: "Revisão temporariamente indisponível." } }, 503);
  } finally {
    clearTimeout(timeout);
  }
}

export function OPTIONS(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Nexus-Request-Id, X-Nexus-Client-Id",
    },
  });
}
