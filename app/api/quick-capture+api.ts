/**
 * Quick Capture AI endpoint.
 * Converts a natural-language phrase into a structured task.
 * API key never exposed to the client.
 */

import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import { sanitizeText } from "@/utils/text";
import { CATEGORIES } from "@/types";
import { PRIMARY_MODEL, FREE_ROUTER } from "@/constants/models";

const MAX_BODY_BYTES = 8_000;
const WINDOW_MS = 5 * 60 * 1000;
const MAX_PER_WINDOW = 30;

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
  input: z.string().min(2).max(500),
  profile: z.object({
    priorities: z.array(z.enum(CATEGORIES)).max(6),
    mainGoal: z.string().max(600),
    availableMinutes: z.number().int().min(10).max(1440),
  }),
  clientId: z.string().trim().min(8).max(120),
  requestId: z.string().trim().min(8).max(120),
}).strict();

const CAPTURE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "category", "priority", "estimatedMinutes", "xp"],
  properties: {
    title: { type: "string", maxLength: 120 },
    description: { type: "string", maxLength: 300 },
    category: { type: "string", enum: [...CATEGORIES] },
    priority: { type: "string", enum: ["alta", "media", "baixa"] },
    estimatedMinutes: { type: "integer", minimum: 5, maximum: 240 },
    xp: { type: "integer", enum: [15, 30, 50] },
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
  return new OpenRouter({ apiKey, appTitle: "Nexus Quick Capture", retryConfig: { strategy: "none" }, timeoutMs: 20_000 });
}

// Client-side fallback: if AI is unavailable, infer from keywords
function localCapture(input: string): { title: string; category: string; priority: string; estimatedMinutes: number; xp: number } {
  const lower = input.toLowerCase();
  const category =
    lower.match(/\b(estudar|aprender|ler|curso|livro)\b/) ? "estudos" :
    lower.match(/\b(treinar|academia|exerc|saud|água|dormir)\b/) ? "saude" :
    lower.match(/\b(dinheiro|renda|vend|cliente|proposta|cobrar)\b/) ? "dinheiro" :
    lower.match(/\b(código|progr|app|site|projeto|portf)\b/) ? "desenvolvimento" :
    lower.match(/\b(organiz|limpar|arrum|arquiv|planilha)\b/) ? "organizacao" :
    "pessoal";
  const priority =
    lower.match(/\b(urgente|importante|crítico|hoje|agora)\b/) ? "alta" :
    lower.match(/\b(depois|talvez|quando|puder)\b/) ? "baixa" :
    "media";
  const xp = priority === "alta" ? 50 : priority === "media" ? 30 : 15;
  const estimatedMinutes = 30;
  const title = input.slice(0, 120);
  return { title, category, priority, estimatedMinutes, xp };
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text().catch(() => "");
  if (!rawBody || rawBody.length > MAX_BODY_BYTES) {
    return json(request, { error: { code: "bad_request" } }, 400);
  }

  let parsedBody: unknown;
  try { parsedBody = JSON.parse(rawBody) as unknown; } catch {
    return json(request, { error: { code: "bad_request" } }, 400);
  }

  const validation = requestSchema.safeParse(parsedBody);
  if (!validation.success) {
    return json(request, { error: { code: "bad_request" } }, 400);
  }

  const { input, profile, clientId } = validation.data;

  if (!rateLimit(clientId)) {
    // On rate limit, fall back to local inference — never block the user
    return json(request, { task: localCapture(input, profile) });
  }

  if (!process.env.OPENROUTER_API_KEY) {
    // Graceful fallback: use local inference
    return json(request, { task: localCapture(input) });
  }

  const prompt = [
    "Converta a entrada abaixo em uma tarefa estruturada para o app Nexus AI.",
    "Responda SOMENTE com JSON válido. Sem markdown.",
    "Categorias válidas: desenvolvimento, estudos, dinheiro, saude, organizacao, pessoal.",
    "XP obrigatório: baixa=15, media=30, alta=50.",
    `Missão do usuário: ${sanitizeText(profile.mainGoal, 200)}`,
    `Prioridades: ${profile.priorities.join(", ")}`,
    `Tempo disponível/dia: ${profile.availableMinutes} min`,
    `Schema: ${JSON.stringify(CAPTURE_JSON_SCHEMA)}`,
    `Entrada: "${sanitizeText(input, 500)}"`,
  ].join("\n");

  const messages = [
    { role: "system" as const, content: "Você converte frases em tarefas estruturadas. Responda apenas JSON." },
    { role: "user" as const, content: prompt },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const openrouter = createClient();

    const tryModel = async (model: string): Promise<string> => {
      const stream = await openrouter.chat.send(
        {
          appTitle: "Nexus Quick Capture",
          chatRequest: {
            model,
            messages,
            stream: true,
            temperature: 0.2,
            maxCompletionTokens: 400,
            responseFormat: {
              type: "json_schema",
              jsonSchema: { name: "quick_task", strict: true, schema: CAPTURE_JSON_SCHEMA },
            },
          },
        },
        { signal: controller.signal, timeoutMs: 18_000, retries: { strategy: "none" } },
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
    return json(request, { task: data });
  } catch {
    // Fallback on any error
    return json(request, { task: localCapture(input) });
  } finally {
    clearTimeout(timeout);
  }
}

export function OPTIONS(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
