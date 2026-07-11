/**
 * Nexus AI — Professor Roadmap API endpoint.
 * Generates a learning roadmap using OpenRouter.
 */

import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import { sanitizeText } from "@/utils/text";
import { PRIMARY_MODEL, FREE_ROUTER } from "@/constants/models";
import type { RoadmapResponse, RoadmapStage } from "@/types";

const MAX_BODY_BYTES = 16_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;

const requestSchema = z.object({
  subject: z.string().trim().min(2).max(200),
  targetLevel: z.enum(["básico", "intermediário", "avançado", "especialista"]),
  profile: z.object({
    mainGoal: z.string().max(600),
    skillLevel: z.enum(["iniciante", "intermediario", "avancado"]),
    availableMinutes: z.number().int().min(10).max(720),
  }),
  clientId: z.string().trim().min(8).max(120),
  requestId: z.string().trim().min(8).max(120),
}).strict();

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

function responseHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  const allowedOrigin = origin === requestOrigin ? origin : null;
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    Vary: "Origin",
    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
  };
}

function json(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(request),
  });
}

function createClient(): OpenRouter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("NEXUS_MISSING_OPENROUTER_KEY");
  return new OpenRouter({
    apiKey,
    appTitle: "Nexus AI Professor",
    httpReferer: "https://github.com/gustavoaraujo/nexus-ai",
    retryConfig: { strategy: "none" },
    timeoutMs: 40_000,
  });
}

function buildRoadmapPrompt(
  subject: string,
  targetLevel: string,
  mainGoal: string,
  skillLevel: string,
  availableMinutes: number,
): string {
  const dailyHours = Math.round((availableMinutes / 60) * 10) / 10;
  return [
    "Você é o Professor Nexus, um especialista em aprendizado e criação de roadmaps de estudo.",
    "Crie um roadmap de aprendizado DETALHADO e REALISTA em JSON puro (sem markdown, sem explicações).",
    "",
    `ASSUNTO: ${sanitizeText(subject, 200)}`,
    `NÍVEL ALVO: ${targetLevel}`,
    `OBJETIVO PRINCIPAL DO USUÁRIO: ${sanitizeText(mainGoal, 300)}`,
    `NÍVEL ATUAL: ${skillLevel}`,
    `TEMPO DISPONÍVEL: ~${dailyHours}h por dia`,
    "",
    "FORMATO JSON EXIGIDO (retorne APENAS isso, sem texto antes ou depois):",
    JSON.stringify({
      subject: "string — título claro do tema",
      description: "string — descrição motivacional em 2 frases",
      targetLevel: targetLevel,
      totalDays: "number — estimativa total de dias",
      stages: [
        {
          order: 1,
          title: "string — nome da etapa",
          description: "string — o que será aprendido (2-3 frases)",
          resources: ["string — recurso 1", "string — recurso 2"],
          practiceTask: "string — tarefa prática específica",
          estimatedDays: "number — dias para completar esta etapa",
          xp: "number — XP entre 50 e 300",
        },
      ],
    }),
    "",
    "REGRAS:",
    "- Crie entre 4 e 8 etapas progressivas e lógicas",
    "- Cada etapa deve ter 1-3 recursos práticos e gratuitos",
    "- A tarefa prática deve ser específica e verificável",
    "- Os dias estimados devem ser REALISTAS com base no tempo disponível",
    "- totalDays = soma de estimatedDays de todas as etapas",
    "- XP aumenta progressivamente (etapas mais avançadas = mais XP)",
    "- Use PORTUGUÊS BRASILEIRO",
    "- Retorne APENAS JSON válido, sem nenhum texto extra",
  ].join("\n");
}

function fallbackRoadmap(subject: string, targetLevel: string): RoadmapResponse["roadmap"] {
  return {
    subject: sanitizeText(subject, 100),
    description: `Roadmap para dominar ${subject}. Siga as etapas progressivamente para alcançar o nível ${targetLevel}.`,
    targetLevel: targetLevel as RoadmapResponse["roadmap"]["targetLevel"],
    totalDays: 60,
    stages: [
      {
        id: `stage-1-${Date.now()}`,
        order: 1,
        title: "Fundamentos Essenciais",
        description: "Aprenda os conceitos básicos e configure seu ambiente de estudo.",
        resources: ["Documentação oficial", "Tutoriais no YouTube"],
        practiceTask: "Complete um projeto simples aplicando os conceitos aprendidos.",
        estimatedDays: 14,
        completed: false,
        xp: 100,
      },
      {
        id: `stage-2-${Date.now()}`,
        order: 2,
        title: "Prática Intermediária",
        description: "Aprofunde seu conhecimento com projetos práticos e desafios reais.",
        resources: ["Cursos online gratuitos", "Projetos open source"],
        practiceTask: "Construa um projeto do zero usando os fundamentos aprendidos.",
        estimatedDays: 21,
        completed: false,
        xp: 200,
      },
      {
        id: `stage-3-${Date.now()}`,
        order: 3,
        title: "Aplicação Avançada",
        description: "Consolide o aprendizado com projetos complexos e casos de uso reais.",
        resources: ["Artigos especializados", "Comunidades e fóruns"],
        practiceTask: "Finalize um projeto completo que demonstre domínio do assunto.",
        estimatedDays: 25,
        completed: false,
        xp: 300,
      },
    ],
  };
}

function parseRoadmapResponse(
  content: string,
  subject: string,
  targetLevel: string,
): RoadmapResponse["roadmap"] | null {
  try {
    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    if (!parsed.subject || !parsed.stages || !Array.isArray(parsed.stages)) return null;

    const stages: RoadmapStage[] = (parsed.stages as Record<string, unknown>[]).map((s, i) => ({
      id: `stage-${i + 1}-${Date.now()}`,
      order: typeof s.order === "number" ? s.order : i + 1,
      title: sanitizeText(String(s.title ?? ""), 120),
      description: sanitizeText(String(s.description ?? ""), 400),
      resources: Array.isArray(s.resources)
        ? (s.resources as unknown[]).slice(0, 5).map((r) => sanitizeText(String(r), 200))
        : [],
      practiceTask: sanitizeText(String(s.practiceTask ?? ""), 300),
      estimatedDays: typeof s.estimatedDays === "number" ? Math.max(1, Math.min(90, s.estimatedDays)) : 7,
      completed: false,
      xp: typeof s.xp === "number" ? Math.max(50, Math.min(500, s.xp)) : 100,
    }));

    const totalDays =
      typeof parsed.totalDays === "number"
        ? parsed.totalDays
        : stages.reduce((sum, s) => sum + s.estimatedDays, 0);

    return {
      subject: sanitizeText(String(parsed.subject ?? subject), 120),
      description: sanitizeText(String(parsed.description ?? ""), 300),
      targetLevel: targetLevel as RoadmapResponse["roadmap"]["targetLevel"],
      totalDays: Math.max(1, totalDays),
      stages,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json(request, { error: { code: "bad_request", message: "Requisição muito grande." } }, 413);
  }

  let rawBody = "";
  try {
    rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) throw new Error("BODY_TOO_LARGE");
  } catch {
    return json(request, { error: { code: "bad_request", message: "Não foi possível ler a requisição." } }, 400);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody) as unknown;
  } catch {
    return json(request, { error: { code: "bad_request", message: "Envie um JSON válido." } }, 400);
  }

  const validation = requestSchema.safeParse(parsedBody);
  if (!validation.success) {
    return json(request, { error: { code: "bad_request", message: "Dados inválidos na requisição." } }, 400);
  }

  const { subject, targetLevel, profile, clientId } = validation.data;

  if (!rateLimit(clientId)) {
    return json(
      request,
      { error: { code: "rate_limit", message: "Muitas requisições em pouco tempo. Aguarde alguns minutos." } },
      429,
    );
  }

  if (!process.env.OPENROUTER_API_KEY) {
    // Return fallback roadmap when no key configured
    const roadmap = fallbackRoadmap(subject, targetLevel);
    return json(request, { roadmap });
  }

  const prompt = buildRoadmapPrompt(
    subject,
    targetLevel,
    profile.mainGoal,
    profile.skillLevel,
    profile.availableMinutes,
  );

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 38_000);

  try {
    const openrouter = createClient();

    const tryModel = async (model: string): Promise<string> => {
      const stream = await openrouter.chat.send(
        {
          appTitle: "Nexus AI Professor",
          chatRequest: {
            model,
            messages: [{ role: "user", content: prompt }],
            stream: true,
            temperature: 0.4,
            maxCompletionTokens: 2000,
          },
        },
        { signal: controller.signal, timeoutMs: 36_000, retries: { strategy: "none" } },
      );
      let content = "";
      for await (const chunk of stream) {
        if (chunk.error) throw new Error(`STREAM_${chunk.error.code}`);
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) content += delta;
      }
      if (!content.trim()) throw new Error("EMPTY_RESPONSE");
      return content;
    };

    let content = "";
    try {
      content = await tryModel(PRIMARY_MODEL);
    } catch {
      if (controller.signal.aborted) throw new Error("TIMEOUT");
      content = await tryModel(FREE_ROUTER);
    }

    const roadmap = parseRoadmapResponse(content, subject, targetLevel);
    if (!roadmap) {
      // Return fallback if parse fails
      return json(request, { roadmap: fallbackRoadmap(subject, targetLevel) });
    }
    return json(request, { roadmap });
  } catch (error) {
    if (controller.signal.aborted) {
      return json(
        request,
        { error: { code: "timeout", message: "O Professor demorou demais. Tente novamente." } },
        504,
      );
    }
    if (error instanceof Error && error.message === "NEXUS_MISSING_OPENROUTER_KEY") {
      return json(request, { roadmap: fallbackRoadmap(subject, targetLevel) });
    }
    // Fallback on any error
    return json(request, { roadmap: fallbackRoadmap(subject, targetLevel) });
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
      "Access-Control-Max-Age": "86400",
    },
  });
}
